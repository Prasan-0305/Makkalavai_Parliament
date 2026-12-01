import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Filter, ChevronLeft, ChevronRight, ExternalLink, MapPin } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { CartoonAvatar } from '../components/CartoonAvatar';
import type { MP, ParliamentHouse, PoliticalParty, StateInfo } from '../types';

export const AllMPsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<MP[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [house, setHouse] = useState(searchParams.get('house') || '');
  const [party, setParty] = useState(searchParams.get('party') || '');
  const [state, setState] = useState(searchParams.get('state') || '');
  const [constituency, setConstituency] = useState('');
  const [sort, setSort] = useState('name_asc');

  const [filters, setFilters] = useState<{
    houses: ParliamentHouse[];
    parties: PoliticalParty[];
    states: StateInfo[];
  }>({ houses: [], parties: [], states: [] });

  useEffect(() => {
    apiFetch<{ houses: ParliamentHouse[]; parties: PoliticalParty[]; states: StateInfo[] }>('/mps/meta/filters')
      .then(setFilters)
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (house) params.set('house', house);
    if (party) params.set('party', party);
    if (state) params.set('state', state);
    if (constituency) params.set('constituency', constituency);
    params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', '24');

    apiFetch<{ items: MP[]; pagination: { total: number; totalPages: number } }>(`/mps?${params.toString()}`)
      .then((res) => {
        setItems(res.items);
        setTotal(res.pagination.total);
        setTotalPages(res.pagination.totalPages);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [search, house, party, state, constituency, sort, page]);

  const resetFilters = () => {
    setSearch('');
    setHouse('');
    setParty('');
    setState('');
    setConstituency('');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Members of Parliament Directory
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Verified directory of sitting 18th Lok Sabha and Rajya Sabha MPs ({total} matching members).
          </p>
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-semibold text-orange-600 hover:text-orange-700"
        >
          Reset all filters
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search MP name, ID, or constituency..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </div>

        <select
          value={house}
          onChange={(e) => {
            setHouse(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
        >
          <option value="">All Houses</option>
          {filters.houses.map((h) => (
            <option key={h.id} value={h.code}>
              {h.name}
            </option>
          ))}
        </select>

        <select
          value={party}
          onChange={(e) => {
            setParty(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
        >
          <option value="">All Political Parties</option>
          {filters.parties.map((p) => (
            <option key={p.id} value={p.shortName}>
              {p.shortName} — {p.fullName}
            </option>
          ))}
        </select>

        <select
          value={state}
          onChange={(e) => {
            setState(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
        >
          <option value="">All States / UTs</option>
          {filters.states.map((s) => (
            <option key={s.id} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50"
        >
          <option value="name_asc">Sort: Name (A → Z)</option>
          <option value="name_desc">Sort: Name (Z → A)</option>
          <option value="party">Sort: Political Party</option>
          <option value="state">Sort: State / UT</option>
        </select>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          <Filter className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          No Members of Parliament matched your selected filters.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((mp) => (
            <Link
              key={mp.id}
              to={`/mps/${mp.id}`}
              className="group bg-white rounded-2xl border border-slate-200 p-4 hover:border-orange-300 hover:shadow-md transition flex flex-col justify-between"
            >
              <div className="flex items-start gap-3.5">
                <CartoonAvatar
                  config={mp.avatar?.svgConfigJson}
                  customUrl={mp.avatar?.customAvatarUrl}
                  fullName={mp.fullName}
                  partyColor={mp.party.colorHex}
                  size={64}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[10px] text-slate-500">{mp.mpCode}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {mp.house.name}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-1 truncate group-hover:text-orange-600 transition">
                    {mp.fullName}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: mp.party.colorHex }} />
                    <span className="text-xs font-semibold text-slate-700 truncate">{mp.party.shortName}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 truncate">
                    {mp.constituency.name}, {mp.state.name}
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {mp.seat ? `${mp.seat.seatNumber} (${mp.seat.isVerified ? 'Verified' : 'Illust.'})` : 'No seat'}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-orange-600">
                  View Profile <ExternalLink className="w-3 h-3" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between pt-2">
        <span className="text-xs text-slate-600">
          Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} MPs)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
