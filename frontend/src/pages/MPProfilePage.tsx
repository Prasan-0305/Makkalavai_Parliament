import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, MapPin, Mic, Calendar, CheckCircle2, AlertTriangle, UserCheck } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { apiFetch, resolveAssetUrl } from '../lib/api';
import { CartoonAvatar } from '../components/CartoonAvatar';
import type { MP } from '../types';

interface MPProfileDetail extends MP {
  attendance?: Array<{
    id: string;
    daysPresent: number;
    totalDays: number;
    attendancePct: number;
    sourceNote?: string | null;
    session: { title: string };
  }>;
  speeches?: Array<{
    id: string;
    topic: string;
    originalLanguage: string;
    durationSeconds: number;
    confidenceScore: number;
    isAiGenerated: boolean;
    isDemo: boolean;
    startedAt: string;
    transcripts: Array<{ id: string; text: string }>;
  }>;
}

export const MPProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [mp, setMp] = useState<MPProfileDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewSpeaking, setPreviewSpeaking] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiFetch<MPProfileDetail>(`/mps/${id}`)
      .then(setMp)
      .catch(() => setMp(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!mp) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-900">Member of Parliament Not Found</h2>
        <Link to="/mps" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-orange-600">
          <ArrowLeft className="w-4 h-4" /> Back to Directory
        </Link>
      </div>
    );
  }

  const photoUrl = resolveAssetUrl(mp.officialPhotoUrl);
  const attendanceData = (mp.attendance || []).map((a) => ({
    session: a.session.title.slice(0, 18),
    pct: a.attendancePct,
  }));

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <Link to="/mps" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-orange-600">
        <ArrowLeft className="w-4 h-4" /> Back to MP Directory
      </Link>

      {/* Profile Header */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm grid md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-4 flex items-center justify-center gap-4">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={mp.fullName}
              className="w-28 h-28 rounded-2xl object-cover border border-slate-200 shadow-sm"
            />
          ) : (
            <div className="w-28 h-28 rounded-2xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center text-center p-2">
              <UserCheck className="w-7 h-7 text-slate-400" />
              <span className="text-[10px] text-slate-500 mt-1">Official Photo Pending Upload</span>
            </div>
          )}

          <div className="flex flex-col items-center">
            <CartoonAvatar
              config={mp.avatar?.svgConfigJson}
              customUrl={mp.avatar?.customAvatarUrl}
              fullName={mp.fullName}
              partyColor={mp.party.colorHex}
              isSpeaking={previewSpeaking}
              size={104}
              showWaveform={previewSpeaking}
            />
            <button
              type="button"
              onClick={() => setPreviewSpeaking((s) => !s)}
              className="mt-2 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-orange-50 hover:text-orange-600 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 transition"
            >
              <Mic className="w-3 h-3" />
              {previewSpeaking ? 'Stop Animation' : 'Test Speaking Avatar'}
            </button>
          </div>
        </div>

        <div className="md:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-[#0B1B36] text-white">
              {mp.mpCode}
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800">
              {mp.house.name}
            </span>
            <span
              className="text-xs font-bold px-2.5 py-0.5 rounded-full text-white"
              style={{ backgroundColor: mp.party.colorHex }}
            >
              {mp.party.shortName} · {mp.party.fullName}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{mp.fullName}</h1>

          <div className="grid sm:grid-cols-3 gap-3 pt-1 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Constituency & Category</div>
              <div className="font-bold text-slate-900 mt-0.5">
                {mp.constituency.name} ({mp.constituency.reservedCategory})
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500">State / Union Territory</div>
              <div className="font-bold text-slate-900 mt-0.5">{mp.state.name}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Chamber Seat</div>
              <div className="font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-orange-500" />
                {mp.seat ? mp.seat.seatNumber : 'Unassigned'}
                {mp.seat && (
                  <span title={mp.seat.isVerified ? 'Verified Seat' : 'Illustrative Seat'}>
                    {mp.seat.isVerified ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>

          {mp.biography && <p className="text-sm text-slate-600 leading-relaxed pt-1">{mp.biography}</p>}

          {mp.officialProfileUrl && (
            <div className="pt-1">
              <a
                href={mp.officialProfileUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700"
              >
                Official Digital Sansad Profile <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Attendance & Recent Speeches */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-orange-500" />
            Parliamentary Attendance Record
          </h2>
          {attendanceData.length > 0 ? (
            <>
              <div className="h-52 mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attendanceData}>
                    <XAxis dataKey="session" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="pct" fill="#0B1B36" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                {mp.attendance?.[0]?.sourceNote || 'Session attendance percentage'}
              </p>
            </>
          ) : (
            <p className="text-xs text-slate-500 mt-4">
              Attendance data has not been imported for this member yet. Admins can update official records via Admin Dashboard.
            </p>
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">Archived Floor Interventions & Speeches</h2>
          {!mp.speeches || mp.speeches.length === 0 ? (
            <p className="text-xs text-slate-500">No archived speeches recorded for this MP yet.</p>
          ) : (
            <div className="space-y-3">
              {mp.speeches.map((sp) => (
                <div key={sp.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{sp.topic}</h3>
                    <div className="flex items-center gap-1.5">
                      {sp.isAiGenerated && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                          AI-Generated Transcript
                        </span>
                      )}
                      {sp.isDemo && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                          Demo
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {sp.transcripts[0]?.text || 'Transcript pending.'}
                  </p>
                  <div className="text-[11px] text-slate-500 flex items-center gap-3">
                    <span>Language: {sp.originalLanguage.toUpperCase()}</span>
                    <span>Duration: {sp.durationSeconds}s</span>
                    <span>Confidence: {(sp.confidenceScore * 100).toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
