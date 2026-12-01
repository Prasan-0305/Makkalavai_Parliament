import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { BarChart3, Users, ShieldCheck, Languages } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface AnalyticsData {
  summary: {
    totalMPs: number;
    lokSabhaMPs: number;
    rajyaSabhaMPs: number;
    totalSpeeches: number;
    totalTranslations: number;
    verifiedSeats: number;
    totalSeats: number;
    unknownEvents: number;
    verifiedEvents: number;
    avgConfidence: number;
  };
  partyBreakdown: Array<{ party: string; fullName: string; colorHex: string; alliance: string; count: number }>;
  stateBreakdown: Array<{ state: string; region: string; count: number }>;
  languageBreakdown: Array<{ language: string; count: number }>;
}

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    apiFetch<AnalyticsData>('/analytics/overview').then(setData).catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 py-8">
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
          <BarChart3 className="w-7 h-7 text-orange-500" />
          Parliamentary & AI Pipeline Analytics
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Real-time composition across political parties, states, spoken languages, and AI identification confidence.
        </p>
      </div>

      {/* Metrics */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            Total Seeded MPs <Users className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">{data.summary.totalMPs}</div>
          <div className="text-xs text-slate-500 mt-1">
            LS: {data.summary.lokSabhaMPs} · RS: {data.summary.rajyaSabhaMPs}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            AI Translation Coverage <Languages className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">{data.summary.totalTranslations}</div>
          <div className="text-xs text-slate-500 mt-1">Across {data.summary.totalSpeeches} speeches</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            Speaker Verification <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {(data.summary.avgConfidence * 100).toFixed(1)}%
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Verified: {data.summary.verifiedEvents} · Unknown: {data.summary.unknownEvents}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            Chamber Seat Mapping <BarChart3 className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">{data.summary.totalSeats}</div>
          <div className="text-xs text-slate-500 mt-1">
            Admin-verified: {data.summary.verifiedSeats} / {data.summary.totalSeats}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">Top Political Parties by Representation</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.partyBreakdown} margin={{ bottom: 25 }}>
                <XAxis dataKey="party" tick={{ fontSize: 11 }} interval={0} angle={-25} textAnchor="end" />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {data.partyBreakdown.map((entry, idx) => (
                    <Cell key={idx} fill={entry.colorHex} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">Top States & UTs by MP Count</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.stateBreakdown} layout="vertical" margin={{ left: 30 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="state" type="category" width={110} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0B1B36" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-4">Spoken Language Distribution in Archived Speeches</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data.languageBreakdown}
                dataKey="count"
                nameKey="language"
                cx="50%"
                cy="50%"
                outerRadius={90}
                label={({ language, count }) => `${String(language).toUpperCase()} (${count})`}
              >
                {data.languageBreakdown.map((_, idx) => (
                  <Cell key={idx} fill={['#F97316', '#0B1B36', '#10B981', '#0284C7', '#E11D48'][idx % 5]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
