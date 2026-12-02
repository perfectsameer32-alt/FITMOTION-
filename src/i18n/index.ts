import { en, type TranslationDictionary, type TranslationKey } from './en';
import { hi } from './hi';
import { kn } from './kn';

export type SupportedLanguage = 'en' | 'hi' | 'kn';

export const LANGUAGE_OPTIONS: ReadonlyArray<{
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
];

export const TRANSLATIONS: Record<SupportedLanguage, TranslationDictionary> = {
  en,
  hi,
  kn,
};

export function translate(lang: SupportedLanguage, key: TranslationKey): string {
  const dict = TRANSLATIONS[lang] ?? en;
  return dict[key] || en[key] || key;
}

export { en, hi, kn };
export type { TranslationKey, TranslationDictionary };
