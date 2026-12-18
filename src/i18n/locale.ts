/**
 * Locale-aware number/date/currency formatting. The active language is kept in
 * this tiny module so plain helpers such as `formatNumber` (called from dozens
 * of screens without hooks) follow the language selected in `LanguageContext`.
 */
export type FormatLanguage = 'ar' | 'en' | 'zh' | 'fr';

const LOCALES: Record<FormatLanguage, string> = {
  ar: 'ar-SA',
  en: 'en-US',
  zh: 'zh-CN',
  fr: 'fr-FR',
};

let activeLanguage: FormatLanguage = 'ar';

export function setFormatLanguage(language: FormatLanguage) {
  activeLanguage = language;
}

export function getFormatLanguage(): FormatLanguage {
  return activeLanguage;
}

export function getFormatLocale(): string {
  return LOCALES[activeLanguage];
}

const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();
const currencyFormats = new Map<string, Intl.NumberFormat>();

function numberFormatter(locale: string) {
  let formatter = numberFormats.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale);
    numberFormats.set(locale, formatter);
  }
  return formatter;
}

function dateFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}:${JSON.stringify(options)}`;
  let formatter = dateFormats.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    dateFormats.set(key, formatter);
  }
  return formatter;
}

function currencyFormatter(locale: string, currency: string) {
  const key = `${locale}:${currency}`;
  let formatter = currencyFormats.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency });
    currencyFormats.set(key, formatter);
  }
  return formatter;
}

export function formatNumber(value: number) {
  return numberFormatter(getFormatLocale()).format(value);
}

export function formatDate(
  value: Date,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
) {
  return dateFormatter(getFormatLocale(), options).format(value);
}

export function formatShortDate(value: Date) {
  return formatDate(value, { day: 'numeric', month: 'short' });
}

export function formatMoney(amount: number, currency: string) {
  return currencyFormatter(getFormatLocale(), currency).format(amount);
}
