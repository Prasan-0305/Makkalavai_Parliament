import { Server as HttpServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { HouseCode, VerificationStatus, ReviewStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { callAiTranslate } from './aiBridge';

export interface ActiveHouseState {
  houseCode: HouseCode;
  sessionStatus: string;
  streamStatus: string;
  isDemo: boolean;
  currentSpeaker: {
    mpId: string | null;
    mpCode?: string;
    fullName: string;
    partyShort?: string;
    partyColor?: string;
    constituency?: string;
    state?: string;
    seatNumber?: string | null;
    seatVerified?: boolean;
    coordX?: number;
    coordY?: number;
    avatarConfig?: string | null;
    customAvatarUrl?: string | null;
    officialPhotoUrl?: string | null;
    isUnknownSpeaker: boolean;
    verificationStatus: string;
    confidence: number;
    diarizationLabel: string;
    startedAt: string;
  } | null;
  activeSpeechId: string | null;
  liveTranscripts: Array<{
    id: string;
    sequenceIndex: number;
    languageCode: string;
    text: string;
    confidence: number;
    speakerLabel: string;
    isAiGenerated: boolean;
    timestamp: string;
    translations: Record<string, { text: string; confidence: number; provider: string }>;
  }>;
  recentSpeakers: Array<{
    mpId: string | null;
    fullName: string;
    partyShort?: string;
    partyColor?: string;
    isUnknownSpeaker: boolean;
    verificationStatus: string;
    confidence: number;
    startedAt: string;
    topic?: string;
  }>;
}

const houseStateMap = new Map<HouseCode, ActiveHouseState>();

function initEmptyState(houseCode: HouseCode): ActiveHouseState {
  return {
    houseCode,
    sessionStatus: 'DEMO',
    streamStatus: 'DEMO',
    isDemo: true,
    currentSpeaker: null,
    activeSpeechId: null,
    liveTranscripts: [],
    recentSpeakers: [],
  };
}

houseStateMap.set(HouseCode.LOK_SABHA, initEmptyState(HouseCode.LOK_SABHA));
houseStateMap.set(HouseCode.RAJYA_SABHA, initEmptyState(HouseCode.RAJYA_SABHA));

let ioInstance: Server | null = null;

export function getIo(): Server | null {
  return ioInstance;
}

export function getHouseState(houseCode: HouseCode): ActiveHouseState {
  return houseStateMap.get(houseCode) ?? initEmptyState(houseCode);
}

export function initSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigin.split(',').map((s) => s.trim()),
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket: Socket) => {
    socket.on('house:join', (houseCode: string) => {
      if (houseCode === HouseCode.LOK_SABHA || houseCode === HouseCode.RAJYA_SABHA) {
        socket.join(houseCode);
        socket.emit('session:status', {
          houseCode,
          state: getHouseState(houseCode),
        });
      }
    });

    socket.on('house:leave', (houseCode: string) => {
      socket.leave(houseCode);
    });
  });

  ioInstance = io;
  return io;
}

const DEMO_SPEECH_SNIPPETS: Record<
  string,
  Array<{ lang: string; topic: string; text: string }>
