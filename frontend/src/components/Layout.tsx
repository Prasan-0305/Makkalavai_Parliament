import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Radio,
  Users,
  MapPin,
  Languages,
  Archive,
  BarChart3,
  ShieldCheck,
  Info,
  LogIn,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { DEFAULT_LANGUAGES, useAppStore } from '../store/useAppStore';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/live/lok-sabha', label: 'Lok Sabha Live', icon: Radio },
  { to: '/live/rajya-sabha', label: 'Rajya Sabha Live', icon: Radio },
  { to: '/mps', label: 'All MPs', icon: Users },
  { to: '/seating-map', label: 'Seating Map', icon: MapPin },
  { to: '/translation', label: 'Live Translation', icon: Languages },
  { to: '/archives', label: 'Speech Archives', icon: Archive },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin', label: 'Admin', icon: ShieldCheck },
  { to: '/about', label: 'About', icon: Info },
];

export const Layout: React.FC = () => {
  const { preferredLang, setPreferredLang, user, logout, socketConnected } = useAppStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Subtle Official Tricolour Accent */}
      <div className="h-1 w-full tricolour-bar shrink-0" />

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#0B1B36]/95 backdrop-blur-md text-white border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="lg:hidden p-2 rounded-lg hover:bg-white/10"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link to="/" className="flex items-center gap-2.5 group">
              <img src="/parliament-mark.svg" alt="" className="w-9 h-9 rounded-xl shadow-md" />
              <div>
                <div className="text-sm font-extrabold tracking-wide leading-none flex items-center gap-2">
                  MAKKALAVAI
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/10 text-orange-300 border border-orange-400/30">
                    DEMO MODE
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 leading-tight hidden sm:block">
                  Every Voice. Every Language. One Parliament.
                </div>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition ${
                      isActive
                        ? 'bg-orange-500 text-white shadow-sm'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          {/* Right Controls: Language Selector, Socket Status, Auth */}
          <div className="flex items-center gap-2.5">
            <div
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                socketConnected
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                  : 'bg-amber-500/15 text-amber-300 border-amber-400/30'
              }`}
              title="Real-time Socket.IO connection"
            >
              {socketConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {socketConnected ? 'Real-Time Ready' : 'Connecting...'}
            </div>

            <select
              value={preferredLang}
              onChange={(e) => setPreferredLang(e.target.value)}
              aria-label="Preferred Language"
              className="bg-white/10 text-white border border-white/20 rounded-lg px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-400"
            >
              {DEFAULT_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="text-slate-900">
                  {l.nativeName} ({l.name})
                </option>
              ))}
            </select>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline text-xs text-slate-300">
                  {user.fullName.split(' ')[0]} ·{' '}
                  <strong className="text-orange-300">{user.role}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-xs font-semibold text-white transition"
              >
                <LogIn className="w-3.5 h-3.5" />
                Login
              </Link>
            )}
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-white/10 bg-[#0B1B36] px-4 py-3 grid grid-cols-2 gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 ${
                      isActive ? 'bg-orange-500 text-white' : 'text-slate-200 hover:bg-white/10'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-5 px-4 text-xs text-slate-500">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-800">MAKKALAVAI</span>
            <span>·</span>
            <span>Every Voice. Every Language. One Parliament.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>AI transcripts & translations are clearly labeled.</span>
            <span>Illustrative chamber seating unless marked Admin-Verified.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
