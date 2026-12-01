import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Radio,
  Languages,
  MapPin,
  ShieldCheck,
  Users,
  Sparkles,
  CheckCircle2,
  Landmark,
} from 'lucide-react';
import { CartoonAvatar } from '../components/CartoonAvatar';
import { apiFetch } from '../lib/api';
import type { MP } from '../types';

const LANGUAGE_BADGES = [
  'தமிழ் · Tamil',
  'हिन्दी · Hindi',
  'English',
  'తెలుగు · Telugu',
  'മലയാളം · Malayalam',
  'ಕನ್ನಡ · Kannada',
  'বাংলা · Bengali',
  'मराठी · Marathi',
  'ગુજરાતી · Gujarati',
  'ਪੰਜਾਬੀ · Punjabi',
  'ଓଡ଼ିଆ · Odia',
  'অসমীয়া · Assamese',
  'اردو · Urdu',
  'संस्कृतम् · Sanskrit',
];

export const LandingPage: React.FC = () => {
  const [featuredMPs, setFeaturedMPs] = useState<MP[]>([]);
  const [activeDemoIdx, setActiveDemoIdx] = useState(0);

  useEffect(() => {
    apiFetch<{ items: MP[] }>('/mps?limit=6&sort=name_asc')
      .then((res) => setFeaturedMPs(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (featuredMPs.length === 0) return;
    const id = setInterval(() => {
      setActiveDemoIdx((i) => (i + 1) % featuredMPs.length);
    }, 3200);
    return () => clearInterval(id);
  }, [featuredMPs.length]);

  const spotlightMP = featuredMPs[activeDemoIdx];

  return (
    <div className="bg-slate-50">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#0B1B36] text-white">
        <div className="absolute inset-0 opacity-20 parliament-grid-bg pointer-events-none" />
        <div className="max-w-[1360px] mx-auto px-4 py-16 lg:py-24 grid lg:grid-cols-12 gap-10 items-center relative">
          <div className="lg:col-span-7 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-orange-300"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI-Powered Indian Parliamentary Monitoring Platform
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]"
            >
              Every Voice. <br />
              <span className="text-orange-400">Every Language.</span> <br />
              One Parliament.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.16 }}
              className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed"
            >
              MAKKALAVAI empowers citizens across India to follow Lok Sabha and Rajya Sabha proceedings in real time —
              combining interactive hemicycle seating, expressive speaking MP cartoon avatars, verified speaker
              corroboration, and constitutional-grade multilingual AI translation.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.24 }}
              className="flex flex-wrap items-center gap-3 pt-2"
            >
              <Link
                to="/seating-map"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition"
              >
                Explore Chamber Seating Map
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/live/lok-sabha"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-sm font-semibold text-white transition"
              >
                <Radio className="w-4 h-4 text-orange-400" />
                Lok Sabha Live Monitor
              </Link>
              <Link
                to="/mps"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-slate-200 hover:text-white transition"
              >
                <Users className="w-4 h-4" />
                Browse All MPs
              </Link>
            </motion.div>
          </div>

          {/* Interactive Avatar & Chamber Preview Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.15 }}
            className="lg:col-span-5"
          >
            <div className="bg-white/10 backdrop-blur-xl rounded-3xl border border-white/15 p-6 shadow-2xl">
              <div className="flex items-center justify-between text-xs text-slate-300 pb-4 border-b border-white/10">
                <span className="flex items-center gap-2 font-semibold text-white">
                  <Landmark className="w-4 h-4 text-orange-400" />
                  Animated MP Avatar Preview
                </span>
                <span className="px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300 border border-orange-400/30 font-medium">
                  Demo Showcase
                </span>
              </div>

              {spotlightMP ? (
                <div className="py-6 flex flex-col items-center text-center">
                  <CartoonAvatar
                    config={spotlightMP.avatar?.svgConfigJson}
                    customUrl={spotlightMP.avatar?.customAvatarUrl}
                    fullName={spotlightMP.fullName}
                    partyColor={spotlightMP.party.colorHex}
                    isSpeaking
                    size={124}
                    showWaveform
                  />
                  <div className="mt-4">
                    <div className="text-lg font-bold text-white">{spotlightMP.fullName}</div>
                    <div className="text-xs text-slate-300 mt-0.5">
                      {spotlightMP.party.shortName} · {spotlightMP.constituency.name}, {spotlightMP.state.name}
                    </div>
                  </div>

                  <div className="mt-5 w-full bg-slate-950/60 rounded-xl p-3.5 text-left border border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>AI Live Translation (Tamil / தமிழ்)</span>
                      <span className="text-emerald-400 font-mono">94% Conf.</span>
                    </div>
                    <p className="text-xs text-slate-100 leading-relaxed">
                      “மாண்புமிகு சபாநாயகர் அவர்களே, மக்களவை கேள்வி நேரத்தில் ஒவ்வொரு குடிமகனுக்கும் தாய்மொழியில் நாடாளுமன்ற நடவடிக்கைகள் சென்றடைய வேண்டும்.”
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-16 text-center text-sm text-slate-300">Loading Parliament Directory...</div>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Supported Languages Ribbon */}
      <section className="bg-white border-b border-slate-200 py-4 px-4 overflow-hidden">
        <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-center gap-2">
          {LANGUAGE_BADGES.map((lang) => (
            <span
              key={lang}
              className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200"
            >
              {lang}
            </span>
          ))}
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="max-w-[1360px] mx-auto px-4 py-14">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Civic Transparency Built on Constitutional Precision
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Designed with strict verification boundaries: AI diarization never overrides official metadata, AI transcripts
            are always labeled, and illustrative chamber coordinates are distinguished from verified seats.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: MapPin,
              title: 'Interactive Seating Maps',
              desc: 'Zoomable 543-seat Lok Sabha and 245-seat Rajya Sabha hemicycle chambers with party coding and live speaker focus.',
              to: '/seating-map',
            },
            {
              icon: Sparkles,
              title: 'Animated Cartoon Avatars',
              desc: 'Expressive speaking MP avatars appear directly above their chamber seat with synchronized mouth, mic, and waveform motion.',
              to: '/live/lok-sabha',
            },
            {
              icon: Languages,
              title: '15+ Indian Languages',
              desc: 'Real-time side-by-side transcripts and translations preserving constitutional terms like Question Hour & Consolidated Fund.',
              to: '/translation',
            },
            {
              icon: ShieldCheck,
              title: 'Strict Identity Safeguards',
              desc: 'Uncorroborated speaker turns display UNKNOWN SPEAKER with zero fabricated avatar display. Full admin review & audit logs.',
              to: '/about',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                to={card.to}
                className="group bg-white rounded-2xl border border-slate-200 p-6 hover:border-orange-300 hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-slate-900 text-orange-400 flex items-center justify-center mb-4 group-hover:bg-orange-500 group-hover:text-white transition">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">{card.desc}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-orange-600">
                  Open module <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition" />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Integrity Checklist */}
        <div className="mt-10 bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Verified 18th Lok Sabha & Rajya Sabha Records
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Explicit Development Demo Mode Labeling
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Server-Side AI Keys & RBAC Protection
            </span>
          </div>
          <Link to="/dashboard" className="text-xs font-bold text-[#0B1B36] hover:text-orange-600 flex items-center gap-1">
            Launch Command Dashboard <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
};
