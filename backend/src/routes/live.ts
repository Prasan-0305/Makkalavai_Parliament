import { Router } from 'express';
import { z } from 'zod';
import { HouseCode, StreamStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthRequest, recordAuditLog, requireAuth, requireRole } from '../middleware/auth';
import { getHouseState, getIo, triggerDemoFloorEvent } from '../services/realtimeOrchestrator';

const router = Router();

router.get('/status', async (_req, res, next) => {
  try {
    const streams = await prisma.liveStream.findMany({
      include: { house: true, session: true },
    });
    return res.json({
      houses: {
        LOK_SABHA: getHouseState(HouseCode.LOK_SABHA),
        RAJYA_SABHA: getHouseState(HouseCode.RAJYA_SABHA),
      },
      streams,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:houseCode', async (req, res, next) => {
  try {
    const code = req.params.houseCode.toUpperCase() as HouseCode;
    if (code !== HouseCode.LOK_SABHA && code !== HouseCode.RAJYA_SABHA) {
      return res.status(400).json({ error: 'Invalid house code' });
    }
    const house = await prisma.parliamentHouse.findUnique({ where: { code } });
    const stream = house
      ? await prisma.liveStream.findFirst({
          where: { houseId: house.id },
          include: { session: true },
          orderBy: { updatedAt: 'desc' },
        })
      : null;

    return res.json({
      house,
      stream,
      liveState: getHouseState(code),
    });
  } catch (err) {
    return next(err);
  }
});

const demoTriggerSchema = z.object({
  mode: z.enum(['VERIFIED_MP', 'UNKNOWN_SPEAKER', 'END_SPEECH']),
  mpId: z.string().optional(),
  customText: z.string().max(1200).optional(),
  customLang: z.string().max(10).optional(),
});

router.post('/:houseCode/demo/trigger', async (req, res, next) => {
  try {
    const code = req.params.houseCode.toUpperCase() as HouseCode;
    if (code !== HouseCode.LOK_SABHA && code !== HouseCode.RAJYA_SABHA) {
      return res.status(400).json({ error: 'Invalid house code' });
    }
    const payload = demoTriggerSchema.parse(req.body);
    const updated = await triggerDemoFloorEvent({
      houseCode: code,
      mode: payload.mode,
      mpId: payload.mpId,
      customText: payload.customText,
      customLang: payload.customLang,
    });
    return res.json({ isDemo: true, liveState: updated });
  } catch (err) {
    return next(err);
  }
});

const streamConfigSchema = z.object({
  id: z.string().optional(),
  houseCode: z.enum(['LOK_SABHA', 'RAJYA_SABHA']),
  title: z.string().min(3),
  streamUrl: z.string().url().optional().or(z.literal('')),
  streamType: z.enum(['SANSAD_TV', 'HLS', 'YOUTUBE_EMBED', 'DEMO_STREAM']).default('SANSAD_TV'),
  sourceProvider: z.string().default('Sansad TV Official'),
  status: z.nativeEnum(StreamStatus).default(StreamStatus.OFFLINE),
  isAuthorized: z.boolean().default(true),
  isDemo: z.boolean().default(false),
});

router.post('/streams', requireAuth, requireRole('ADMIN', 'MODERATOR'), async (req: AuthRequest, res, next) => {
  try {
    const data = streamConfigSchema.parse(req.body);
    const house = await prisma.parliamentHouse.findUniqueOrThrow({ where: { code: data.houseCode } });

    const stream = data.id
      ? await prisma.liveStream.update({
          where: { id: data.id },
          data: {
            title: data.title,
            streamUrl: data.streamUrl || null,
            streamType: data.streamType,
            sourceProvider: data.sourceProvider,
            status: data.status,
            isAuthorized: data.isAuthorized,
            isDemo: data.isDemo,
            lastHeartbeatAt: new Date(),
          },
        })
      : await prisma.liveStream.create({
          data: {
            houseId: house.id,
            title: data.title,
            streamUrl: data.streamUrl || null,
            streamType: data.streamType,
            sourceProvider: data.sourceProvider,
            status: data.status,
            isAuthorized: data.isAuthorized,
            isDemo: data.isDemo,
            lastHeartbeatAt: new Date(),
          },
        });

    getIo()?.to(data.houseCode).emit('stream:status', {
      houseCode: data.houseCode,
      status: stream.status,
      isDemo: stream.isDemo,
      stream,
    });

    await recordAuditLog({
      userId: req.user!.userId,
      action: 'LIVESTREAM_CONFIGURED',
      entityType: 'LIVE_STREAM',
      entityId: stream.id,
      details: { houseCode: data.houseCode, status: stream.status, isDemo: stream.isDemo },
      ipAddress: req.ip,
    });

    return res.json(stream);
  } catch (err) {
    return next(err);
  }
});

export default router;
