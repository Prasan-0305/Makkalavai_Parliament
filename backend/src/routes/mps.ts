import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { HouseCode, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AuthRequest, recordAuditLog, requireAuth, requireRole } from '../middleware/auth';

const router = Router();

fs.mkdirSync(env.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    cb(null, `mp-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: env.maxUploadBytes },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only PNG, JPEG, WEBP, or SVG images are permitted'));
  },
});

router.get('/meta/filters', async (_req, res, next) => {
  try {
    const [houses, parties, states, constituencies] = await Promise.all([
      prisma.parliamentHouse.findMany({ orderBy: { code: 'asc' } }),
      prisma.politicalParty.findMany({ orderBy: { shortName: 'asc' } }),
      prisma.state.findMany({ orderBy: { name: 'asc' } }),
      prisma.constituency.findMany({
        include: { state: true, house: true },
        orderBy: { name: 'asc' },
      }),
    ]);
    return res.json({ houses, parties, states, constituencies });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const house = String(req.query.house || '').trim();
    const party = String(req.query.party || '').trim();
    const state = String(req.query.state || '').trim();
    const constituency = String(req.query.constituency || '').trim();
    const sort = String(req.query.sort || 'name_asc');
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 24)));

    const where: Prisma.MPWhereInput = { isActive: true };
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { mpCode: { contains: search, mode: 'insensitive' } },
        { constituency: { name: { contains: search, mode: 'insensitive' } } },
        { party: { shortName: { contains: search, mode: 'insensitive' } } },
      ];
    }
    if (house === HouseCode.LOK_SABHA || house === HouseCode.RAJYA_SABHA) {
      where.house = { code: house };
    }
    if (party) {
      where.party = { shortName: party };
    }
    if (state) {
      where.state = { name: state };
    }
    if (constituency) {
      where.constituency = { name: { contains: constituency, mode: 'insensitive' } };
    }

    const orderBy: Prisma.MPOrderByWithRelationInput =
      sort === 'name_desc'
        ? { fullName: 'desc' }
        : sort === 'party'
          ? { party: { shortName: 'asc' } }
          : sort === 'state'
            ? { state: { name: 'asc' } }
            : { fullName: 'asc' };

    const [total, items] = await Promise.all([
      prisma.mP.count({ where }),
      prisma.mP.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          house: true,
          party: true,
          state: true,
          constituency: true,
          avatar: true,
          seat: true,
          _count: { select: { speeches: true } },
        },
      }),
    ]);

    return res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const mp = await prisma.mP.findUnique({
      where: { id: String(req.params.id) },
      include: {
        house: true,
        party: true,
        state: true,
        constituency: true,
        avatar: true,
        seat: true,
        attendance: { include: { session: true } },
        speeches: {
          orderBy: { startedAt: 'desc' },
          take: 20,
          include: {
            session: true,
            transcripts: { orderBy: { sequenceIndex: 'asc' } },
            translations: true,
          },
        },
      },
    });
    if (!mp) return res.status(404).json({ error: 'MP record not found' });
    return res.json(mp);
  } catch (err) {
    return next(err);
  }
});

const mpWriteSchema = z.object({
  mpCode: z.string().min(2).max(40),
  fullName: z.string().min(2).max(160),
  honorific: z.string().optional(),
  houseCode: z.enum(['LOK_SABHA', 'RAJYA_SABHA']),
  partyShort: z.string().min(1).max(30),
  stateName: z.string().min(2).max(80),
  constituencyName: z.string().min(2).max(120),
  reservedCategory: z.string().default('GEN'),
  biography: z.string().optional(),
  officialProfileUrl: z.string().url().optional().or(z.literal('')),
  officialPhotoUrl: z.string().optional(),
});

router.post('/', requireAuth, requireRole('ADMIN', 'MODERATOR'), async (req: AuthRequest, res, next) => {
  try {
    const data = mpWriteSchema.parse(req.body);
    const house = await prisma.parliamentHouse.findUniqueOrThrow({ where: { code: data.houseCode } });
    const party = await prisma.politicalParty.upsert({
      where: { shortName: data.partyShort },
      update: {},
      create: { shortName: data.partyShort, fullName: data.partyShort, colorHex: '#64748B', alliance: 'OTHER' },
    });
    const state = await prisma.state.upsert({
      where: { name: data.stateName },
      update: {},
      create: { name: data.stateName, code: data.stateName.slice(0, 3).toUpperCase(), region: 'India' },
    });
    const constituency = await prisma.constituency.upsert({
      where: { name_stateId_houseId: { name: data.constituencyName, stateId: state.id, houseId: house.id } },
      update: {},
      create: { name: data.constituencyName, reservedCategory: data.reservedCategory, stateId: state.id, houseId: house.id },
    });

    const mp = await prisma.mP.create({
      data: {
        mpCode: data.mpCode,
        fullName: data.fullName,
        honorific: data.honorific,
        biography: data.biography,
        officialProfileUrl: data.officialProfileUrl || null,
        officialPhotoUrl: data.officialPhotoUrl || null,
        houseId: house.id,
        partyId: party.id,
        stateId: state.id,
        constituencyId: constituency.id,
        avatar: {
          create: {
            style: 'EDITORIAL_CARTOON',
            svgConfigJson: JSON.stringify({
              genderStyle: 'masculine',
              skinTone: '#D99B72',
              hairStyle: 'side-part',
              hairColor: '#1E293B',
              glasses: 'none',
              facialHair: 'clean',
              attire: 'kurta-nehru-jacket',
              jacketColor: '#1E293B',
              accentColor: party.colorHex,
              bindi: false,
            }),
          },
        },
      },
      include: { house: true, party: true, state: true, constituency: true, avatar: true, seat: true },
    });

    await recordAuditLog({
      userId: req.user!.userId,
      action: 'MP_CREATED',
      entityType: 'MP',
      entityId: mp.id,
      details: { mpCode: mp.mpCode, fullName: mp.fullName },
      ipAddress: req.ip,
    });

    return res.status(201).json(mp);
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', requireAuth, requireRole('ADMIN', 'MODERATOR'), async (req: AuthRequest, res, next) => {
  try {
    const mpId = String(req.params.id);
    const patchSchema = mpWriteSchema.partial();
    const data = patchSchema.parse(req.body);
    const existing = await prisma.mP.findUnique({ where: { id: mpId } });
    if (!existing) return res.status(404).json({ error: 'MP not found' });

    const updateData: Prisma.MPUpdateInput = {};
    if (data.fullName) updateData.fullName = data.fullName;
    if (data.honorific !== undefined) updateData.honorific = data.honorific;
    if (data.biography !== undefined) updateData.biography = data.biography;
    if (data.officialProfileUrl !== undefined) updateData.officialProfileUrl = data.officialProfileUrl || null;
    if (data.officialPhotoUrl !== undefined) updateData.officialPhotoUrl = data.officialPhotoUrl || null;
    if (data.partyShort) {
      const party = await prisma.politicalParty.upsert({
        where: { shortName: data.partyShort },
        update: {},
        create: { shortName: data.partyShort, fullName: data.partyShort, colorHex: '#64748B', alliance: 'OTHER' },
      });
      updateData.party = { connect: { id: party.id } };
    }

    const updated = await prisma.mP.update({
      where: { id: mpId },
      data: updateData,
      include: { house: true, party: true, state: true, constituency: true, avatar: true, seat: true },
    });

    await recordAuditLog({
      userId: req.user!.userId,
      action: 'MP_UPDATED',
      entityType: 'MP',
      entityId: updated.id,
      ipAddress: req.ip,
    });

    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res, next) => {
  try {
    const mpId = String(req.params.id);
    await prisma.mP.delete({ where: { id: mpId } });
    await recordAuditLog({
      userId: req.user!.userId,
      action: 'MP_DELETED',
      entityType: 'MP',
      entityId: mpId,
      ipAddress: req.ip,
    });
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/:id/upload-media',
  requireAuth,
  requireRole('ADMIN', 'MODERATOR'),
  upload.single('file'),
  async (req: AuthRequest, res, next) => {
    try {
      const mpId = String(req.params.id);
      if (!req.file) return res.status(400).json({ error: 'No image file provided' });
      const kind = String(req.body.kind || 'photo'); // 'photo' | 'avatar'
      const publicUrl = `/uploads/${req.file.filename}`;

      if (kind === 'avatar') {
        await prisma.mPAvatar.upsert({
          where: { mpId },
          update: { customAvatarUrl: publicUrl },
          create: {
            mpId,
            customAvatarUrl: publicUrl,
            svgConfigJson: '{}',
          },
        });
      } else {
        await prisma.mP.update({
          where: { id: mpId },
          data: { officialPhotoUrl: publicUrl },
        });
      }

      await recordAuditLog({
        userId: req.user!.userId,
        action: kind === 'avatar' ? 'MP_AVATAR_UPLOADED' : 'MP_PHOTO_UPLOADED',
        entityType: 'MP',
        entityId: mpId,
        details: { url: publicUrl },
        ipAddress: req.ip,
      });

      return res.json({ url: publicUrl, kind });
    } catch (err) {
      return next(err);
    }
  }
);

const importRecordSchema = z.object({
  records: z
    .array(
      z.object({
        mpCode: z.string(),
        fullName: z.string(),
        houseCode: z.enum(['LOK_SABHA', 'RAJYA_SABHA']).default('LOK_SABHA'),
        partyShort: z.string(),
        stateName: z.string(),
        constituencyName: z.string(),
        reservedCategory: z.string().optional(),
        officialProfileUrl: z.string().optional(),
      })
    )
    .min(1)
    .max(600),
});

router.post('/import', requireAuth, requireRole('ADMIN'), async (req: AuthRequest, res, next) => {
  try {
    const { records } = importRecordSchema.parse(req.body);
    let imported = 0;
    for (const rec of records) {
      const house = await prisma.parliamentHouse.findUniqueOrThrow({ where: { code: rec.houseCode } });
      const party = await prisma.politicalParty.upsert({
        where: { shortName: rec.partyShort },
        update: {},
        create: { shortName: rec.partyShort, fullName: rec.partyShort, colorHex: '#64748B', alliance: 'OTHER' },
      });
      const state = await prisma.state.upsert({
        where: { name: rec.stateName },
        update: {},
        create: { name: rec.stateName, code: rec.stateName.slice(0, 3).toUpperCase(), region: 'India' },
      });
      const constituency = await prisma.constituency.upsert({
        where: { name_stateId_houseId: { name: rec.constituencyName, stateId: state.id, houseId: house.id } },
        update: {},
        create: {
          name: rec.constituencyName,
          reservedCategory: rec.reservedCategory || 'GEN',
          stateId: state.id,
          houseId: house.id,
        },
      });

      await prisma.mP.upsert({
        where: { mpCode: rec.mpCode },
        update: {
          fullName: rec.fullName,
          partyId: party.id,
          stateId: state.id,
          constituencyId: constituency.id,
          officialProfileUrl: rec.officialProfileUrl || null,
        },
        create: {
          mpCode: rec.mpCode,
          fullName: rec.fullName,
          houseId: house.id,
          partyId: party.id,
          stateId: state.id,
          constituencyId: constituency.id,
          officialProfileUrl: rec.officialProfileUrl || null,
        },
      });
      imported++;
    }

    await recordAuditLog({
      userId: req.user!.userId,
      action: 'MP_BULK_IMPORT',
      entityType: 'MP',
      details: { importedCount: imported },
      ipAddress: req.ip,
    });

    return res.json({ imported });
  } catch (err) {
    return next(err);
  }
});

export default router;
