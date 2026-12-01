import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Radio,
  Play,
  Square,
  ShieldAlert,
  CheckCircle2,
  Languages,
  Clock,
  Sparkles,
  Tv,
  AlertCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { DEFAULT_LANGUAGES, useAppStore } from '../store/useAppStore';
import { CartoonAvatar } from '../components/CartoonAvatar';
import { ChamberSeatingMap } from '../components/ChamberSeatingMap';
import { getYouTubeEmbedUrl } from '../lib/youtube';
import type { HouseCode, MP, ParliamentSeat } from '../types';

interface LiveHousePageProps {
  houseCode: HouseCode;
}

export const LiveHousePage: React.FC<LiveHousePageProps> = ({ houseCode }) => {
  const { houseStates, setHouseState, preferredLang, setPreferredLang } = useAppStore();
  const liveState = houseStates[houseCode];

  const [seats, setSeats] = useState<ParliamentSeat[]>([]);
  const [isIllustrative, setIsIllustrative] = useState(true);
  const [streamMeta, setStreamMeta] = useState<{
    title?: string;
    sourceProvider?: string;
    status?: string;
    streamUrl?: string | null;
    isDemo?: boolean;
    isAuthorized?: boolean;
  } | null>(null);
  const [demoMPs, setDemoMPs] = useState<MP[]>([]);
  const [selectedDemoMpId, setSelectedDemoMpId] = useState<string>('');
  const [customText, setCustomText] = useState('');
  const [busy, setBusy] = useState(false);

  const isLokSabha = houseCode === 'LOK_SABHA';
  const houseLabel = isLokSabha ? 'Lok Sabha' : 'Rajya Sabha';

  useEffect(() => {
    apiFetch<{ liveState: typeof liveState; stream: typeof streamMeta }>(`/live/${houseCode}`)
      .then((res) => {
        if (res.liveState) setHouseState(houseCode, res.liveState);
        setStreamMeta(res.stream);
      })
      .catch(() => {});

    apiFetch<{ seats: ParliamentSeat[]; meta: { isIllustrativeLayout: boolean } }>(`/seating/${houseCode}`)
      .then((res) => {
        setSeats(res.seats);
        setIsIllustrative(res.meta.isIllustrativeLayout);
      })
      .catch(() => {});

    apiFetch<{ items: MP[] }>(`/mps?house=${houseCode}&limit=30`)
      .then((res) => {
        setDemoMPs(res.items);
        if (res.items.length > 0) setSelectedDemoMpId(res.items[0].id);
      })
      .catch(() => {});
  }, [houseCode, setHouseState]);

  const triggerDemo = async (mode: 'VERIFIED_MP' | 'UNKNOWN_SPEAKER' | 'END_SPEECH') => {
    setBusy(true);
    try {
      const res = await apiFetch<{ liveState: typeof liveState }>(`/live/${houseCode}/demo/trigger`, {
        method: 'POST',
        body: JSON.stringify({
          mode,
          mpId: mode === 'VERIFIED_MP' ? selectedDemoMpId || undefined : undefined,
          customText: customText.trim() || undefined,
        }),
      });
      setHouseState(houseCode, res.liveState);
      if (mode !== 'END_SPEECH') setCustomText('');
    } finally {
      setBusy(false);
    }
  };

  const spk = liveState.currentSpeaker;
  const targetLangMeta = DEFAULT_LANGUAGES.find((l) => l.code === preferredLang);
  const youtubeEmbedUrl = getYouTubeEmbedUrl(streamMeta?.streamUrl);
  const isYouTubeVideoAvailable =
    Boolean(youtubeEmbedUrl) &&
    streamMeta?.status === 'ONLINE' &&
    streamMeta.isAuthorized === true &&
    streamMeta.isDemo !== true;

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-6 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200 px-5 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0B1B36] text-orange-400 flex items-center justify-center">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-slate-900">{houseLabel} Live Monitoring</h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  isYouTubeVideoAvailable
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-amber-100 text-amber-800 border-amber-300'
                }`}
              >
                {isYouTubeVideoAvailable ? 'YOUTUBE VIDEO FEED' : 'DEVELOPMENT DEMO MODE'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {streamMeta?.sourceProvider || 'Authorized Sansad TV Source'} · Status:{' '}
              <strong className="text-slate-700">{streamMeta?.status || liveState.streamStatus}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
            <Languages className="w-4 h-4 text-orange-500" />
            Translate to:
          </label>
          <select
            value={preferredLang}
            onChange={(e) => setPreferredLang(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold"
          >
            {DEFAULT_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName} ({l.name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Grid: Video/Stream + Active Speaker + Demo Controls */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Authorized Stream Player & Demo Controller */}
        <div className="lg:col-span-5 space-y-5">
          {/* Video / Stream Card */}
          <div className="bg-[#0B1B36] rounded-2xl overflow-hidden border border-slate-800 text-white shadow-md">
            <div className="px-4 py-2.5 bg-slate-950/60 border-b border-white/10 flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-semibold">
                <Tv className="w-4 h-4 text-orange-400" />
                {streamMeta?.title || `${houseLabel} Feed`}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                {isYouTubeVideoAvailable ? 'YOUTUBE VIDEO FEED' : 'NO LIVE BROADCAST · DEMO'}
              </span>
            </div>

            {isYouTubeVideoAvailable && youtubeEmbedUrl ? (
              <div className="aspect-video bg-black">
                <iframe
                  src={youtubeEmbedUrl}
                  title={`${houseLabel} official YouTube live stream`}
                  className="w-full h-full"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="aspect-video flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0B1B36] to-[#132C54]">
                <AlertCircle className="w-10 h-10 text-amber-400 mb-3" />
                <div className="text-sm font-bold text-white">YouTube Video Feed Not Connected</div>
                <p className="text-xs text-slate-300 mt-1.5 max-w-sm">
                  An administrator can add an authorized YouTube video link in Admin → Streams &amp; Sessions. The player
                  only embeds a valid YouTube video when the stream is approved and marked online.
                  Use the Development Demo Mode panel below to test simulated speaker and translation updates.
                </p>
              </div>
            )}
          </div>

          {/* Development Demo Controller */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-orange-500" />
                Development Demo Pipeline Simulator
              </h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                Simulated Dev Event
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-2">
              <select
                value={selectedDemoMpId}
                onChange={(e) => setSelectedDemoMpId(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-medium"
              >
                {demoMPs.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.party.shortName})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Optional custom speech text (any language)..."
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerDemo('VERIFIED_MP')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold transition"
              >
                <Play className="w-3.5 h-3.5" />
                Simulate Verified MP Speaking
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerDemo('UNKNOWN_SPEAKER')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold transition"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Test UNKNOWN SPEAKER
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerDemo('END_SPEECH')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 disabled:opacity-50 text-slate-800 text-xs font-semibold transition"
              >
                <Square className="w-3.5 h-3.5" />
                End Turn
              </button>
            </div>
          </div>

          {/* Recent Speakers */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Recent Floor Speakers</h3>
            {liveState.recentSpeakers.length === 0 ? (
              <p className="text-xs text-slate-500">No speakers recorded in this session yet.</p>
            ) : (
              <div className="space-y-2">
                {liveState.recentSpeakers.map((r, idx) => (
                  <div key={`${r.mpId ?? 'unk'}-${idx}`} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: r.isUnknownSpeaker ? '#D97706' : r.partyColor || '#64748B' }}
                      />
                      <span className="font-semibold text-slate-900 truncate">{r.fullName}</span>
                      {r.partyShort && <span className="text-slate-500">({r.partyShort})</span>}
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      {(r.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Active Speaker Spotlight + Side-by-Side Multilingual Transcript */}
        <div className="lg:col-span-7 space-y-5">
          {/* Current Speaker Spotlight */}
          <AnimatePresence mode="wait">
            {spk ? (
              <motion.div
                key={spk.mpId ?? 'unknown'}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className={`rounded-2xl border p-5 shadow-sm flex flex-wrap items-center justify-between gap-4 ${
                  spk.isUnknownSpeaker ? 'bg-amber-50 border-amber-300' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center gap-4">
                  {spk.isUnknownSpeaker ? (
                    <div className="w-20 h-20 rounded-full bg-amber-100 border-2 border-amber-500 flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-9 h-9 text-amber-700" />
                    </div>
                  ) : (
                    <CartoonAvatar
                      config={spk.avatarConfig}
                      customUrl={spk.customAvatarUrl}
                      fullName={spk.fullName}
                      partyColor={spk.partyColor}
                      isSpeaking
                      size={88}
                      showWaveform
                    />
                  )}
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          spk.isUnknownSpeaker
                            ? 'bg-amber-200 text-amber-900'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {spk.isUnknownSpeaker ? (
                          <>
                            <ShieldAlert className="w-3 h-3" /> UNKNOWN SPEAKER (Diarization Only)
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> {spk.verificationStatus} SPEAKER
                          </>
                        )}
                      </span>
                      <span className="font-mono text-xs text-slate-500">
                        Confidence: {(spk.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                    <h2 className="text-xl font-extrabold text-slate-900 mt-1">{spk.fullName}</h2>
                    {!spk.isUnknownSpeaker && (
                      <p className="text-xs text-slate-600 mt-0.5">
                        <strong>{spk.partyShort}</strong> · {spk.constituency}, {spk.state} · Seat{' '}
                        <span className="font-mono font-semibold">{spk.seatNumber || 'Unassigned'}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-right text-xs text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Started {new Date(spk.startedAt).toLocaleTimeString()}
                </div>
              </motion.div>
            ) : (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                Floor idle — click <strong>Simulate Verified MP Speaking</strong> or <strong>Test UNKNOWN SPEAKER</strong> to see real-time avatar animation, seating spotlight, and multilingual translation.
              </div>
            )}
          </AnimatePresence>

          {/* Side-by-Side Original & Translated Live Transcript */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="text-sm font-bold text-slate-900">
                Real-Time Transcript & {targetLangMeta?.nativeName || preferredLang} Translation
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                AI-Generated Transcript & Translation
              </span>
            </div>

            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {liveState.liveTranscripts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Live transcript segments will appear side-by-side here via Socket.IO as speech chunks arrive.
                </div>
              ) : (
                liveState.liveTranscripts.map((entry) => {
                  const translated = entry.translations?.[preferredLang];
                  return (
                    <motion.div
                      key={entry.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 grid md:grid-cols-2 gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-bold text-slate-800">{entry.speakerLabel}</span>
                          <span className="font-mono uppercase">
                            ORIG ({entry.languageCode}) · {(entry.confidence * 100).toFixed(0)}%
                          </span>
                        </div>
                        <p className="text-sm text-slate-800 leading-relaxed">{entry.text}</p>
                      </div>
                      <div className="space-y-1 md:border-l md:border-slate-100 md:pl-4">
                        <div className="flex items-center justify-between text-[11px] text-orange-600">
                          <span className="font-bold">
                            {targetLangMeta?.nativeName || preferredLang.toUpperCase()} Translation
                          </span>
                          <span className="font-mono">
                            {translated ? `${(translated.confidence * 100).toFixed(0)}% conf.` : 'Translating...'}
                          </span>
                        </div>
                        <p className="text-sm text-slate-900 font-medium leading-relaxed">
                          {translated?.text || entry.text}
                        </p>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>

          {/* Synchronized Live Chamber Seating Map */}
          <ChamberSeatingMap
            houseCode={houseCode}
            seats={seats}
            activeSpeaker={spk}
            isIllustrativeLayout={isIllustrative}
            compact
          />
        </div>
      </div>
    </div>
  );
};
