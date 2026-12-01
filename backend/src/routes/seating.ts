import { Router } from 'express';
import { z } from 'zod';
import { HouseCode } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthRequest, recordAuditLog, requireAuth, requireRole } from '../middleware/auth';
import { getHouseState } from '../services/realtimeOrchestrator';

const router = Router();

router.get('/:houseCode', async (req, res, next) => {
  try {
    const code = req.params.houseCode.toUpperCase() as HouseCode;
    if (code !== HouseCode.LOK_SABHA && code !== HouseCode.RAJYA_SABHA) {
      return res.status(400).json({ error: 'Invalid house code (use LOK_SABHA or RAJYA_SABHA)' });
    }

    const house = await prisma.parliamentHouse.findUnique({ where: { code } });
    if (!house) return res.status(404).json({ error: 'House not found' });

    const seats = await prisma.parliamentSeat.findMany({
      where: { houseId: house.id },
      orderBy: [{ rowNumber: 'asc' }, { seatInRow: 'asc' }],
      include: {
        mp: {
          include: {
            party: true,
            constituency: true,
            state: true,
            avatar: true,
          },
        },
      },
    });

    const verifiedCount = seats.filter((s) => s.isVerified).length;
    const assignedCount = seats.filter((s) => Boolean(s.mpId)).length;
    const liveState = getHouseState(code);

    return res.json({
      house,
      seats,
      meta: {
        totalSeats: seats.length,
        assignedCount,
        verifiedCount,
        isIllustrativeLayout: verifiedCount < seats.length,
        disclaimer:
          verifiedCount === seats.length
            ? 'All seat coordinates verified.'
            : 'Illustrative Chamber Layout — Official seat-by-seat coordinates are marked Verified only after Admin verification.',
      },
      activeSpeaker: liveState.currentSpeaker,
    });
  } catch (err) {
    return next(err);
  }
});

const seatUpdateSchema = z.object({
  coordX: z.number().optional(),
  coordY: z.number().optional(),
  block: z.enum(['TREASURY', 'OPPOSITION', 'CENTER', 'SPEAKER_DAIS']).optional(),
  mpId: z.string().nullable().optional(),
  isVerified: z.boolean().optional(),
  notes: z.string().optional(),
});

router.put('/seat/:seatId', requireAuth, requireRole('ADMIN', 'MODERATOR'), async (req: AuthRequest, res, next) => {
  try {
    const seatId = String(req.params.seatId);
    const data = seatUpdateSchema.parse(req.body);

    if (data.mpId) {
      // Clear any previous seat assigned to this MP to maintain 1:1 seat uniqueness
      await prisma.parliamentSeat.updateMany({
        where: { mpId: data.mpId, NOT: { id: seatId } },
        data: { mpId: null },
      });
    }

    const updated = await prisma.parliamentSeat.update({
      where: { id: seatId },
      data,
      include: {
        mp: { include: { party: true, constituency: true, state: true, avatar: true } },
      },
    });

    await recordAuditLog({
      userId: req.user!.userId,
      action: 'SEAT_UPDATED',
      entityType: 'PARLIAMENT_SEAT',
      entityId: updated.id,
      details: data,
      ipAddress: req.ip,
    });

    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

const seatImportSchema = z.object({
  houseCode: z.enum(['LOK_SABHA', 'RAJYA_SABHA']),
  seats: z
    .array(
      z.object({
        seatNumber: z.string(),
        mpCode: z.string().optional(),
        coordX: z.number().optional(),
        coordY: z.number().optional(),
        isVerified: z.boolean().default(true),
      })
    )
    .min(1),
});

router.post('/import', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res, next) => {
  try {
    const payload = seatImportSchema.parse(req.body);
    const house = await prisma.parliamentHouse.findUniqueOrThrow({ where: { code: payload.houseCode } });
    let updatedCount = 0;

    for (const s of payload.seats) {
      let mpId: string | undefined;
      if (s.mpCode) {
        const mp = await prisma.mP.findUnique({ where: { mpCode: s.mpCode } });
        if (mp) {
          await prisma.parliamentSeat.updateMany({ where: { mpId: mp.id }, data: { mpId: null } });
          mpId = mp.id;
        }
      }
      await prisma.parliamentSeat.updateMany({
        where: { houseId: house.id, seatNumber: s.seatNumber },
        data: {
          ...(s.coordX !== undefined ? { coordX: s.coordX } : {}),
          ...(s.coordY !== undefined ? { coordY: s.coordY } : {}),
          ...(mpId ? { mpId } : {}),
          isVerified: s.isVerified,
        },
      });
      updatedCount++;
    }

    await recordAuditLog({
      userId: req.user!.userId,
      action: 'SEATS_BULK_IMPORTED',
      entityType: 'PARLIAMENT_SEAT',
      details: { houseCode: payload.houseCode, updatedCount },
      ipAddress: req.ip,
    });

    return res.json({ updatedCount });
  } catch (err) {
    return next(err);
  }
});

export default router;
