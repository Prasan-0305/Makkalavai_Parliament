import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

const router = Router();

router.get('/speeches', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const mpId = String(req.query.mpId || '').trim();
    const party = String(req.query.party || '').trim();
    const language = String(req.query.language || '').trim();
    const sessionId = String(req.query.sessionId || '').trim();
    const house = String(req.query.house || '').trim();
    const dateFrom = String(req.query.dateFrom || '').trim();
    const dateTo = String(req.query.dateTo || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 15)));

    const where: Prisma.SpeechWhereInput = {};
    if (mpId) where.mpId = mpId;
    if (sessionId) where.sessionId = sessionId;
    if (language) where.originalLanguage = language;
    if (party) where.mp = { party: { shortName: party } };
    if (house === 'LOK_SABHA' || house === 'RAJYA_SABHA') {
      where.session = { house: { code: house } };
    }
    if (dateFrom || dateTo) {
      where.startedAt = {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
      };
    }
    if (search) {
      where.OR = [
        { topic: { contains: search, mode: 'insensitive' } },
        { mp: { fullName: { contains: search, mode: 'insensitive' } } },
        { transcripts: { some: { text: { contains: search, mode: 'insensitive' } } } },
      ];
    }

    const [total, items, sessions] = await Promise.all([
      prisma.speech.count({ where }),
      prisma.speech.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          mp: { include: { party: true, constituency: true, state: true, avatar: true } },
          session: { include: { house: true } },
          transcripts: { orderBy: { sequenceIndex: 'asc' } },
          translations: true,
        },
      }),
      prisma.parliamentSession.findMany({
        include: { house: true },
        orderBy: { startDate: 'desc' },
      }),
    ]);

    return res.json({
      items,
      sessions,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/speeches/:id', async (req, res, next) => {
  try {
    const speech = await prisma.speech.findUnique({
      where: { id: String(req.params.id) },
      include: {
        mp: { include: { party: true, constituency: true, state: true, avatar: true } },
        session: { include: { house: true } },
        transcripts: { orderBy: { sequenceIndex: 'asc' } },
        translations: true,
      },
    });
    if (!speech) return res.status(404).json({ error: 'Speech record not found' });
    return res.json(speech);
  } catch (err) {
    return next(err);
  }
});

export default router;