> = {
  LOK_SABHA: [
    {
      lang: 'ta',
      topic: 'Question Hour — Digital Public Infrastructure & Rural Connectivity',
      text: 'மாண்புமிகு சபாநாயகர் அவர்களே, மக்களவை கேள்வி நேரத்தில், கிராமப்புற பள்ளிகளுக்கு அதிவேக இணைய வசதி வழங்குவது குறித்து அரசின் திட்டத்தை அறிய விரும்புகிறேன்.',
    },
    {
      lang: 'en',
      topic: 'Zero Hour — Youth Skill Development & Employment',
      text: 'Honourable Speaker, during Zero Hour in Lok Sabha, we urge transparent state-wise reporting on allocations from the Consolidated Fund of India.',
    },
    {
      lang: 'hi',
      topic: 'Legislative Business — Railway Safety & Modernization Bill',
      text: 'माननीय अध्यक्ष महोदय, लोक सभा में इस विधेयक पर चर्चा के दौरान हम रेल सुरक्षा और आधुनिक सिग्नल प्रणाली के विस्तार का समर्थन करते हैं।',
    },
    {
      lang: 'bn',
      topic: 'Zero Hour — Riverbank Erosion & Disaster Resilience',
      text: 'মাননীয় অধ্যক্ষ মহোদয়, শূন্য প্রহরে আমি নদী ভাঙন রোধ এবং উপকূলীয় দুর্যোগ মোকাবিলায় বিশেষ কেন্দ্রীয় সহায়তার দাবি জানাচ্ছি।',
    },
  ],
  RAJYA_SABHA: [
    {
      lang: 'en',
      topic: 'Discussion on Fiscal Federalism & Finance Commission Grants',
      text: 'Honourable Speaker, in Rajya Sabha today, balanced devolution from the Consolidated Fund of India remains vital under the Constitution of India.',
    },
    {
      lang: 'ta',
      topic: 'Special Mention — Higher Education & Multilingual Research',
      text: 'மாண்புமிகு அவைத்தலைவர் அவர்களே, மாநிலங்களவையில் இந்திய மொழிகளில் அறிவியல் மற்றும் சட்டக் கல்வியை வலுப்படுத்துவது காலத்தின் கட்டாயமாகும்.',
    },
    {
      lang: 'hi',
      topic: 'Question Hour — Clean Energy & Grid Storage',
      text: 'माननीय अध्यक्ष महोदय, राज्य सभा के प्रश्न काल में नवीकरणीय ऊर्जा और हरित हाइड्रोजन मिशन की प्रगति पर विस्तृत जानकारी प्रस्तुत की जाए।',
    },
  ],
};

