import { Router } from 'express';
import { z } from 'zod';
import { ReviewStatus, SessionStatus, VerificationStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthRequest, recordAuditLog, requireAuth, requireRole } from '../middleware/auth';
import { callAiHealth } from '../services/aiBridge';

const router = Router();

router.use(requireAuth, requireRole('ADMIN', 'MODERATOR'));

router.get('/overview', async (_req, res, next) => {
  try {
    const [
      mpCount,
      seatCount,
      verifiedSeatCount,
      pendingSpeakerReviews,
      pendingTranslations,
      sessions,
      streams,
      users,
      auditLogs,
      aiHealth,
    ] = await Promise.all([
      prisma.mP.count(),
      prisma.parliamentSeat.count(),
      prisma.parliamentSeat.count({ where: { isVerified: true } }),
      prisma.speakerEvent.count({ where: { reviewStatus: ReviewStatus.PENDING } }),
      prisma.translation.count({ where: { reviewStatus: ReviewStatus.PENDING } }),
      prisma.parliamentSession.findMany({ include: { house: true }, orderBy: { createdAt: 'desc' } }),
      prisma.liveStream.findMany({ include: { house: true }, orderBy: { updatedAt: 'desc' } }),
      prisma.user.findMany({
        select: { id: true, email: true, fullName: true, preferredLang: true, isActive: true, role: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.adminAuditLog.findMany({
        include: { user: { select: { email: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      callAiHealth(),
    ]);

    return res.json({
      counts: { mpCount, seatCount, verifiedSeatCount, pendingSpeakerReviews, pendingTranslations },
      sessions,
      streams,
      users,
      auditLogs,
      systemStatus: {
        database: 'connected',
        aiService: aiHealth.reachable ? 'online' : 'fallback-mode',
        aiDetails: aiHealth.details ?? null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/speaker-events', async (_req, res, next) => {
  try {
    const events = await prisma.speakerEvent.findMany({
      include: {
        mp: { include: { party: true, constituency: true } },
        session: { include: { house: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
    return res.json({ events });
  } catch (err) {
    return next(err);
  }
});

const reviewSpeakerSchema = z.object({
  reviewStatus: z.nativeEnum(ReviewStatus),
  mpId: z.string().nullable().optional(),
  verificationStatus: z.nativeEnum(VerificationStatus).optional(),
  notes: z.string().optional(),
});

router.put('/speaker-events/:id/review', async (req: AuthRequest, res, next) => {
  try {
    const body = reviewSpeakerSchema.parse(req.body);
    const updated = await prisma.speakerEvent.update({
      where: { id: String(req.params.id) },
      data: {
        reviewStatus: body.reviewStatus,
        reviewedBy: req.user!.email,
        notes: body.notes,
        ...(body.mpId !== undefined
          ? {
              mpId: body.mpId,
              isUnknownSpeaker: body.mpId === null,
            }
          : {}),
        ...(body.verificationStatus ? { verificationStatus: body.verificationStatus } : {}),
      },
      include: { mp: true },
    });

    await recordAuditLog({
      userId: req.user!.userId,
      action: 'SPEAKER_EVENT_REVIEWED',
      entityType: 'SPEAKER_EVENT',
      entityId: updated.id,
      details: body,
      ipAddress: req.ip,
    });

    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

router.get('/translations', async (_req, res, next) => {
  try {
    const translations = await prisma.translation.findMany({
      include: {
        speech: { include: { mp: true, session: { include: { house: true } } } },
        transcript: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return res.json({ translations });
  } catch (err) {
    return next(err);
  }
});

const reviewTranslationSchema = z.object({
  reviewStatus: z.nativeEnum(ReviewStatus),
  translatedText: z.string().min(1).optional(),
});

router.put('/translations/:id/review', async (req: AuthRequest, res, next) => {
  try {
    const body = reviewTranslationSchema.parse(req.body);
    const updated = await prisma.translation.update({
      where: { id: String(req.params.id) },
      data: {
        reviewStatus: body.reviewStatus,
        ...(body.translatedText ? { translatedText: body.translatedText } : {}),
      },
    });

    await recordAuditLog({
      userId: req.user!.userId,
      action: 'TRANSLATION_REVIEWED',
      entityType: 'TRANSLATION',
      entityId: updated.id,
      details: { reviewStatus: body.reviewStatus },
      ipAddress: req.ip,
    });

    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

const sessionCreateSchema = z.object({
  houseCode: z.enum(['LOK_SABHA', 'RAJYA_SABHA']),
  title: z.string().min(3),
  sessionNumber: z.string().optional(),
  status: z.nativeEnum(SessionStatus).default(SessionStatus.DEMO),
  isDemo: z.boolean().default(true),
});

router.post('/sessions', async (req: AuthRequest, res, next) => {
  try {
    const body = sessionCreateSchema.parse(req.body);
    const house = await prisma.parliamentHouse.findUniqueOrThrow({ where: { code: body.houseCode } });
    const session = await prisma.parliamentSession.create({
      data: {
        houseId: house.id,
        title: body.title,
        sessionNumber: body.sessionNumber,
        startDate: new Date(),
        status: body.status,
        isDemo: body.isDemo,
      },
      include: { house: true },
    });

    await recordAuditLog({
      userId: req.user!.userId,
      action: 'SESSION_CREATED',
      entityType: 'PARLIAMENT_SESSION',
      entityId: session.id,
      ipAddress: req.ip,
    });

    return res.status(201).json(session);
  } catch (err) {
    return next(err);
  }
});

router.put('/users/:id/role', requireRole('ADMIN'), async (req: AuthRequest, res, next) => {
  try {
    const { roleName, isActive } = z
      .object({ roleName: z.enum(['ADMIN', 'MODERATOR', 'CITIZEN']).optional(), isActive: z.boolean().optional() })
      .parse(req.body);

    const data: { roleId?: string; isActive?: boolean } = {};
    if (roleName) {
      const role = await prisma.role.findUniqueOrThrow({ where: { name: roleName } });
      data.roleId = role.id;
    }
    if (isActive !== undefined) data.isActive = isActive;

    const user = await prisma.user.update({
      where: { id: String(req.params.id) },
      data,
      select: { id: true, email: true, fullName: true, isActive: true, role: true },
    });

    await recordAuditLog({
      userId: req.user!.userId,
      action: 'USER_UPDATED',
      entityType: 'USER',
      entityId: user.id,
      details: { roleName, isActive },
      ipAddress: req.ip,
    });

    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

export default router;
