import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  MapPin,
  Radio,
  CheckCircle2,
  XCircle,
  Upload,
  Plus,
  Trash2,
  Activity,
  FileSpreadsheet,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { getYouTubeEmbedUrl } from '../lib/youtube';
import { useAppStore } from '../store/useAppStore';
import type { MP, ParliamentSeat } from '../types';

interface AdminOverview {
  counts: {
    mpCount: number;
    seatCount: number;
    verifiedSeatCount: number;
    pendingSpeakerReviews: number;
    pendingTranslations: number;
  };
  sessions: Array<{ id: string; title: string; status: string; isDemo: boolean; house: { name: string } }>;
  streams: Array<{ id: string; title: string; status: string; streamUrl?: string | null; sourceProvider: string; isDemo: boolean; house: { code: string; name: string } }>;
  users: Array<{ id: string; email: string; fullName: string; isActive: boolean; role: { name: string } }>;
  auditLogs: Array<{ id: string; action: string; entityType: string; createdAt: string; user?: { email: string } | null }>;
  systemStatus: { database: string; aiService: string };
}

type TabKey = 'overview' | 'mps' | 'seats' | 'reviews' | 'streams' | 'audit';

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAppStore();
  const [tab, setTab] = useState<TabKey>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [mps, setMps] = useState<MP[]>([]);
  const [seats, setSeats] = useState<ParliamentSeat[]>([]);
  const [speakerEvents, setSpeakerEvents] = useState<Array<{ id: string; diarizationLabel: string; verificationStatus: string; confidence: number; reviewStatus: string; mp?: { fullName: string } | null }>>([]);
  const [translations, setTranslations] = useState<Array<{ id: string; targetLanguage: string; translatedText: string; reviewStatus: string; speech: { topic: string } }>>([]);
  const [message, setMessage] = useState<string>('');
  const [error, setError] = useState<string>('');

  // Create MP form
  const [newMp, setNewMp] = useState({
    mpCode: '',
    fullName: '',
    houseCode: 'LOK_SABHA',
    partyShort: 'IND',
    stateName: 'Tamil Nadu',
    constituencyName: '',
  });
  const [importJsonText, setImportJsonText] = useState('');
  const [uploadMpId, setUploadMpId] = useState('');
  const [uploadKind, setUploadKind] = useState<'photo' | 'avatar'>('photo');
  const [streamForm, setStreamForm] = useState({
    id: '',
    houseCode: 'LOK_SABHA' as 'LOK_SABHA' | 'RAJYA_SABHA',
    title: 'Lok Sabha — YouTube Video Feed',
    streamUrl: '',
    sourceProvider: 'Sansad TV Official YouTube',
    status: 'ONLINE' as 'ONLINE' | 'OFFLINE',
  });
  const [savingStream, setSavingStream] = useState(false);

  const isAdminOrMod = user && (user.role === 'ADMIN' || user.role === 'MODERATOR');

  const loadAll = async () => {
    if (!isAdminOrMod) return;
    try {
      const [ov, mpRes, seatRes, spkRes, trRes] = await Promise.all([
        apiFetch<AdminOverview>('/admin/overview'),
        apiFetch<{ items: MP[] }>('/mps?limit=40'),
        apiFetch<{ seats: ParliamentSeat[] }>('/seating/LOK_SABHA'),
        apiFetch<{ events: typeof speakerEvents }>('/admin/speaker-events'),
        apiFetch<{ translations: typeof translations }>('/admin/translations'),
      ]);
      setOverview(ov);
      setMps(mpRes.items);
      if (mpRes.items.length > 0 && !uploadMpId) setUploadMpId(mpRes.items[0].id);
      setSeats(seatRes.seats.slice(0, 60));
      setSpeakerEvents(spkRes.events);
      setTranslations(trRes.translations);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load admin data');
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (!isAdminOrMod) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-orange-500 mx-auto" />
        <h1 className="text-2xl font-extrabold text-slate-900">Protected Administration Center</h1>
        <p className="text-sm text-slate-600">
          Role-based access control (ADMIN or MODERATOR) is required to manage MPs, verify seat coordinates, configure
          authorized streams, and review AI transcripts.
        </p>
        <Link
          to="/login"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1B36] text-white text-xs font-bold"
        >
          Sign in with Admin Credentials
        </Link>
      </div>
    );
  }

  const notify = (msg: string) => {
    setError('');
    setMessage(msg);
    setTimeout(() => setMessage(''), 4000);
  };

  const handleCreateMP = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/mps', { method: 'POST', body: JSON.stringify(newMp) });
      notify(`Created MP record ${newMp.fullName}`);
      setNewMp({ mpCode: '', fullName: '', houseCode: 'LOK_SABHA', partyShort: 'IND', stateName: 'Tamil Nadu', constituencyName: '' });
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    }
  };

  const handleDeleteMP = async (id: string, name: string) => {
    try {
      await apiFetch(`/mps/${id}`, { method: 'DELETE' });
      notify(`Deleted MP record ${name}`);
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed (ADMIN role required)');
    }
  };

  const handleBulkImport = async () => {
    try {
      const parsed = JSON.parse(importJsonText);
      const records = Array.isArray(parsed) ? parsed : parsed.records;
      const res = await apiFetch<{ imported: number }>('/mps/import', {
        method: 'POST',
        body: JSON.stringify({ records }),
      });
      notify(`Imported ${res.imported} MP records successfully.`);
      setImportJsonText('');
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON import format');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadMpId) return;
    const form = new FormData();
    form.append('file', file);
    form.append('kind', uploadKind);
    try {
      const res = await apiFetch<{ url: string }>(`/mps/${uploadMpId}/upload-media`, {
        method: 'POST',
        body: form,
      });
      notify(`Uploaded ${uploadKind} to ${res.url}`);
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const toggleSeatVerified = async (seat: ParliamentSeat) => {
    try {
      await apiFetch(`/seating/seat/${seat.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isVerified: !seat.isVerified }),
      });
      notify(`Seat ${seat.seatNumber} marked ${!seat.isVerified ? 'Verified' : 'Illustrative'}.`);
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Seat update failed');
    }
  };

  const reviewSpeaker = async (id: string, reviewStatus: 'APPROVED' | 'REJECTED') => {
    await apiFetch(`/admin/speaker-events/${id}/review`, {
      method: 'PUT',
      body: JSON.stringify({ reviewStatus }),
    });
    notify(`Speaker event ${reviewStatus}`);
    loadAll();
  };

  const reviewTranslation = async (id: string, reviewStatus: 'APPROVED' | 'REJECTED') => {
    await apiFetch(`/admin/translations/${id}/review`, {
      method: 'PUT',
      body: JSON.stringify({ reviewStatus }),
    });
    notify(`Translation ${reviewStatus}`);
    loadAll();
  };

  const saveStream = async (e: React.FormEvent) => {
    e.preventDefault();
    const embedUrl = getYouTubeEmbedUrl(streamForm.streamUrl.trim());
    if (!embedUrl) {
      setError('Enter an HTTPS YouTube video link, such as a youtube.com/watch or youtu.be URL. Channel links alone cannot be embedded.');
      return;
    }

    setSavingStream(true);
    try {
      await apiFetch('/live/streams', {
        method: 'POST',
        body: JSON.stringify({
          id: streamForm.id || undefined,
          houseCode: streamForm.houseCode,
          title: streamForm.title.trim(),
          streamUrl: streamForm.streamUrl.trim(),
          streamType: 'YOUTUBE_EMBED',
          sourceProvider: streamForm.sourceProvider.trim(),
          status: streamForm.status,
          isAuthorized: true,
          isDemo: false,
        }),
      });
      notify(`${streamForm.houseCode === 'LOK_SABHA' ? 'Lok Sabha' : 'Rajya Sabha'} YouTube stream saved.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save YouTube stream');
    } finally {
      setSavingStream(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-orange-500" />
            MAKKALAVAI Admin & Verification Console
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Signed in as <strong>{user.email}</strong> ({user.role})
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-slate-200/80 p-1 rounded-xl">
          {(
            [
              ['overview', 'System & Users'],
              ['mps', 'MPs & Import'],
              ['seats', 'Seat Verification'],
              ['reviews', 'AI Reviews'],
              ['streams', 'Streams & Sessions'],
              ['audit', 'Audit Logs'],
            ] as Array<[TabKey, string]>
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                tab === k ? 'bg-[#0B1B36] text-white shadow' : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
          {error}
        </div>
      )}

      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">MP Records</div>
              <div className="text-2xl font-extrabold mt-1">{overview.counts.mpCount}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Verified Seats</div>
              <div className="text-2xl font-extrabold mt-1">
                {overview.counts.verifiedSeatCount} / {overview.counts.seatCount}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Pending Speaker Reviews</div>
              <div className="text-2xl font-extrabold mt-1">{overview.counts.pendingSpeakerReviews}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Database Status</div>
              <div className="text-sm font-bold text-emerald-600 mt-2 flex items-center gap-1.5">
                <Activity className="w-4 h-4" /> {overview.systemStatus.database}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Python AI Service</div>
              <div className="text-sm font-bold text-slate-800 mt-2">{overview.systemStatus.aiService}</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-orange-500" /> Registered Users & Roles
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-slate-500 border-b">
                  <tr>
                    <th className="py-2">Name</th>
                    <th className="py-2">Email</th>
                    <th className="py-2">Role</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {overview.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2 font-semibold">{u.fullName}</td>
                      <td className="py-2 font-mono">{u.email}</td>
                      <td className="py-2">
                        <span className="px-2 py-0.5 rounded bg-slate-100 font-bold">{u.role.name}</span>
                      </td>
                      <td className="py-2">{u.isActive ? 'Active' : 'Disabled'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'mps' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-5">
            <form onSubmit={handleCreateMP} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-orange-500" /> Add MP Record
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={newMp.mpCode}
                  onChange={(e) => setNewMp({ ...newMp, mpCode: e.target.value })}
                  placeholder="MP Code (e.g. LS18-550)"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
                <select
                  value={newMp.houseCode}
                  onChange={(e) => setNewMp({ ...newMp, houseCode: e.target.value })}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50"
                >
                  <option value="LOK_SABHA">Lok Sabha</option>
                  <option value="RAJYA_SABHA">Rajya Sabha</option>
                </select>
              </div>
              <input
                required
                value={newMp.fullName}
                onChange={(e) => setNewMp({ ...newMp, fullName: e.target.value })}
                placeholder="Full Name"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  value={newMp.partyShort}
                  onChange={(e) => setNewMp({ ...newMp, partyShort: e.target.value })}
                  placeholder="Party"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
                <input
                  required
                  value={newMp.stateName}
                  onChange={(e) => setNewMp({ ...newMp, stateName: e.target.value })}
                  placeholder="State"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
                <input
                  required
                  value={newMp.constituencyName}
                  onChange={(e) => setNewMp({ ...newMp, constituencyName: e.target.value })}
                  placeholder="Constituency"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <button type="submit" className="w-full py-2 rounded-xl bg-orange-500 text-white text-xs font-bold">
                Save MP Record
              </button>
            </form>

            {/* Upload Photo / Avatar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Upload className="w-4 h-4 text-orange-500" /> Upload MP Photo or Cartoon Avatar
              </h2>
              <select
                value={uploadMpId}
                onChange={(e) => setUploadMpId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50"
              >
                {mps.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.mpCode})
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <select
                  value={uploadKind}
                  onChange={(e) => setUploadKind(e.target.value as 'photo' | 'avatar')}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50"
                >
                  <option value="photo">Official Photo</option>
                  <option value="avatar">Custom Cartoon Avatar</option>
                </select>
                <input type="file" accept="image/*" onChange={handleFileUpload} className="text-xs" />
              </div>
            </div>

            {/* Bulk JSON Import */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-orange-500" /> Bulk JSON MP Import
              </h2>
              <textarea
                rows={4}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='[{"mpCode":"LS18-999","fullName":"...","houseCode":"LOK_SABHA","partyShort":"DMK","stateName":"Tamil Nadu","constituencyName":"..."}]'
                className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-200"
              />
              <button
                type="button"
                onClick={handleBulkImport}
                className="px-4 py-2 rounded-xl bg-[#0B1B36] text-white text-xs font-bold"
              >
                Import JSON Records
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-900 mb-3">MP Directory Management (First 40)</h2>
            <table className="w-full text-xs text-left">
              <thead className="text-slate-500 border-b">
                <tr>
                  <th className="py-2">Code</th>
                  <th className="py-2">Name</th>
                  <th className="py-2">Party</th>
                  <th className="py-2">Constituency</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {mps.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 font-mono">{m.mpCode}</td>
                    <td className="py-2 font-semibold">{m.fullName}</td>
                    <td className="py-2">{m.party.shortName}</td>
                    <td className="py-2">{m.constituency.name}</td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteMP(m.id, m.fullName)}
                        className="text-red-600 hover:text-red-800 p-1"
                        title="Delete MP"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'seats' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
          <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-orange-500" /> Lok Sabha Seat Coordinate Verification (First 60)
          </h2>
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 border-b">
              <tr>
                <th className="py-2">Seat</th>
                <th className="py-2">Block</th>
                <th className="py-2">Coords (X, Y)</th>
                <th className="py-2">Assigned MP</th>
                <th className="py-2">Status</th>
                <th className="py-2 text-right">Toggle</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {seats.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 font-mono font-bold">{s.seatNumber}</td>
                  <td className="py-2">{s.block}</td>
                  <td className="py-2 font-mono">
                    ({s.coordX}, {s.coordY})
                  </td>
                  <td className="py-2">{s.mp ? `${s.mp.fullName} (${s.mp.party.shortName})` : 'Unassigned'}</td>
                  <td className="py-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        s.isVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {s.isVerified ? 'Verified' : 'Illustrative'}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSeatVerified(s)}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 font-semibold"
                    >
                      {s.isVerified ? 'Mark Illustrative' : 'Verify Seat'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Speaker Identification Events</h2>
            {speakerEvents.map((ev) => (
              <div key={ev.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold">{ev.mp?.fullName || 'UNKNOWN SPEAKER'}</div>
                  <div className="text-slate-500">
                    {ev.diarizationLabel} · {ev.verificationStatus} · {(ev.confidence * 100).toFixed(0)}% · Status:{' '}
                    <strong>{ev.reviewStatus}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => reviewSpeaker(ev.id, 'APPROVED')}
                    className="p-1.5 rounded bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                    title="Approve"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewSpeaker(ev.id, 'REJECTED')}
                    className="p-1.5 rounded bg-red-100 text-red-700 hover:bg-red-200"
                    title="Reject"
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">AI Translation Review Queue</h2>
            {translations.slice(0, 15).map((tr) => (
              <div key={tr.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold uppercase text-orange-600">
                    {tr.targetLanguage} · {tr.reviewStatus}
                  </div>
                  <div className="text-slate-700 truncate">{tr.translatedText}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => reviewTranslation(tr.id, 'APPROVED')}
                    className="p-1.5 rounded bg-emerald-100 text-emerald-700"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewTranslation(tr.id, 'REJECTED')}
                    className="p-1.5 rounded bg-red-100 text-red-700"
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'streams' && overview && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={saveStream} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Radio className="w-4 h-4 text-orange-500" /> Configure YouTube Video Feed
            </h2>
            <p className="text-xs text-slate-600">
              Enter an HTTPS video link from a source you are authorized to display, then identify the publisher
              accurately. A channel URL alone is not an embeddable video. This app embeds YouTube’s player and does not
              restream the video.
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-slate-700">
                House
                <select
                  value={streamForm.houseCode}
                  onChange={(e) => {
                    const houseCode = e.target.value as 'LOK_SABHA' | 'RAJYA_SABHA';
                    setStreamForm((prev) => ({
                      ...prev,
                      houseCode,
                      title: `${houseCode === 'LOK_SABHA' ? 'Lok Sabha' : 'Rajya Sabha'} — YouTube Video Feed`,
                      sourceProvider: 'Sansad TV Official YouTube',
                    }));
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="LOK_SABHA">Lok Sabha</option>
                  <option value="RAJYA_SABHA">Rajya Sabha</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Update existing stream
                <select
                  value={streamForm.id}
                  onChange={(e) => {
                    const selected = overview.streams.find((stream) => stream.id === e.target.value);
                    setStreamForm((prev) => ({
                      ...prev,
                      id: selected?.id || '',
                      houseCode: selected?.house.code === 'RAJYA_SABHA' ? 'RAJYA_SABHA' : 'LOK_SABHA',
                      title: selected?.title || prev.title,
                      streamUrl: selected?.streamUrl || '',
                      sourceProvider: selected?.sourceProvider || 'Sansad TV Official YouTube',
                      status: selected?.status === 'ONLINE' ? 'ONLINE' : 'OFFLINE',
                    }));
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Create new stream</option>
                  {overview.streams.map((stream) => (
                    <option key={stream.id} value={stream.id}>
                      {stream.house.name} — {stream.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-xs font-semibold text-slate-700">
              Stream title
              <input
                required
                minLength={3}
                value={streamForm.title}
                onChange={(e) => setStreamForm((prev) => ({ ...prev, title: e.target.value }))}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Channel / publisher
              <input
                required
                minLength={2}
                value={streamForm.sourceProvider}
                onChange={(e) => setStreamForm((prev) => ({ ...prev, sourceProvider: e.target.value }))}
                placeholder="e.g. Sansad TV Official YouTube or News18 India"
                className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              YouTube live video URL
              <input
                required
                type="url"
                value={streamForm.streamUrl}
                onChange={(e) => setStreamForm((prev) => ({ ...prev, streamUrl: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=..."
                className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </label>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <label className="text-xs font-semibold text-slate-700">
                Broadcast status
                <select
                  value={streamForm.status}
                  onChange={(e) => setStreamForm((prev) => ({ ...prev, status: e.target.value as 'ONLINE' | 'OFFLINE' }))}
                  className="mt-1 block px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="ONLINE">Online — show video</option>
                  <option value="OFFLINE">Offline — hide video</option>
                </select>
              </label>
              <button
                type="submit"
                disabled={savingStream}
                className="px-4 py-2 rounded-xl bg-[#0B1B36] text-white text-xs font-bold disabled:opacity-50"
              >
                {savingStream ? 'Saving…' : streamForm.id ? 'Update stream' : 'Add stream'}
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Radio className="w-4 h-4 text-orange-500" /> Configured Live Streams
            </h2>
            {overview.streams.map((st) => (
              <div key={st.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-bold text-slate-900">{st.title}</div>
                <div className="text-slate-600">
                  House: {st.house.name} · Provider: {st.sourceProvider} · Status: <strong>{st.status}</strong>
                </div>
              </div>
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Parliamentary Sessions</h2>
            {overview.sessions.map((se) => (
              <div key={se.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-bold text-slate-900">{se.title}</div>
                <div className="text-slate-600">
                  House: {se.house.name} · Status: <strong>{se.status}</strong> · {se.isDemo ? 'Demo' : 'Official'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && overview && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Administrative Audit Trail</h2>
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 border-b">
              <tr>
                <th className="py-2">Timestamp</th>
                <th className="py-2">Action</th>
                <th className="py-2">Entity</th>
                <th className="py-2">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {overview.auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 font-mono">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="py-2 font-bold">{log.action}</td>
                  <td className="py-2">{log.entityType}</td>
                  <td className="py-2">{log.user?.email || 'System'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
