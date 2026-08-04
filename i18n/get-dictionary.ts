import { enUS } from "@/i18n/dictionaries/en-US";
import { zhCN } from "@/i18n/dictionaries/zh-CN";
import type { Locale } from "@/i18n/config";

export type TranslationKey = keyof typeof zhCN;
export type Dictionary = Record<TranslationKey, string>;
export type TranslationValues = Record<string, string | number>;

const dictionaries: Record<Locale, Dictionary> = {
  "zh-CN": zhCN,
  "en-US": enUS,
};

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? dictionaries["en-US"];
}

export function translate(
  dictionary: Dictionary,
  key: TranslationKey,
  values?: TranslationValues,
): string {
  const template = dictionary[key] ?? zhCN[key] ?? key;

  if (!values) {
    return template;
  }

  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => {
    const value = values[name];
    return value === undefined ? match : String(value);
  });
}
