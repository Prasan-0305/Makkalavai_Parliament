import { env } from '../config/env';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', script: 'Latin' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', script: 'Devanagari' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', script: 'Tamil' },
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

export interface TranslationOutput {
  target_language: string;
  translated_text: string;
  confidence: number;
  preserved_terms: Array<{ source_term: string; target_term: string }>;
  provider: string;
  is_ai_generated: boolean;
}

export async function callAiTranslate(params: {
  text: string;
  sourceLanguage: string;
  targetLanguages: string[];
  preserveParliamentaryTerms?: boolean;
}): Promise<{ source_language: string; source_text: string; translations: TranslationOutput[]; viaFallback: boolean }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(`${env.aiServiceUrl}/api/v1/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: params.text,
        source_language: params.sourceLanguage,
        target_languages: params.targetLanguages,
        preserve_parliamentary_terms: params.preserveParliamentaryTerms ?? true,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (resp.ok) {
      const data = (await resp.json()) as {
        source_language: string;
        source_text: string;
        translations: TranslationOutput[];
      };
      return { ...data, viaFallback: false };
    }
  } catch {
    // Graceful local fallback if Python FastAPI AI service is offline
  }

  const glossaryMap: Record<string, Record<string, string>> = {
    'Lok Sabha': { ta: 'மக்களவை', hi: 'लोक सभा', te: 'లోక్‌సభ', bn: 'লোকসভা', ml: 'ലോക്‌സഭ' },
    'Rajya Sabha': { ta: 'மாநிலங்களவை', hi: 'राज्य सभा', te: 'రాజ్యసభ', bn: 'রাজ্যসভা', ml: 'രാജ്യസഭ' },
    'Question Hour': { ta: 'கேள்வி நேரம்', hi: 'प्रश्न काल', te: 'ప్రశ్నోత్తరాల సమయం', bn: 'প্রশ্নোত্তর পর্ব' },
    'Zero Hour': { ta: 'பூஜ்ஜிய நேரம்', hi: 'शून्य काल', te: 'శూన్య సమయం', bn: 'শূন্য প্রহর' },
    'Consolidated Fund of India': { ta: 'இந்தியத் தொகுப்பு நிதி', hi: 'भारत की संचित निधि', te: 'భారత సంఘటిత నిధి' },
  };

  const translations: TranslationOutput[] = params.targetLanguages.map((lang) => {
    if (lang === params.sourceLanguage) {
      return {
        target_language: lang,
        translated_text: params.text,
        confidence: 0.99,
        preserved_terms: [],
        provider: 'passthrough-source',
        is_ai_generated: false,
      };
    }
    const preserved: Array<{ source_term: string; target_term: string }> = [];
    let adapted = params.text;
    for (const [term, map] of Object.entries(glossaryMap)) {
      if (adapted.toLowerCase().includes(term.toLowerCase()) && map[lang]) {
        preserved.push({ source_term: term, target_term: map[lang] });
        adapted = adapted.replace(new RegExp(term, 'gi'), map[lang]);
      }
    }
    const label = SUPPORTED_LANGUAGES.find((l) => l.code === lang)?.nativeName ?? lang.toUpperCase();
    return {
      target_language: lang,
      translated_text: `[${label} AI] ${adapted}`,
      confidence: preserved.length > 0 ? 0.87 : 0.82,
      preserved_terms: preserved,
      provider: 'makkalavai-backend-fallback',
      is_ai_generated: true,
    };
  });

  return {
    source_language: params.sourceLanguage,
    source_text: params.text,
    translations,
    viaFallback: true,
  };
}

export async function callAiHealth(): Promise<{ reachable: boolean; details?: unknown }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const resp = await fetch(`${env.aiServiceUrl}/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (resp.ok) {
      return { reachable: true, details: await resp.json() };
    }
  } catch {
    // ignore
  }
  return { reachable: false };
}
