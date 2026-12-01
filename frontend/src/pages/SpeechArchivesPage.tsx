import React, { useEffect, useState } from 'react';
import { Archive, Search, Copy, Download, Check, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { DEFAULT_LANGUAGES, useAppStore } from '../store/useAppStore';

interface SpeechRecord {
  id: string;
  topic: string;
  originalLanguage: string;
  startedAt: string;
  durationSeconds: number;
  confidenceScore: number;
  isAiGenerated: boolean;
  isDemo: boolean;
  isUnknownSpeaker: boolean;
  mp?: {
    id: string;
    fullName: string;
    party: { shortName: string; colorHex: string };
    constituency: { name: string };
  } | null;
  session: { id: string; title: string; house: { name: string } };
  transcripts: Array<{ id: string; text: string; languageCode: string }>;
  translations: Array<{ id: string; targetLanguage: string; translatedText: string; confidence: number }>;
}

export const SpeechArchivesPage: React.FC = () => {
  const { preferredLang } = useAppStore();
  const [speeches, setSpeeches] = useState<SpeechRecord[]>([]);
  const [sessions, setSessions] = useState<Array<{ id: string; title: string }>>([]);
  const [search, setSearch] = useState('');
  const [party, setParty] = useState('');
  const [language, setLanguage] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (party) params.set('party', party);
    if (language) params.set('language', language);
    if (sessionId) params.set('sessionId', sessionId);

    apiFetch<{ items: SpeechRecord[]; sessions: Array<{ id: string; title: string }> }>(
      `/archives/speeches?${params.toString()}`
    )
      .then((res) => {
        setSpeeches(res.items);
        setSessions(res.sessions);
      })
      .catch(() => {});
  }, [search, party, language, sessionId]);

  const copyTranscript = async (sp: SpeechRecord) => {
    const text = sp.transcripts.map((t) => t.text).join('\n');
    await navigator.clipboard.writeText(`${sp.mp?.fullName || 'UNKNOWN SPEAKER'} — ${sp.topic}\n\n${text}`);
    setCopiedId(sp.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const downloadTranscript = (sp: SpeechRecord) => {
    const trans = sp.translations.find((tr) => tr.targetLanguage === preferredLang);
    const body = [
      `MAKKALAVAI PARLIAMENTARY SPEECH ARCHIVE`,
      `Speaker: ${sp.mp?.fullName || 'UNKNOWN SPEAKER'} (${sp.mp?.party.shortName || 'N/A'})`,
      `House/Session: ${sp.session.house.name} — ${sp.session.title}`,
      `Topic: ${sp.topic}`,
      `Date: ${new Date(sp.startedAt).toISOString()}`,
      `AI-Generated Transcript: ${sp.isAiGenerated ? 'Yes' : 'No'} | Demo Record: ${sp.isDemo ? 'Yes' : 'No'}`,
      ``,
      `--- ORIGINAL (${sp.originalLanguage.toUpperCase()}) ---`,
      sp.transcripts.map((t) => t.text).join('\n'),
      ``,
      ...(trans
        ? [`--- TRANSLATION (${preferredLang.toUpperCase()}) ---`, trans.translatedText]
        : []),
    ].join('\n');

    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `makkalavai-speech-${sp.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
          <Archive className="w-7 h-7 text-orange-500" />
          Parliamentary Speech Archives
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Searchable multilingual transcripts across sessions. All AI-generated transcripts and demo entries are explicitly badged.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search topic, MP, or transcript text..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200"
          />
        </div>
        <input
          type="text"
          value={party}
          onChange={(e) => setParty(e.target.value)}
          placeholder="Filter by Party (e.g. DMK, BJP, INC)..."
          className="px-3 py-2 text-xs rounded-xl border border-slate-200"
        />
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
        >
          <option value="">All Original Languages</option>
          {DEFAULT_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name} ({l.nativeName})
            </option>
          ))}
        </select>
        <select
          value={sessionId}
          onChange={(e) => setSessionId(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
        >
          <option value="">All Parliamentary Sessions</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </div>

      {/* Speeches List */}
      <div className="space-y-4">
        {speeches.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No archived speeches matched your search filters.
          </div>
        ) : (
          speeches.map((sp) => {
            const trans = sp.translations.find((t) => t.targetLanguage === preferredLang);
            return (
              <div key={sp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#0B1B36]">{sp.session.house.name}</span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-500">{sp.session.title}</span>
                      {sp.isAiGenerated && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                          <Sparkles className="w-3 h-3 text-orange-500" /> AI-Generated Transcript
                        </span>
                      )}
                      {sp.isDemo && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          Demo Record
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">{sp.topic}</h3>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Speaker:{' '}
                      <strong className="text-slate-900">{sp.mp?.fullName || 'UNKNOWN SPEAKER'}</strong>
                      {sp.mp && ` (${sp.mp.party.shortName} · ${sp.mp.constituency.name})`} ·{' '}
                      {new Date(sp.startedAt).toLocaleString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyTranscript(sp)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 inline-flex items-center gap-1"
                    >
                      {copiedId === sp.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === sp.id ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTranscript(sp)}
                      className="px-3 py-1.5 rounded-lg bg-[#0B1B36] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </button>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Original ({sp.originalLanguage.toUpperCase()})
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {sp.transcripts.map((t) => t.text).join(' ')}
                    </p>
                  </div>
                  <div className="md:border-l md:border-slate-100 md:pl-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-orange-600 mb-1">
                      Translation ({preferredLang.toUpperCase()})
                    </div>
                    <p className="text-sm text-slate-900 leading-relaxed">
                      {trans?.translatedText || 'Translation in this language not yet generated for this archived item.'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
