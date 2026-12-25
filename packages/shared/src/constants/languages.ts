/**
 * PRD V1.2 M2-01 / M1-06：候选多语种池、RTL 标记与原声克隆支持度
 */
export interface LanguageConfig {
  code: string;
  nameZh: string;
  nativeName: string;
  isRtl: boolean;
  supportsVoiceClone: boolean;
  defaultEnabled: boolean;
}

/**
 * 轨道 A（阿里云百炼 qwen3.8-livetranslate-flash-realtime）支持语种，仅用于 ≤ 3 分钟短视频快速出片
 */
export const TRACK_A_SUPPORTED_LOCALES = ["en", "vi", "id", "th"] as const;

export const CANDIDATE_LANGUAGES: readonly LanguageConfig[] = [
  {
    code: "zh-CN",
    nameZh: "简体中文",
    nativeName: "简体中文",
    isRtl: false,
    supportsVoiceClone: true,
    defaultEnabled: true,
  },
  {
    code: "en",
    nameZh: "英语",
    nativeName: "English",
    isRtl: false,
    supportsVoiceClone: true,
    defaultEnabled: true,
  },
  {
    code: "vi",
    nameZh: "越南语",
    nativeName: "Tiếng Việt",
    isRtl: false,
    supportsVoiceClone: false,
    defaultEnabled: true,
  },
  {
    code: "pt",
    nameZh: "葡萄牙语",
    nativeName: "Português",
    isRtl: false,
    supportsVoiceClone: true,
    defaultEnabled: false,
  },
  {
    code: "es",
    nameZh: "西班牙语",
    nativeName: "Español",
    isRtl: false,
    supportsVoiceClone: true,
    defaultEnabled: false,
  },
  {
    code: "hi",
    nameZh: "印地语",
    nativeName: "हिन्दी",
    isRtl: false,
    supportsVoiceClone: false,
    defaultEnabled: false,
  },
  {
    code: "id",
    nameZh: "印度尼西亚语",
    nativeName: "Bahasa Indonesia",
    isRtl: false,
    supportsVoiceClone: false,
    defaultEnabled: false,
  },
  {
    code: "th",
    nameZh: "泰语",
    nativeName: "ไทย",
    isRtl: false,
    supportsVoiceClone: false,
    defaultEnabled: false,
  },
  {
    code: "ar",
    nameZh: "阿拉伯语",
    nativeName: "العربية",
    isRtl: true,
    supportsVoiceClone: false,
    defaultEnabled: false,
  },
  {
    code: "ru",
    nameZh: "俄语",
    nativeName: "Русский",
    isRtl: false,
    supportsVoiceClone: true,
    defaultEnabled: false,
  },
  {
    code: "bn",
    nameZh: "孟加拉语",
    nativeName: "বাংলা",
    isRtl: false,
    supportsVoiceClone: false,
    defaultEnabled: false,
  },
  {
    code: "fr",
    nameZh: "法语",
    nativeName: "Français",
    isRtl: false,
    supportsVoiceClone: true,
    defaultEnabled: false,
  },
  {
    code: "de",
    nameZh: "德语",
    nativeName: "Deutsch",
    isRtl: false,
    supportsVoiceClone: true,
    defaultEnabled: false,
  },
  {
    code: "ja",
    nameZh: "日语",
    nativeName: "日本語",
    isRtl: false,
    supportsVoiceClone: true,
    defaultEnabled: false,
  },
  {
    code: "tr",
    nameZh: "土耳其语",
    nativeName: "Türkçe",
    isRtl: false,
    supportsVoiceClone: false,
    defaultEnabled: false,
  },
] as const;
