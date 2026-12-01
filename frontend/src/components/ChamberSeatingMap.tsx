import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Search,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  X,
  Crosshair,
  ShieldAlert,
} from 'lucide-react';
import type { ActiveSpeaker, HouseCode, ParliamentSeat } from '../types';
import { CartoonAvatar } from './CartoonAvatar';

interface ChamberSeatingMapProps {
  houseCode: HouseCode;
  seats: ParliamentSeat[];
  activeSpeaker: ActiveSpeaker | null;
  isIllustrativeLayout: boolean;
  disclaimer?: string;
  compact?: boolean;
  onSeatSelect?: (seat: ParliamentSeat) => void;
}

export const ChamberSeatingMap: React.FC<ChamberSeatingMapProps> = ({
  houseCode,
  seats,
  activeSpeaker,
  isIllustrativeLayout,
  disclaimer,
  compact = false,
  onSeatSelect,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const canvasRef = useRef<HTMLDivElement>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [partyFilter, setPartyFilter] = useState('ALL');
  const [selectedSeat, setSelectedSeat] = useState<ParliamentSeat | null>(null);

  const parties = useMemo(() => {
    const map = new Map<string, { shortName: string; colorHex: string; count: number }>();
    for (const s of seats) {
      if (s.mp?.party) {
        const key = s.mp.party.shortName;
        const prev = map.get(key);
        map.set(key, {
          shortName: key,
          colorHex: s.mp.party.colorHex,
          count: (prev?.count ?? 0) + 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [seats]);

  const activeSeat = useMemo(() => {
    if (!activeSpeaker || activeSpeaker.isUnknownSpeaker || !activeSpeaker.mpId) return null;
    return seats.find((s) => s.mpId === activeSpeaker.mpId || s.seatNumber === activeSpeaker.seatNumber) ?? null;
  }, [seats, activeSpeaker]);

  const matchingSeatIds = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q && partyFilter === 'ALL') return new Set<string>();
    const set = new Set<string>();
    for (const s of seats) {
      if (!s.mp) continue;
      const partyMatch = partyFilter === 'ALL' || s.mp.party.shortName === partyFilter;
      const textMatch =
        !q ||
        s.mp.fullName.toLowerCase().includes(q) ||
        s.mp.constituency.name.toLowerCase().includes(q) ||
        s.seatNumber.toLowerCase().includes(q);
      if (partyMatch && textMatch) set.add(s.id);
    }
    return set;
  }, [seats, searchTerm, partyFilter]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.14 : -0.14;
      setZoom((z) => Math.min(3.2, Math.max(0.75, Number((z + delta).toFixed(2)))));
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, input, select, a, [data-seat]')) return;
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    setPan({
      x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = () => setDragging(false);

  const focusSpeaker = () => {
    if (!activeSeat) return;
    setZoom(1.75);
    setPan({
      x: (600 - activeSeat.coordX) * 0.9,
      y: (340 - activeSeat.coordY) * 0.9,
    });
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const isLokSabha = houseCode === 'LOK_SABHA';
  const chamberThemeColor = isLokSabha ? '#059669' : '#B91C1C'; // Peacock green carpet motif vs Lotus crimson motif

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Top Chamber Controls & Transparency Banner */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-white"
            style={{ backgroundColor: '#0B1B36' }}
          >
            {isLokSabha ? 'Lok Sabha Chamber (543 Seats)' : 'Rajya Sabha Chamber (245 Seats)'}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
              isIllustrativeLayout
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
            title={disclaimer}
          >
            {isIllustrativeLayout ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5" />
                Illustrative Layout (Verify Seats in Admin)
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verified Chamber Coordinates
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Find MP or Seat ID..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/30 w-44"
            />
          </div>
          <select
            value={partyFilter}
            onChange={(e) => setPartyFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/30"
          >
            <option value="ALL">All Parties</option>
            {parties.slice(0, 18).map((p) => (
              <option key={p.shortName} value={p.shortName}>
                {p.shortName} ({p.count})
              </option>
            ))}
          </select>
          <div className="flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3.2, Number((z + 0.25).toFixed(2))))}
              className="p-1.5 hover:bg-slate-100 text-slate-700"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
              className="p-1.5 hover:bg-slate-100 text-slate-700 border-l border-slate-200"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetView}
              className="p-1.5 hover:bg-slate-100 text-slate-700 border-l border-slate-200"
              title="Reset View"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            {activeSeat && (
              <button
                type="button"
                onClick={focusSpeaker}
                className="px-2 py-1.5 text-xs font-semibold text-orange-600 hover:bg-orange-50 border-l border-slate-200 flex items-center gap-1"
                title="Focus Current Speaker"
              >
                <Crosshair className="w-3.5 h-3.5" />
                Speaker
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Hemicycle Canvas */}
      <div
        ref={canvasRef}
        className={`relative w-full overflow-hidden parliament-grid-bg select-none ${
          compact ? 'h-[430px]' : 'h-[620px]'
        } ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        {/* Unknown Speaker Floating Notice (never shows wrong avatar!) */}
        <AnimatePresence>
          {activeSpeaker?.isUnknownSpeaker && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-full bg-amber-950/95 text-amber-100 border border-amber-500/60 shadow-lg flex items-center gap-2 text-xs font-semibold"
            >
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              UNKNOWN SPEAKER — Diarization only; identity unverified (avatar & seat highlight suppressed)
            </motion.div>
          )}
        </AnimatePresence>

        {/* Transformed Chamber Stage */}
        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-150 ease-out"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          <div className="relative w-[1000px] h-[540px]">
            <svg viewBox="100 80 1000 540" className="w-full h-full overflow-visible">
              {/* Architectural Hemicycle Backdrop */}
              <path
                d="M 155 560 A 445 445 0 0 1 1045 560 L 820 560 A 220 220 0 0 0 380 560 Z"
                fill="#FFFFFF"
                stroke="#E2E8F0"
                strokeWidth="2"
              />
              {/* Subtle Peacock / Lotus carpet motif ring */}
              <path
                d="M 175 560 A 425 425 0 0 1 1025 560"
                fill="none"
                stroke={chamberThemeColor}
                strokeWidth="3"
                strokeOpacity="0.18"
              />

              {/* Block Labels */}
              <text x="275" y="590" textAnchor="middle" className="fill-slate-500 text-[12px] font-semibold tracking-wider uppercase">
                Opposition Benches
              </text>
              <text x="600" y="600" textAnchor="middle" className="fill-slate-700 text-[12px] font-bold tracking-wider uppercase">
                Well of the House
              </text>
              <text x="925" y="590" textAnchor="middle" className="fill-slate-500 text-[12px] font-semibold tracking-wider uppercase">
                Treasury Benches
              </text>

              {/* Speaker / Chairman Dais */}
              <g>
                <rect x="530" y="495" width="140" height="44" rx="10" fill="#0B1B36" stroke="#F97316" strokeWidth="2" />
                <text x="600" y="521" textAnchor="middle" className="fill-white text-[11px] font-bold tracking-wide">
                  {isLokSabha ? "SPEAKER'S DAIS" : "CHAIRMAN'S DAIS"}
                </text>
              </g>

              {/* Individual Seats */}
              {seats.map((seat) => {
                const isActive = activeSeat?.id === seat.id;
                const isMatch = matchingSeatIds.has(seat.id);
                const hasHighlightFilter = searchTerm.trim().length > 0 || partyFilter !== 'ALL';
                const dimmed = hasHighlightFilter && !isMatch && !isActive;
                const fill = seat.mp?.party?.colorHex || '#CBD5E1';

                return (
                  <g
                    key={seat.id}
                    data-seat={seat.seatNumber}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedSeat(seat);
                      onSeatSelect?.(seat);
                    }}
                  >
                    {isActive && (
                      <>
                        <motion.circle
                          cx={seat.coordX}
                          cy={seat.coordY}
                          r={18}
                          fill={fill}
                          fillOpacity={0.22}
                          animate={{ opacity: [0.65, 0.15, 0.65] }}
                          transition={{ duration: 1.4, repeat: Infinity }}
                        />
                        <circle
                          cx={seat.coordX}
                          cy={seat.coordY}
                          r={11}
                          fill="none"
                          stroke="#F97316"
                          strokeWidth="2.5"
                        />
                      </>
                    )}
                    {isMatch && !isActive && (
                      <circle
                        cx={seat.coordX}
                        cy={seat.coordY}
                        r={10.5}
                        fill="none"
                        stroke="#0B1B36"
                        strokeWidth="2"
                      />
                    )}
                    <circle
                      cx={seat.coordX}
                      cy={seat.coordY}
                      r={isActive ? 7.8 : seat.mp ? 6.2 : 4.5}
                      fill={fill}
                      fillOpacity={dimmed ? 0.18 : seat.mp ? 0.92 : 0.45}
                      stroke={isActive ? '#FFFFFF' : seat.isVerified ? '#0F172A' : '#FFFFFF'}
                      strokeWidth={isActive ? 2 : 1}
                    >
                      <title>
                        {seat.seatNumber} — {seat.mp ? `${seat.mp.fullName} (${seat.mp.party.shortName})` : 'Unassigned Seat'}
                      </title>
                    </circle>
                  </g>
                );
              })}
            </svg>

            {/* SIGNATURE FEATURE: Animated Cartoon MP Avatar hovering directly above the active seat */}
            <AnimatePresence>
              {activeSeat && activeSpeaker && !activeSpeaker.isUnknownSpeaker && (
                <motion.div
                  key={activeSeat.id}
                  initial={{ scale: 0.2, opacity: 0, y: 18 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.3, opacity: 0, y: 12 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                  style={{
                    left: `${((activeSeat.coordX - 100) / 1000) * 100}%`,
                    top: `${((activeSeat.coordY - 80) / 540) * 100}%`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-[112%] z-20 pointer-events-none flex flex-col items-center"
                >
                  <div className="bg-white/95 backdrop-blur-md rounded-2xl p-2 shadow-2xl border-2 border-orange-500/80 flex flex-col items-center">
                    <CartoonAvatar
                      config={activeSpeaker.avatarConfig}
                      customUrl={activeSpeaker.customAvatarUrl}
                      fullName={activeSpeaker.fullName}
                      partyColor={activeSpeaker.partyColor}
                      isSpeaking
                      size={74}
                      showWaveform
                    />
                    <div className="mt-1.5 text-center px-1.5 max-w-[170px]">
                      <div className="text-[11px] font-bold text-slate-900 truncate leading-tight">
                        {activeSpeaker.fullName}
                      </div>
                      <div className="flex items-center justify-center gap-1 mt-0.5">
                        <span
                          className="inline-block w-2 h-2 rounded-full"
                          style={{ backgroundColor: activeSpeaker.partyColor || '#F97316' }}
                        />
                        <span className="text-[10px] font-semibold text-slate-600">
                          {activeSpeaker.partyShort} · {activeSeat.seatNumber}
                        </span>
                      </div>
                    </div>
                  </div>
                  {/* Pointer stem down to seat */}
                  <div className="w-0.5 h-3 bg-orange-500" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Selected Seat Floating Popover */}
        <AnimatePresence>
          {selectedSeat && (
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              className="absolute bottom-4 right-4 z-30 w-80 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                    {selectedSeat.seatNumber}
                  </span>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                      selectedSeat.isVerified
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {selectedSeat.isVerified ? 'Verified Seat' : 'Illustrative Seat'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSeat(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {selectedSeat.mp ? (
                <div className="mt-3">
                  <div className="flex items-center gap-3">
                    <CartoonAvatar
                      config={selectedSeat.mp.avatar?.svgConfigJson}
                      customUrl={selectedSeat.mp.avatar?.customAvatarUrl}
                      fullName={selectedSeat.mp.fullName}
                      partyColor={selectedSeat.mp.party.colorHex}
                      isSpeaking={activeSeat?.id === selectedSeat.id}
                      size={56}
                    />
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 truncate">{selectedSeat.mp.fullName}</h4>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: selectedSeat.mp.party.colorHex }}
                        />
                        <span className="text-xs font-semibold text-slate-700">{selectedSeat.mp.party.shortName}</span>
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {selectedSeat.mp.constituency.name}, {selectedSeat.mp.state.name}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">
                      {selectedSeat.seatLabel} · {selectedSeat.block}
                    </span>
                    <Link
                      to={`/mps/${selectedSeat.mp.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700"
                    >
                      Profile <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="mt-3 text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">{selectedSeat.seatLabel}</p>
                  <p className="mt-1 text-slate-500">
                    No MP currently mapped to this seat. Admins can assign MPs or import verified coordinates.
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Party Legend Strip */}
      <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Party Colors:</span>
        {parties.slice(0, 10).map((p) => (
          <button
            key={p.shortName}
            type="button"
            onClick={() => setPartyFilter((cur) => (cur === p.shortName ? 'ALL' : p.shortName))}
            className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full border transition ${
              partyFilter === p.shortName
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.colorHex }} />
            <span className="font-medium">{p.shortName}</span>
            <span className="opacity-65">({p.count})</span>
          </button>
        ))}
      </div>
    </div>
  );
};
