import type { SpeechLanguageOption } from '../types/voicebridge';

export const SPEECH_LANGUAGES: SpeechLanguageOption[] = [
  { code: 'en-US', translateCode: 'en', label: 'English (United States)', nativeLabel: 'English (US)', region: 'Global' },
  { code: 'en-IN', translateCode: 'en', label: 'English (India)', nativeLabel: 'English (India)', region: 'India' },
  { code: 'en-GB', translateCode: 'en', label: 'English (United Kingdom)', nativeLabel: 'English (UK)', region: 'Europe' },
  { code: 'hi-IN', translateCode: 'hi', label: 'Hindi (India)', nativeLabel: 'हिन्दी', region: 'India' },
  { code: 'kn-IN', translateCode: 'kn', label: 'Kannada (India)', nativeLabel: 'ಕನ್ನಡ', region: 'India' },
  { code: 'ta-IN', translateCode: 'ta', label: 'Tamil (India)', nativeLabel: 'தமிழ்', region: 'India' },
  { code: 'te-IN', translateCode: 'te', label: 'Telugu (India)', nativeLabel: 'తెలుగు', region: 'India' },
  { code: 'ml-IN', translateCode: 'ml', label: 'Malayalam (India)', nativeLabel: 'മലയാളം', region: 'India' },
  { code: 'mr-IN', translateCode: 'mr', label: 'Marathi (India)', nativeLabel: 'मराठी', region: 'India' },
  { code: 'bn-IN', translateCode: 'bn', label: 'Bengali (India)', nativeLabel: 'বাংলা', region: 'India' },
  { code: 'gu-IN', translateCode: 'gu', label: 'Gujarati (India)', nativeLabel: 'ગુજરાતી', region: 'India' },
  { code: 'pa-IN', translateCode: 'pa', label: 'Punjabi (India)', nativeLabel: 'ਪੰਜਾਬੀ', region: 'India' },
  { code: 'es-ES', translateCode: 'es', label: 'Spanish (Spain)', nativeLabel: 'Español', region: 'Europe' },
  { code: 'fr-FR', translateCode: 'fr', label: 'French (France)', nativeLabel: 'Français', region: 'Europe' },
  { code: 'de-DE', translateCode: 'de', label: 'German (Germany)', nativeLabel: 'Deutsch', region: 'Europe' },
  { code: 'it-IT', translateCode: 'it', label: 'Italian (Italy)', nativeLabel: 'Italiano', region: 'Europe' },
  { code: 'pt-BR', translateCode: 'pt', label: 'Portuguese (Brazil)', nativeLabel: 'Português', region: 'Americas' },
  { code: 'ar-SA', translateCode: 'ar', label: 'Arabic (Saudi Arabia)', nativeLabel: 'العربية', region: 'Middle East' },
  { code: 'ja-JP', translateCode: 'ja', label: 'Japanese (Japan)', nativeLabel: '日本語', region: 'Asia' },
  { code: 'ko-KR', translateCode: 'ko', label: 'Korean (South Korea)', nativeLabel: '한국어', region: 'Asia' },
  { code: 'zh-CN', translateCode: 'zh-CN', label: 'Chinese (Simplified)', nativeLabel: '简体中文', region: 'Asia' },
];

export const QUICK_PHRASES: string[] = [
  'Hello! I use VoiceBridge to communicate.',
  'Could you please speak a little slower?',
  'Thank you for your patience and understanding.',
  'Yes, I understand.',
  'Could you please repeat that?',
  'I need a moment to type my response.',
];

export function getLanguageLabel(code: string): string {
  const match = SPEECH_LANGUAGES.find((item) => item.code === code);
  return match ? match.label : code;
}

export function getTranslateCode(code: string): string {
  const match = SPEECH_LANGUAGES.find((item) => item.code === code);
  if (match) return match.translateCode;
  return code.split('-')[0]?.toLowerCase() || code;
}

export function isSameBaseLanguage(sourceCode: string, targetCode: string): boolean {
  return getTranslateCode(sourceCode) === getTranslateCode(targetCode);
}
