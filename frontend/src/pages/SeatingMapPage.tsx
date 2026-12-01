import React, { useEffect, useState } from 'react';
import { Play, ShieldAlert, Square, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAppStore } from '../store/useAppStore';
import { ChamberSeatingMap } from '../components/ChamberSeatingMap';
import type { HouseCode, MP, ParliamentSeat } from '../types';

export const SeatingMapPage: React.FC = () => {
  const [houseCode, setHouseCode] = useState<HouseCode>('LOK_SABHA');
  const [seats, setSeats] = useState<ParliamentSeat[]>([]);
  const [meta, setMeta] = useState({ totalSeats: 0, assignedCount: 0, verifiedCount: 0, isIllustrativeLayout: true, disclaimer: '' });
  const [sampleMPs, setSampleMPs] = useState<MP[]>([]);
  const [selectedMpId, setSelectedMpId] = useState('');
  const [busy, setBusy] = useState(false);

  const { houseStates, setHouseState } = useAppStore();
  const activeSpeaker = houseStates[houseCode].currentSpeaker;

  useEffect(() => {
    apiFetch<{ seats: ParliamentSeat[]; meta: typeof meta }>(`/seating/${houseCode}`)
      .then((res) => {
        setSeats(res.seats);
        setMeta(res.meta);
      })
      .catch(() => {});

    apiFetch<{ items: MP[] }>(`/mps?house=${houseCode}&limit=40`)
      .then((res) => {
        setSampleMPs(res.items);
        if (res.items.length > 0) setSelectedMpId(res.items[0].id);
      })
      .catch(() => {});
  }, [houseCode]);

  const triggerFloorDemo = async (mode: 'VERIFIED_MP' | 'UNKNOWN_SPEAKER' | 'END_SPEECH') => {
    setBusy(true);
    try {
      const res = await apiFetch<{ liveState: (typeof houseStates)['LOK_SABHA'] }>(`/live/${houseCode}/demo/trigger`, {
        method: 'POST',
        body: JSON.stringify({
          mode,
          mpId: mode === 'VERIFIED_MP' ? selectedMpId || undefined : undefined,
        }),
      });
      setHouseState(houseCode, res.liveState);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Interactive Parliamentary Seating Map
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {meta.disclaimer || 'Top-view hemicycle chamber visualization with live speaking MP cartoon avatars.'}
          </p>
        </div>

        {/* House Toggle */}
        <div className="inline-flex p-1 rounded-xl bg-slate-200/80 border border-slate-300">
          {(['LOK_SABHA', 'RAJYA_SABHA'] as HouseCode[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setHouseCode(code)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                houseCode === code ? 'bg-[#0B1B36] text-white shadow' : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {code === 'LOK_SABHA' ? 'Lok Sabha (543)' : 'Rajya Sabha (245)'}
            </button>
          ))}
        </div>
      </div>

      {/* Live Demo Avatar Simulator Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
          <Sparkles className="w-4 h-4 text-orange-500" />
          <span>Animate MP Avatar Over Seat (Demo Mode):</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedMpId}
            onChange={(e) => setSelectedMpId(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 max-w-xs"
          >
            {sampleMPs.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} ({m.party.shortName}) — {m.seat?.seatNumber || 'No seat'}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerFloorDemo('VERIFIED_MP')}
            className="px-3.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" /> Speak on Floor
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerFloorDemo('UNKNOWN_SPEAKER')}
            className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5" /> Unknown Speaker
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerFloorDemo('END_SPEECH')}
            className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold inline-flex items-center gap-1"
          >
            <Square className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-3 gap-3 text-xs">
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-2.5 flex items-center justify-between">
          <span className="text-slate-500">Total Chamber Seats</span>
          <strong className="font-mono text-slate-900">{meta.totalSeats}</strong>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-2.5 flex items-center justify-between">
          <span className="text-slate-500">MPs Mapped</span>
          <strong className="font-mono text-slate-900">{meta.assignedCount}</strong>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-2.5 flex items-center justify-between">
          <span className="text-slate-500">Admin-Verified Seats</span>
          <strong className="font-mono text-emerald-700">{meta.verifiedCount}</strong>
        </div>
      </div>

      <ChamberSeatingMap
        houseCode={houseCode}
        seats={seats}
        activeSpeaker={activeSpeaker}
        isIllustrativeLayout={meta.isIllustrativeLayout}
        disclaimer={meta.disclaimer}
      />
    </div>
  );
};
