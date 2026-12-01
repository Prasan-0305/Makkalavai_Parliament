import { io, Socket } from 'socket.io-client';
import { useAppStore } from '../store/useAppStore';
import type { ActiveHouseState, ActiveSpeaker, HouseCode, TranscriptEntry } from '../types';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

let socket: Socket | null = null;

export function ensureSocket(): Socket {
  if (socket) return socket;

  socket = io(SOCKET_URL, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
  });

  const store = useAppStore.getState;

  socket.on('connect', () => {
    store().setSocketConnected(true);
    socket?.emit('house:join', 'LOK_SABHA');
    socket?.emit('house:join', 'RAJYA_SABHA');
  });

  socket.on('disconnect', () => {
    store().setSocketConnected(false);
  });

  socket.on('session:status', (payload: { houseCode: HouseCode; state: ActiveHouseState }) => {
    if (payload?.houseCode && payload?.state) {
      store().setHouseState(payload.houseCode, payload.state);
    }
  });

  socket.on('speaker:changed', (payload: { houseCode: HouseCode; speaker: ActiveSpeaker }) => {
    store().patchHouseState(payload.houseCode, (prev) => ({
      ...prev,
      currentSpeaker: payload.speaker,
      recentSpeakers: [
        {
          mpId: payload.speaker.mpId,
          fullName: payload.speaker.fullName,
          partyShort: payload.speaker.partyShort,
          partyColor: payload.speaker.partyColor,
          isUnknownSpeaker: payload.speaker.isUnknownSpeaker,
          verificationStatus: payload.speaker.verificationStatus,
          confidence: payload.speaker.confidence,
          startedAt: payload.speaker.startedAt,
        },
        ...prev.recentSpeakers.filter((r) => r.mpId !== payload.speaker.mpId),
      ].slice(0, 10),
    }));
  });

  socket.on('speaker:unknown', (payload: { houseCode: HouseCode; speaker: ActiveSpeaker }) => {
    store().patchHouseState(payload.houseCode, (prev) => ({
      ...prev,
      currentSpeaker: payload.speaker,
      recentSpeakers: [
        {
          mpId: null,
          fullName: 'UNKNOWN SPEAKER',
          isUnknownSpeaker: true,
          verificationStatus: 'UNKNOWN',
          confidence: payload.speaker.confidence,
          startedAt: payload.speaker.startedAt,
        },
        ...prev.recentSpeakers,
      ].slice(0, 10),
    }));
  });

  socket.on('speech:started', (payload: { houseCode: HouseCode; speechId: string }) => {
    store().patchHouseState(payload.houseCode, (prev) => ({
      ...prev,
      activeSpeechId: payload.speechId,
    }));
  });

  socket.on('speech:ended', (payload: { houseCode: HouseCode }) => {
    store().patchHouseState(payload.houseCode, (prev) => ({
      ...prev,
      currentSpeaker: null,
      activeSpeechId: null,
    }));
  });

  socket.on('transcript:updated', (payload: { houseCode: HouseCode; entry: TranscriptEntry }) => {
    store().patchHouseState(payload.houseCode, (prev) => ({
      ...prev,
      liveTranscripts: [
        payload.entry,
        ...prev.liveTranscripts.filter((t) => t.id !== payload.entry.id),
      ].slice(0, 25),
    }));
  });

  socket.on(
    'translation:updated',
    (payload: {
      houseCode: HouseCode;
      transcriptId: string;
      translations: Record<string, { text: string; confidence: number; provider: string }>;
    }) => {
      store().patchHouseState(payload.houseCode, (prev) => ({
        ...prev,
        liveTranscripts: prev.liveTranscripts.map((t) =>
          t.id === payload.transcriptId ? { ...t, translations: payload.translations } : t
        ),
      }));
    }
  );

  socket.on('stream:status', (payload: { houseCode: HouseCode; status: string; isDemo: boolean }) => {
    store().patchHouseState(payload.houseCode, (prev) => ({
      ...prev,
      streamStatus: payload.status,
      isDemo: payload.isDemo,
    }));
  });

  return socket;
}
