import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic } from 'lucide-react';
import type { AvatarConfig } from '../types';
import { resolveAssetUrl } from '../lib/api';

interface CartoonAvatarProps {
  config?: AvatarConfig | string | null;
  customUrl?: string | null;
  fullName: string;
  partyColor?: string;
  isSpeaking?: boolean;
  size?: number;
  showWaveform?: boolean;
  className?: string;
}

function parseConfig(cfg?: AvatarConfig | string | null, partyColor = '#0F2447'): AvatarConfig {
  if (!cfg) {
    return {
      genderStyle: 'masculine',
      skinTone: '#D99B72',
      hairStyle: 'side-part',
      hairColor: '#1E293B',
      glasses: 'none',
      facialHair: 'clean',
      attire: 'kurta-nehru-jacket',
      jacketColor: '#1E293B',
      accentColor: partyColor,
      bindi: false,
    };
  }
  if (typeof cfg === 'string') {
    try {
      const parsed = JSON.parse(cfg) as AvatarConfig;
      return {
        genderStyle: parsed.genderStyle ?? 'masculine',
        skinTone: parsed.skinTone ?? '#D99B72',
        hairStyle: parsed.hairStyle ?? 'side-part',
        hairColor: parsed.hairColor ?? '#1E293B',
        glasses: parsed.glasses ?? 'none',
        facialHair: parsed.facialHair ?? 'clean',
        attire: parsed.attire ?? 'kurta-nehru-jacket',
        jacketColor: parsed.jacketColor ?? '#1E293B',
        accentColor: parsed.accentColor ?? partyColor,
        bindi: parsed.bindi ?? false,
      };
    } catch {
      return parseConfig(null, partyColor);
    }
  }
  return { ...cfg, accentColor: cfg.accentColor ?? partyColor };
}

const MOUTH_SHAPES = [
  // 0: closed neutral smile
  'M 43 63 Q 50 66 57 63',
  // 1: slightly open
  'M 44 62 Q 50 68 56 62 Q 50 64 44 62',
  // 2: wide vowel speaking
  'M 42 61 Q 50 72 58 61 Q 50 65 42 61',
  // 3: rounded O
  'M 45 62 Q 50 69 55 62 Q 50 59 45 62',
];

