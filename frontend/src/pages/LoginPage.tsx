import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Landmark, Lock, Mail, UserPlus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAppStore } from '../store/useAppStore';
import type { UserInfo } from '../types';

export const LoginPage: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('admin@makkalavai.gov.in');
  const [password, setPassword] = useState('Makkalavai@2026');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { setAuth } = useAppStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload = mode === 'login' ? { email, password } : { email, password, fullName };
      const res = await apiFetch<{ token: string; user: UserInfo }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuth(res.user, res.token);
      navigate(res.user.role === 'ADMIN' || res.user.role === 'MODERATOR' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[78vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-lg p-7 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#0B1B36] text-orange-400 flex items-center justify-center mx-auto">
            <Landmark className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {mode === 'login' ? 'Sign in to MAKKALAVAI' : 'Create Citizen Account'}
          </h1>
          <p className="text-xs text-slate-500">
            JWT-secured access for Parliamentary Monitoring & Administration
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-400"
                placeholder="Your full name"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold transition"
          >
            {loading ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Register'}
          </button>
        </form>

        {/* Development Quick-Fill Helper */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
          <div className="font-bold text-slate-700">Development Seeded Accounts:</div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setEmail('admin@makkalavai.gov.in');
                setPassword('Makkalavai@2026');
              }}
              className="px-2.5 py-1 rounded bg-white border border-slate-300 font-semibold hover:border-orange-400"
            >
              Admin Demo
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setEmail('reviewer@makkalavai.gov.in');
                setPassword('Reviewer@2026');
              }}
              className="px-2.5 py-1 rounded bg-white border border-slate-300 font-semibold hover:border-orange-400"
            >
              Moderator
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setEmail('citizen@makkalavai.gov.in');
                setPassword('Citizen@2026');
              }}
              className="px-2.5 py-1 rounded bg-white border border-slate-300 font-semibold hover:border-orange-400"
            >
              Citizen
            </button>
          </div>
        </div>

        <div className="text-center text-xs text-slate-600">
          {mode === 'login' ? (
            <button
              type="button"
              onClick={() => setMode('register')}
              className="font-semibold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1"
            >
              <UserPlus className="w-3.5 h-3.5" /> Need a citizen account? Register
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="font-semibold text-orange-600 hover:text-orange-700"
            >
              Already have an account? Sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
