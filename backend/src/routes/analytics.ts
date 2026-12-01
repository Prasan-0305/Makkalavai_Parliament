import { Router } from 'express';
import { HouseCode } from '@prisma/client';
import { prisma } from '../lib/prisma';

const router = Router();

router.get('/overview', async (_req, res, next) => {
  try {
    const [
      totalMPs,
      lokSabhaMPs,
      rajyaSabhaMPs,
      totalSpeeches,
      totalTranslations,
      verifiedSeats,
      totalSeats,
      unknownEvents,
      verifiedEvents,
      parties,
      states,
      speeches,
    ] = await Promise.all([
      prisma.mP.count({ where: { isActive: true } }),
      prisma.mP.count({ where: { isActive: true, house: { code: HouseCode.LOK_SABHA } } }),
      prisma.mP.count({ where: { isActive: true, house: { code: HouseCode.RAJYA_SABHA } } }),
      prisma.speech.count(),
      prisma.translation.count(),
      prisma.parliamentSeat.count({ where: { isVerified: true } }),
      prisma.parliamentSeat.count(),
      prisma.speakerEvent.count({ where: { isUnknownSpeaker: true } }),
      prisma.speakerEvent.count({ where: { isUnknownSpeaker: false } }),
      prisma.politicalParty.findMany({
        include: { _count: { select: { mps: true } } },
        orderBy: { mps: { _count: 'desc' } },
        take: 14,
      }),
      prisma.state.findMany({
        include: { _count: { select: { mps: true } } },
        orderBy: { mps: { _count: 'desc' } },
        take: 12,
      }),
      prisma.speech.findMany({
        select: { originalLanguage: true, durationSeconds: true, confidenceScore: true },
      }),
    ]);

    const langMap = new Map<string, number>();
    for (const s of speeches) {
      langMap.set(s.originalLanguage, (langMap.get(s.originalLanguage) ?? 0) + 1);
    }

    const avgConfidence =
      speeches.length > 0
        ? Number((speeches.reduce((acc, s) => acc + s.confidenceScore, 0) / speeches.length).toFixed(3))
        : 0.92;

    return res.json({
      summary: {
        totalMPs,
        lokSabhaMPs,
        rajyaSabhaMPs,
        totalSpeeches,
        totalTranslations,
        verifiedSeats,
        totalSeats,
        unknownEvents,
        verifiedEvents,
        avgConfidence,
      },
      partyBreakdown: parties.map((p) => ({
        party: p.shortName,
        fullName: p.fullName,
        colorHex: p.colorHex,
        alliance: p.alliance,
        count: p._count.mps,
      })),
      stateBreakdown: states.map((s) => ({
        state: s.name,
        region: s.region,
        count: s._count.mps,
      })),
      languageBreakdown: Array.from(langMap.entries()).map(([language, count]) => ({
        language,
        count,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
