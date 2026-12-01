import { create } from 'zustand';
import type { ActiveHouseState, HouseCode, LanguageOption, UserInfo } from '../types';

export const DEFAULT_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', script: 'Latin' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', script: 'Tamil' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', script: 'Devanagari' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', script: 'Telugu' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', script: 'Malayalam' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', script: 'Kannada' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', script: 'Bengali' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', script: 'Devanagari' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', script: 'Gujarati' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', script: 'Gurmukhi' },
  { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', script: 'Odia' },
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', script: 'Bengali-Assamese' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', script: 'Perso-Arabic' },
  { code: 'sa', name: 'Sanskrit', nativeName: 'संस्कृतम्', script: 'Devanagari' },
  { code: 'ks', name: 'Kashmiri', nativeName: 'कॉशुर / کٲشُر', script: 'Devanagari/Perso-Arabic' },
];

const emptyHouseState = (houseCode: HouseCode): ActiveHouseState => ({
  houseCode,
  sessionStatus: 'DEMO',
  streamStatus: 'DEMO',
  isDemo: true,
  currentSpeaker: null,
  activeSpeechId: null,
  liveTranscripts: [],
  recentSpeakers: [],
});

interface AppState {
  preferredLang: string;
  setPreferredLang: (lang: string) => void;
  user: UserInfo | null;
  token: string | null;
  setAuth: (user: UserInfo | null, token: string | null) => void;
  logout: () => void;
  socketConnected: boolean;
  setSocketConnected: (connected: boolean) => void;
  houseStates: Record<HouseCode, ActiveHouseState>;
  setHouseState: (houseCode: HouseCode, state: ActiveHouseState) => void;
  patchHouseState: (houseCode: HouseCode, updater: (prev: ActiveHouseState) => ActiveHouseState) => void;
}

const storedUser = (() => {
  try {
    const raw = localStorage.getItem('makkalavai_user');
    return raw ? (JSON.parse(raw) as UserInfo) : null;
  } catch {
    return null;
  }
})();

export const useAppStore = create<AppState>((set) => ({
  preferredLang: localStorage.getItem('makkalavai_lang') || 'ta',
  setPreferredLang: (lang) => {
    localStorage.setItem('makkalavai_lang', lang);
    set({ preferredLang: lang });
  },
  user: storedUser,
  token: localStorage.getItem('makkalavai_token'),
  setAuth: (user, token) => {
    if (token && user) {
      localStorage.setItem('makkalavai_token', token);
      localStorage.setItem('makkalavai_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('makkalavai_token');
      localStorage.removeItem('makkalavai_user');
    }
    set({ user, token });
  },
  logout: () => {
    localStorage.removeItem('makkalavai_token');
    localStorage.removeItem('makkalavai_user');
    set({ user: null, token: null });
  },
  socketConnected: false,
  setSocketConnected: (socketConnected) => set({ socketConnected }),
  houseStates: {
    LOK_SABHA: emptyHouseState('LOK_SABHA'),
    RAJYA_SABHA: emptyHouseState('RAJYA_SABHA'),
  },
  setHouseState: (houseCode, state) =>
    set((s) => ({
      houseStates: { ...s.houseStates, [houseCode]: state },
    })),
  patchHouseState: (houseCode, updater) =>
    set((s) => ({
      houseStates: {
        ...s.houseStates,
        [houseCode]: updater(s.houseStates[houseCode]),
      },
    })),
}));
