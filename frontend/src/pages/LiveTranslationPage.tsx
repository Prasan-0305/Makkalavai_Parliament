import React, { useState } from 'react';
import { Languages, Sparkles, CheckCircle2, ArrowRightLeft } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { DEFAULT_LANGUAGES, useAppStore } from '../store/useAppStore';

interface TranslationResultItem {
  target_language: string;
  translated_text: string;
  confidence: number;
  preserved_terms: Array<{ source_term: string; target_term: string }>;
  provider: string;
  is_ai_generated: boolean;
}

const SAMPLE_PROMPTS = [
  {
    lang: 'en',
    label: 'English — Consolidated Fund & Question Hour',
    text: 'Honourable Speaker, during Question Hour in Lok Sabha, we request transparent reporting from the Consolidated Fund of India under the Constitution of India.',
  },
  {
    lang: 'ta',
    label: 'Tamil — Zero Hour Fisheries & Port Infrastructure',
    text: 'மாண்புமிகு சபாநாயகர் அவர்களே, பூஜ்ஜிய நேரத்தில் கடலோர மீனவர்களின் வாழ்வாதாரம் குறித்து அரசின் கவனத்திற்குக் கொண்டுவர விரும்புகிறேன்.',
  },
  {
    lang: 'hi',
    label: 'Hindi — Railway Safety Bill',
    text: 'माननीय अध्यक्ष महोदय, लोक सभा में इस विधेयक पर चर्चा के दौरान रेल सुरक्षा और आधुनिक सिग्नल प्रणाली के विस्तार का समर्थन करते हैं।',
  },
];

export const LiveTranslationPage: React.FC = () => {
  const { preferredLang, houseStates } = useAppStore();
  const [sourceLang, setSourceLang] = useState('en');
  const [sourceText, setSourceText] = useState(SAMPLE_PROMPTS[0].text);
  const [selectedTargets, setSelectedTargets] = useState<string[]>([preferredLang, 'ta', 'hi', 'te', 'bn'].filter((v, i, a) => a.indexOf(v) === i));
  const [results, setResults] = useState<TranslationResultItem[]>([]);
  const [loading, setLoading] = useState(false);

  const toggleTarget = (code: string) => {
    setSelectedTargets((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  };

  const runTranslate = async () => {
    if (!sourceText.trim() || selectedTargets.length === 0) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ translations: TranslationResultItem[] }>('/translation/translate', {
        method: 'POST',
        body: JSON.stringify({
          text: sourceText,
          sourceLanguage: sourceLang,
          targetLanguages: selectedTargets,
          preserveParliamentaryTerms: true,
        }),
      });
      setResults(res.translations);
    } finally {
      setLoading(false);
    }
  };

  const lsTranscripts = houseStates.LOK_SABHA.liveTranscripts;

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Languages className="w-7 h-7 text-orange-500" />
            Multilingual Parliamentary Translation Workbench
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Translate parliamentary speeches across 15 Indian languages while preserving constitutional & legislative terminology.
          </p>
        </div>
        <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-900 text-white">
          Server-Side AI Keys · Protected Provider Pipeline
        </span>
      </div>

      {/* Interactive Workbench */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Source Speech Input</span>
            <select
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value)}
              className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50 font-semibold"
            >
              {DEFAULT_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.name})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_PROMPTS.map((sp) => (
              <button
                key={sp.label}
                type="button"
                onClick={() => {
                  setSourceLang(sp.lang);
                  setSourceText(sp.text);
                }}
                className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-orange-50 hover:text-orange-700 font-medium text-slate-700 transition"
              >
                {sp.label}
              </button>
            ))}
          </div>

          <textarea
            rows={5}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            className="w-full p-3.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-400"
            placeholder="Enter parliamentary speech or transcript snippet..."
          />

          <div>
            <div className="text-xs font-bold text-slate-700 mb-2">Target Indian Languages:</div>
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_LANGUAGES.map((l) => {
                const active = selectedTargets.includes(l.code);
                return (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => toggleTarget(l.code)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                      active
                        ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {l.nativeName}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={runTranslate}
            className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
          >
            <ArrowRightLeft className="w-4 h-4" />
            {loading ? 'Translating via AI Pipeline...' : 'Translate & Preserve Constitutional Terms'}
          </button>
        </div>

        {/* Side-by-Side Translations Output */}
        <div className="lg:col-span-7 space-y-3">
          {results.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              <Sparkles className="w-8 h-8 text-orange-400 mx-auto mb-2" />
              Click <strong>Translate & Preserve Constitutional Terms</strong> to inspect side-by-side AI translations and
              glossary preservation indicators across selected languages.
            </div>
          ) : (
            results.map((item) => {
              const langMeta = DEFAULT_LANGUAGES.find((l) => l.code === item.target_language);
              return (
                <div key={item.target_language} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">
                        {langMeta?.nativeName} ({langMeta?.name})
                      </span>
                      {item.is_ai_generated && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          AI-Generated
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {(item.confidence * 100).toFixed(0)}% conf. · {item.provider}
                    </div>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">{item.translated_text}</p>
                  {item.preserved_terms.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">Preserved Terms:</span>
                      {item.preserved_terms.map((pt, i) => (
                        <span
                          key={i}
                          className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200"
                        >
                          {pt.source_term} → {pt.target_term}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Live Socket Stream Mirror */}
      {lsTranscripts.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            Live Lok Sabha Feed Stream ({DEFAULT_LANGUAGES.find((l) => l.code === preferredLang)?.nativeName})
          </h2>
          <div className="space-y-3">
            {lsTranscripts.slice(0, 5).map((t) => (
              <div key={t.id} className="grid md:grid-cols-2 gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <strong className="text-slate-900">{t.speakerLabel}:</strong> {t.text}
                </div>
                <div className="text-slate-800 font-medium">
                  {t.translations?.[preferredLang]?.text || t.text}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
