import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Radio, Users, Archive, Languages, ArrowUpRight, ShieldAlert, Activity } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { DEFAULT_LANGUAGES, useAppStore } from '../store/useAppStore';
import { CartoonAvatar } from '../components/CartoonAvatar';

interface AnalyticsOverview {
  summary: {
    totalMPs: number;
    lokSabhaMPs: number;
    rajyaSabhaMPs: number;
    totalSpeeches: number;
    totalTranslations: number;
    verifiedSeats: number;
    totalSeats: number;
    avgConfidence: number;
  };
}

export const DashboardPage: React.FC = () => {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const { houseStates, preferredLang } = useAppStore();
  const langObj = DEFAULT_LANGUAGES.find((l) => l.code === preferredLang);

  useEffect(() => {
    apiFetch<AnalyticsOverview>('/analytics/overview')
      .then(setOverview)
      .catch(() => {});
  }, []);

  const cards = [
    {
      label: 'Lok Sabha MPs Seeded',
      value: overview?.summary.lokSabhaMPs ?? '—',
      sub: '18th Lok Sabha (Strength 543)',
      icon: Users,
      to: '/mps?house=LOK_SABHA',
    },
    {
      label: 'Rajya Sabha MPs Seeded',
      value: overview?.summary.rajyaSabhaMPs ?? '—',
      sub: 'Council of States (Strength 245)',
      icon: Users,
      to: '/mps?house=RAJYA_SABHA',
    },
    {
      label: 'Speeches Archived',
      value: overview?.summary.totalSpeeches ?? '—',
      sub: `${overview?.summary.totalTranslations ?? 0} multilingual translations`,
      icon: Archive,
      to: '/archives',
    },
    {
      label: 'Active Language',
      value: langObj?.nativeName ?? preferredLang.toUpperCase(),
      sub: `${langObj?.name ?? ''} · ${DEFAULT_LANGUAGES.length} supported`,
      icon: Languages,
      to: '/translation',
    },
  ];

  const renderHouseCard = (houseCode: 'LOK_SABHA' | 'RAJYA_SABHA', title: string, path: string) => {
    const state = houseStates[houseCode];
    const spk = state.currentSpeaker;
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
              <h3 className="text-lg font-bold text-slate-900">{title}</h3>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              {state.isDemo ? 'DEMO STREAM' : state.streamStatus}
            </span>
          </div>

          {spk ? (
            <div className="mt-5 flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              {spk.isUnknownSpeaker ? (
                <div className="w-16 h-16 rounded-full bg-amber-100 border-2 border-amber-400 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-7 h-7 text-amber-700" />
                </div>
              ) : (
                <CartoonAvatar
                  config={spk.avatarConfig}
                  customUrl={spk.customAvatarUrl}
                  fullName={spk.fullName}
                  partyColor={spk.partyColor}
                  isSpeaking
                  size={68}
                  showWaveform
                />
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wider text-orange-600">
                  {spk.isUnknownSpeaker ? 'Uncorroborated Speaker' : 'Speaking Now'}
                </div>
                <div className="text-base font-bold text-slate-900 truncate">{spk.fullName}</div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {spk.isUnknownSpeaker
                    ? `Diarization ${spk.diarizationLabel} · Confidence ${(spk.confidence * 100).toFixed(0)}%`
                    : `${spk.partyShort} · ${spk.constituency ?? ''} · Seat ${spk.seatNumber ?? 'N/A'}`}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-600">
              No active speaker on floor. Open the live monitor to inspect stream status or trigger a development demo speaker.
            </div>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
          <span className="text-xs text-slate-500 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-600" />
            {state.liveTranscripts.length} buffered live segments
          </span>
          <Link
            to={path}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1B36] hover:bg-slate-800 text-white text-xs font-semibold transition"
          >
            <Radio className="w-3.5 h-3.5 text-orange-400" />
            Open Live Monitor
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Parliamentary Command Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Unified overview of both Houses of Parliament, live multilingual streams, and AI verification status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/seating-map"
            className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition inline-flex items-center gap-1.5"
          >
            Interactive Seating Map <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-orange-300 transition shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{c.label}</span>
                <Icon className="w-4 h-4 text-orange-500" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-2">{c.value}</div>
              <div className="text-xs text-slate-500 mt-1">{c.sub}</div>
            </Link>
          );
        })}
      </div>

      {/* Both Houses Live Status */}
      <div className="grid lg:grid-cols-2 gap-6">
        {renderHouseCard('LOK_SABHA', 'Lok Sabha — Live Floor', '/live/lok-sabha')}
        {renderHouseCard('RAJYA_SABHA', 'Rajya Sabha — Live Floor', '/live/rajya-sabha')}
      </div>
    </div>
  );
};