export async function triggerDemoFloorEvent(params: {
  houseCode: HouseCode;
  mode: 'VERIFIED_MP' | 'UNKNOWN_SPEAKER' | 'END_SPEECH';
  mpId?: string;
  customText?: string;
  customLang?: string;
}) {
  const state = getHouseState(params.houseCode);
  const io = getIo();
  const house = await prisma.parliamentHouse.findUnique({ where: { code: params.houseCode } });
  if (!house) throw new Error(`Unknown house: ${params.houseCode}`);

  let session = await prisma.parliamentSession.findFirst({
    where: { houseId: house.id },
    orderBy: { createdAt: 'desc' },
  });
  if (!session) {
    session = await prisma.parliamentSession.create({
      data: {
        houseId: house.id,
        title: `${house.name} Development Demo Session`,
        startDate: new Date(),
        status: 'DEMO',
        isDemo: true,
      },
    });
  }

  if (params.mode === 'END_SPEECH') {
    const prevSpeechId = state.activeSpeechId;
    state.currentSpeaker = null;
    state.activeSpeechId = null;
    io?.to(params.houseCode).emit('speech:ended', {
      houseCode: params.houseCode,
      speechId: prevSpeechId,
      endedAt: new Date().toISOString(),
    });
    io?.to(params.houseCode).emit('seat:highlight', {
      houseCode: params.houseCode,
      seatNumber: null,
      mpId: null,
      active: false,
    });
    return state;
  }

  if (params.mode === 'UNKNOWN_SPEAKER') {
    // Strictly obey policy: no MP avatar, no seat highlight, display UNKNOWN SPEAKER
    const event = await prisma.speakerEvent.create({
      data: {
        sessionId: session.id,
        mpId: null,
        isUnknownSpeaker: true,
        diarizationLabel: 'SPEAKER_04',
        verificationStatus: VerificationStatus.UNKNOWN,
        confidence: 0.49,
        reviewStatus: ReviewStatus.PENDING,
        notes: 'Demo uncorroborated diarization event (below 0.78 verification threshold)',
      },
    });

    const speech = await prisma.speech.create({
      data: {
        sessionId: session.id,
        mpId: null,
        isUnknownSpeaker: true,
        topic: 'Unidentified Floor Intervention (Demo Mode)',
        originalLanguage: params.customLang || 'en',
        confidenceScore: 0.49,
        isAiGenerated: true,
        isDemo: true,
      },
    });

    const snippetText =
      params.customText ||
      'Honourable Speaker, point of order raised from the floor — acoustic diarization only, identity not yet verified.';
    const transResp = await callAiTranslate({
      text: snippetText,
      sourceLanguage: params.customLang || 'en',
      targetLanguages: ['en', 'ta', 'hi', 'te', 'bn', 'ml', 'kn', 'mr'],
    });

    const translationsRecord: Record<string, { text: string; confidence: number; provider: string }> = {};
    for (const tr of transResp.translations) {
      translationsRecord[tr.target_language] = {
        text: tr.translated_text,
        confidence: tr.confidence,
        provider: tr.provider,
      };
    }

    const transcript = await prisma.transcript.create({
      data: {
        speechId: speech.id,
        sequenceIndex: 1,
        startTimeMs: 0,
        endTimeMs: 6200,
        languageCode: params.customLang || 'en',
        text: snippetText,
        confidence: 0.86,
        isAiGenerated: true,
        speakerLabel: 'UNKNOWN SPEAKER',
      },
    });

    state.currentSpeaker = {
      mpId: null,
      fullName: 'UNKNOWN SPEAKER',
      isUnknownSpeaker: true,
      verificationStatus: 'UNKNOWN',
      confidence: 0.49,
      diarizationLabel: 'SPEAKER_04',
      startedAt: new Date().toISOString(),
    };
    state.activeSpeechId = speech.id;
    state.liveTranscripts = [
      {
        id: transcript.id,
        sequenceIndex: 1,
        languageCode: transcript.languageCode,
        text: transcript.text,
        confidence: transcript.confidence,
        speakerLabel: 'UNKNOWN SPEAKER',
        isAiGenerated: true,
        timestamp: new Date().toISOString(),
        translations: translationsRecord,
      },
      ...state.liveTranscripts,
    ].slice(0, 20);
    state.recentSpeakers = [
      {
        mpId: null,
        fullName: 'UNKNOWN SPEAKER',
        isUnknownSpeaker: true,
        verificationStatus: 'UNKNOWN',
        confidence: 0.49,
        startedAt: new Date().toISOString(),
        topic: speech.topic,
      },
      ...state.recentSpeakers,
    ].slice(0, 10);

    io?.to(params.houseCode).emit('speaker:unknown', {
      houseCode: params.houseCode,
      eventId: event.id,
      speaker: state.currentSpeaker,
      reason: 'Diarization cluster uncorroborated by official floor metadata.',
    });
    io?.to(params.houseCode).emit('seat:highlight', {
      houseCode: params.houseCode,
      seatNumber: null,
      mpId: null,
      active: false,
    });
    io?.to(params.houseCode).emit('transcript:updated', {
      houseCode: params.houseCode,
      speechId: speech.id,
      entry: state.liveTranscripts[0],
    });
    io?.to(params.houseCode).emit('translation:updated', {
      houseCode: params.houseCode,
      speechId: speech.id,
      transcriptId: transcript.id,
      translations: translationsRecord,
    });

    return state;
  }

  // VERIFIED_MP demo event
  let mp = params.mpId
    ? await prisma.mP.findUnique({
        where: { id: params.mpId },
        include: { party: true, constituency: true, state: true, seat: true, avatar: true },
      })
    : null;

  if (!mp) {
    const candidates = await prisma.mP.findMany({
      where: { houseId: house.id, seat: { isNot: null } },
      include: { party: true, constituency: true, state: true, seat: true, avatar: true },
      take: 25,
    });
    mp = candidates[Math.floor(Math.random() * candidates.length)] ?? null;
  }

  if (!mp) {
    throw new Error('No MPs available in this house for demo playback');
  }

  const snippets = DEMO_SPEECH_SNIPPETS[params.houseCode] ?? DEMO_SPEECH_SNIPPETS.LOK_SABHA;
  const chosenSnippet = snippets[Math.floor(Math.random() * snippets.length)];
  const snippetText = params.customText?.trim() || chosenSnippet.text;
  const srcLang = params.customLang || chosenSnippet.lang;

  await prisma.speakerEvent.create({
    data: {
      sessionId: session.id,
      mpId: mp.id,
      isUnknownSpeaker: false,
      diarizationLabel: 'SPEAKER_01',
      verificationStatus: VerificationStatus.VERIFIED,
      confidence: 0.93,
      reviewStatus: ReviewStatus.APPROVED,
      notes: 'Demo mode speaker matched with verified MP metadata',
    },
  });

  const speech = await prisma.speech.create({
    data: {
      sessionId: session.id,
      mpId: mp.id,
      isUnknownSpeaker: false,
      topic: chosenSnippet.topic,
      agendaItem: 'Demo Parliamentary Debate',
      originalLanguage: srcLang,
      durationSeconds: 45,
      confidenceScore: 0.93,
      isAiGenerated: true,
      isDemo: true,
    },
  });

  const transcript = await prisma.transcript.create({
    data: {
      speechId: speech.id,
      sequenceIndex: state.liveTranscripts.length + 1,
      startTimeMs: 0,
      endTimeMs: 8500,
      languageCode: srcLang,
      text: snippetText,
      confidence: 0.93,
      isAiGenerated: true,
      speakerLabel: mp.fullName,
    },
  });

  const targetLanguages = ['en', 'ta', 'hi', 'te', 'ml', 'kn', 'bn', 'mr', 'gu', 'pa', 'or', 'as', 'ur', 'sa'];
  const transResp = await callAiTranslate({
    text: snippetText,
    sourceLanguage: srcLang,
    targetLanguages,
    preserveParliamentaryTerms: true,
  });

  const translationsRecord: Record<string, { text: string; confidence: number; provider: string }> = {};
  for (const tr of transResp.translations) {
    translationsRecord[tr.target_language] = {
      text: tr.translated_text,
      confidence: tr.confidence,
      provider: tr.provider,
    };
  }

  await prisma.translation.createMany({
    data: transResp.translations.map((tr) => ({
      speechId: speech.id,
      transcriptId: transcript.id,
      targetLanguage: tr.target_language,
      translatedText: tr.translated_text,
      confidence: tr.confidence,
      preservedTermsJson: JSON.stringify(tr.preserved_terms),
      provider: tr.provider,
      reviewStatus: ReviewStatus.PENDING,
    })),
  });

  state.currentSpeaker = {
    mpId: mp.id,
    mpCode: mp.mpCode,
    fullName: mp.fullName,
    partyShort: mp.party.shortName,
    partyColor: mp.party.colorHex,
    constituency: mp.constituency.name,
    state: mp.state.name,
    seatNumber: mp.seat?.seatNumber ?? null,
    seatVerified: mp.seat?.isVerified ?? false,
    coordX: mp.seat?.coordX,
    coordY: mp.seat?.coordY,
    avatarConfig: mp.avatar?.svgConfigJson ?? null,
    customAvatarUrl: mp.avatar?.customAvatarUrl ?? null,
    officialPhotoUrl: mp.officialPhotoUrl ?? null,
    isUnknownSpeaker: false,
    verificationStatus: 'VERIFIED',
    confidence: 0.93,
    diarizationLabel: 'SPEAKER_01',
    startedAt: new Date().toISOString(),
  };
  state.activeSpeechId = speech.id;

  const entry = {
    id: transcript.id,
    sequenceIndex: transcript.sequenceIndex,
    languageCode: transcript.languageCode,
    text: transcript.text,
    confidence: transcript.confidence,
    speakerLabel: mp.fullName,
    isAiGenerated: true,
    timestamp: new Date().toISOString(),
    translations: translationsRecord,
  };

  state.liveTranscripts = [entry, ...state.liveTranscripts].slice(0, 20);
  state.recentSpeakers = [
    {
      mpId: mp.id,
      fullName: mp.fullName,
      partyShort: mp.party.shortName,
      partyColor: mp.party.colorHex,
      isUnknownSpeaker: false,
      verificationStatus: 'VERIFIED',
      confidence: 0.93,
      startedAt: new Date().toISOString(),
      topic: chosenSnippet.topic,
    },
    ...state.recentSpeakers.filter((s) => s.mpId !== mp!.id),
  ].slice(0, 10);

  io?.to(params.houseCode).emit('speech:started', {
    houseCode: params.houseCode,
    speechId: speech.id,
    mpId: mp.id,
    topic: chosenSnippet.topic,
    isDemo: true,
  });
  io?.to(params.houseCode).emit('speaker:changed', {
    houseCode: params.houseCode,
    speaker: state.currentSpeaker,
    isDemo: true,
  });
  io?.to(params.houseCode).emit('seat:highlight', {
    houseCode: params.houseCode,
    seatNumber: mp.seat?.seatNumber ?? null,
    mpId: mp.id,
    coordX: mp.seat?.coordX,
    coordY: mp.seat?.coordY,
    partyColor: mp.party.colorHex,
    active: true,
  });
  io?.to(params.houseCode).emit('transcript:updated', {
    houseCode: params.houseCode,
    speechId: speech.id,
    entry,
  });
  io?.to(params.houseCode).emit('translation:updated', {
    houseCode: params.houseCode,
    speechId: speech.id,
    transcriptId: transcript.id,
    translations: translationsRecord,
  });
  io?.to(params.houseCode).emit('stream:status', {
    houseCode: params.houseCode,
    status: 'DEMO',
    isDemo: true,
  });

  return state;
}
