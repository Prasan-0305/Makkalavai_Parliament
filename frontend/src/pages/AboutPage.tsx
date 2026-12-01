import React from 'react';
import { ShieldCheck, Cpu, Languages, Landmark, CheckCircle2 } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      <div className="bg-[#0B1B36] text-white rounded-3xl p-8 sm:p-10">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-orange-300 uppercase tracking-wider">
          <Landmark className="w-4 h-4" /> About the Platform
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold mt-2">
          MAKKALAVAI — Every Voice. Every Language. One Parliament.
        </h1>
        <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
          MAKKALAVAI bridges India&apos;s linguistic diversity and parliamentary democracy by making Lok Sabha and Rajya
          Sabha proceedings understandable, searchable, and visually intuitive in every citizen&apos;s preferred language.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
          <Cpu className="w-6 h-6 text-orange-500" />
          <h2 className="text-base font-bold text-slate-900">AI Verification Safeguards</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Acoustic speaker diarization alone never confirms a real-world MP identity. Speakers are only matched when
            corroborated by official parliamentary metadata and confidence thresholds; otherwise the platform displays{' '}
            <strong>UNKNOWN SPEAKER</strong> and suppresses seat avatars.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
          <Languages className="w-6 h-6 text-orange-500" />
          <h2 className="text-base font-bold text-slate-900">Constitutional Terminology</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Our Python FastAPI translation service enforces a parliamentary glossary across 15 Indian languages so terms
            such as Question Hour, Zero Hour, Privilege Motion, and Consolidated Fund of India remain exact.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
          <ShieldCheck className="w-6 h-6 text-orange-500" />
          <h2 className="text-base font-bold text-slate-900">Data Provenance & Honesty</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            MP records are seeded from verified 18th Lok Sabha and Rajya Sabha datasets. Hemicycle seating coordinates
            are clearly labeled Illustrative until verified by an administrator, and development demo streams are never
            presented as live parliamentary broadcasts.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Technical Architecture</h2>
        <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-700">
          {[
            'Frontend: React 19, Vite, TypeScript, Tailwind CSS, Framer Motion, Recharts, Zustand, Socket.IO Client',
            'Backend: Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, Socket.IO, JWT RBAC, Zod',
            'AI Service: Python FastAPI, Indic Language Detection, Whisper/ASR & IndicTrans2/Bhashini Adapters',
            'Security: Server-side API keys, password hashing (bcrypt), rate limiting, Helmet, and Admin audit logs',
          ].map((item) => (
            <div key={item} className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