export const CartoonAvatar: React.FC<CartoonAvatarProps> = ({
  config,
  customUrl,
  fullName,
  partyColor = '#F97316',
  isSpeaking = false,
  size = 88,
  showWaveform = false,
  className = '',
}) => {
  const c = parseConfig(config, partyColor);
  const [mouthFrame, setMouthFrame] = useState(0);
  const [blink, setBlink] = useState(false);

  // Articulated mouth viseme loop when speaking
  useEffect(() => {
    if (!isSpeaking) {
      setMouthFrame(0);
      return;
    }
    const sequence = [1, 2, 3, 2, 1, 2, 0, 3, 2, 1];
    let idx = 0;
    const id = setInterval(() => {
      idx = (idx + 1) % sequence.length;
      setMouthFrame(sequence[idx]);
    }, 150);
    return () => clearInterval(id);
  }, [isSpeaking]);

  // Natural eye blink
  useEffect(() => {
    const id = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 140);
    }, 3600);
    return () => clearInterval(id);
  }, []);

  const resolvedCustom = resolveAssetUrl(customUrl);
  const accent = c.accentColor || partyColor;

  return (
    <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        {/* Acoustic ripple rings while speaking */}
        <AnimatePresence>
          {isSpeaking && (
            <>
              <motion.span
                key="ring-1"
                initial={{ scale: 0.9, opacity: 0.7 }}
                animate={{ scale: 1.45, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }}
                className="absolute inset-0 rounded-full border-2 pointer-events-none"
                style={{ borderColor: accent }}
              />
              <motion.span
                key="ring-2"
                initial={{ scale: 0.9, opacity: 0.55 }}
                animate={{ scale: 1.68, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut', delay: 0.55 }}
                className="absolute inset-0 rounded-full border-2 pointer-events-none"
                style={{ borderColor: '#F97316' }}
              />
            </>
          )}
        </AnimatePresence>

        {/* Main Avatar Frame */}
        <motion.div
          animate={
            isSpeaking
              ? { y: [0, -2.5, 0, -1.5, 0], scale: [1, 1.025, 1] }
              : { y: 0, scale: 1 }
          }
          transition={
            isSpeaking
              ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.25 }
          }
          className="relative rounded-full overflow-hidden bg-gradient-to-b from-slate-100 to-slate-200 shadow-md border-[3px]"
          style={{
            width: size,
            height: size,
            borderColor: isSpeaking ? accent : '#E2E8F0',
            boxShadow: isSpeaking ? `0 8px 24px -4px ${accent}55` : undefined,
          }}
          title={fullName}
        >
          {resolvedCustom ? (
            <img src={resolvedCustom} alt={`${fullName} cartoon avatar`} className="w-full h-full object-cover" />
          ) : (
            <svg viewBox="0 0 100 100" className="w-full h-full" aria-label={`${fullName} cartoon avatar`}>
              {/* Soft backdrop circle */}
              <circle cx="50" cy="50" r="50" fill="#F8FAFC" />
              <circle cx="50" cy="50" r="46" fill={`${accent}14`} />

              {/* Shoulders / Attire */}
              <path
                d="M 14 100 C 16 77, 30 72, 50 72 C 70 72, 84 77, 86 100 Z"
                fill={c.jacketColor || '#1E293B'}
              />
              {/* Inner Kurta / Collar */}
              <path d="M 38 72 L 50 92 L 62 72 Z" fill="#FFFFFF" />
              {c.attire === 'kurta-angavastram' && (
                <>
                  <path d="M 27 76 L 40 100 L 47 100 L 36 73 Z" fill="#FFF7ED" />
                  <path d="M 27 76 L 29 75 L 42 100 L 40 100 Z" fill="#D97706" />
                </>
              )}
              {c.attire?.startsWith('saree') && (
                <path d="M 22 82 Q 50 74 78 96 L 78 100 L 22 100 Z" fill={accent} opacity="0.88" />
              )}
              {/* Party Lapel Pin */}
              <circle cx="65" cy="84" r="3.4" fill={accent} stroke="#FFFFFF" strokeWidth="1" />

              {/* Neck */}
              <rect x="43" y="62" width="14" height="14" rx="5" fill={c.skinTone || '#D99B72'} />

              {/* Back hair for feminine styles */}
              {c.genderStyle === 'feminine' && c.hairStyle === 'bun' && (
                <circle cx="50" cy="21" r="12" fill={c.hairColor || '#1E293B'} />
              )}
              {c.genderStyle === 'feminine' && c.hairStyle === 'shoulder-parted' && (
                <path
                  d="M 25 40 C 23 58, 25 74, 34 78 L 66 78 C 75 74, 77 58, 75 40 Z"
                  fill={c.hairColor || '#1E293B'}
                />
              )}

              {/* Ears */}
              <circle cx="28" cy="48" r="4.5" fill={c.skinTone || '#D99B72'} />
              <circle cx="72" cy="48" r="4.5" fill={c.skinTone || '#D99B72'} />

              {/* Head */}
              <rect x="29" y="25" width="42" height="45" rx="20" fill={c.skinTone || '#D99B72'} />

              {/* Hair Top */}
              {c.hairStyle === 'silver-crown' ? (
                <path d="M 28 42 C 28 22, 72 22, 72 42 C 66 30, 34 30, 28 42 Z" fill="#94A3B8" />
              ) : c.hairStyle === 'receding-classic' ? (
                <path
                  d="M 29 41 C 29 30, 36 27, 39 29 C 42 24, 58 24, 61 29 C 64 27, 71 30, 71 41 C 66 33, 34 33, 29 41 Z"
                  fill={c.hairColor || '#1E293B'}
                />
              ) : (
                <path
                  d="M 28 43 C 27 21, 73 21, 72 43 C 66 32, 54 29, 50 32 C 42 29, 34 33, 28 43 Z"
                  fill={c.hairColor || '#1E293B'}
                />
              )}

              {/* Bindi */}
              {c.bindi && <circle cx="50" cy="39" r="1.7" fill="#DC2626" />}

              {/* Eyebrows (animated subtly while speaking) */}
              <motion.path
                d="M 36 42 Q 41 40 45 42"
                stroke={c.hairColor || '#1E293B'}
                strokeWidth="1.9"
                strokeLinecap="round"
                fill="none"
                animate={isSpeaking ? { y: [0, -1.2, 0] } : { y: 0 }}
                transition={{ duration: 0.7, repeat: Infinity }}
              />
              <motion.path
                d="M 55 42 Q 59 40 64 42"
                stroke={c.hairColor || '#1E293B'}
                strokeWidth="1.9"
                strokeLinecap="round"
                fill="none"
                animate={isSpeaking ? { y: [0, -1.2, 0] } : { y: 0 }}
                transition={{ duration: 0.7, repeat: Infinity }}
              />

              {/* Eyes */}
              {blink ? (
                <>
                  <line x1="38" y1="47" x2="44" y2="47" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
                  <line x1="56" y1="47" x2="62" y2="47" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="41" cy="47" r="2.7" fill="#0F172A" />
                  <circle cx="41.8" cy="46.2" r="0.8" fill="#FFFFFF" />
                  <circle cx="59" cy="47" r="2.7" fill="#0F172A" />
                  <circle cx="59.8" cy="46.2" r="0.8" fill="#FFFFFF" />
                </>
              )}

              {/* Glasses */}
              {c.glasses !== 'none' && (
                <g stroke={c.glasses === 'round-gold' ? '#B45309' : '#0F172A'} strokeWidth="1.5" fill="none">
                  <rect x="35" y="43" width="12" height="8.5" rx={c.glasses === 'round-gold' ? '4.5' : '2'} />
                  <rect x="53" y="43" width="12" height="8.5" rx={c.glasses === 'round-gold' ? '4.5' : '2'} />
                  <line x1="47" y1="47" x2="53" y2="47" />
                </g>
              )}

              {/* Nose */}
              <path d="M 50 47 L 48.5 54 L 51.5 54.5" stroke="#9A5B3A" strokeWidth="1.4" strokeLinecap="round" fill="none" />

              {/* Facial hair */}
              {c.facialHair === 'full-beard' && (
                <path
                  d="M 32 54 C 33 68, 43 72, 50 72 C 57 72, 67 68, 68 54 C 63 59, 57 59, 50 59 C 43 59, 37 59, 32 54 Z"
                  fill={c.hairColor || '#334155'}
                  opacity="0.92"
                />
              )}
              {c.facialHair === 'mustache' && (
                <path
                  d="M 41 58 Q 46 55.5 50 58 Q 54 55.5 59 58"
                  stroke={c.hairColor || '#1E293B'}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                />
              )}

              {/* Articulated Mouth */}
              {mouthFrame === 0 ? (
                <path d={MOUTH_SHAPES[0]} stroke="#7C2D12" strokeWidth="2" strokeLinecap="round" fill="none" />
              ) : (
                <path d={MOUTH_SHAPES[mouthFrame]} fill="#7F1D1D" stroke="#FFFFFF" strokeWidth="0.7" />
              )}
            </svg>
          )}
        </motion.div>

        {/* Live Microphone Indicator Badge */}
        <AnimatePresence>
          {isSpeaking && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-orange-600 text-white flex items-center justify-center shadow-lg border-2 border-white"
            >
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 0.8, repeat: Infinity }}
              >
                <Mic className="w-3.5 h-3.5" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Live Audio Waveform */}
      {showWaveform && isSpeaking && (
        <div className="mt-1.5 flex items-end justify-center gap-0.5 h-4 px-2 py-0.5 rounded-full bg-slate-900/90 border border-slate-700">
          {[0, 1, 2, 3, 4, 5].map((bar) => (
            <motion.span
              key={bar}
              className="w-1 rounded-full"
              style={{ backgroundColor: bar % 2 === 0 ? '#F97316' : '#38BDF8' }}
              animate={{ height: ['3px', `${8 + (bar % 3) * 4}px`, '4px', '12px', '3px'] }}
              transition={{
                duration: 0.65 + bar * 0.08,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
