import { isValidElement, type ReactNode } from 'react';

import { overrides } from './overrides';
import { translations } from './strings';

export type TranslationLanguage = 'ar' | 'en' | 'zh' | 'fr';

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function containsArabic(value: string) {
  return ARABIC.test(value);
}

function lookup(source: string, language: TranslationLanguage): string | undefined {
  if (language === 'ar') return undefined;
  return overrides[language]?.[source] ?? translations[language]?.[source];
}

const brandPatterns: Record<Exclude<TranslationLanguage, 'ar'>, RegExp> = {
  en: /\b(My Market|my market|Marketplace|marketplace|Market|market|logistic)\b/g,
  zh: /(搜奇|搜齐|我的市场|物流|市场)/g,
  fr: /\b(Marché|marché|Marketplace|marketplace|logistique)\b/g,
};

/** Keep the product name consistent when the translator localises it. */
function normalizeBrand(source: string, result: string, language: TranslationLanguage) {
  if (language === 'ar' || !source.includes('سفير')) return result;
  return result.replace(brandPatterns[language], 'Safeer');
}

/** Punctuation that may be appended to a label but is not part of the key. */
const EDGE_PUNCTUATION = /[،؛:.!?؟…]+$/u;

/** Separators used to compose labels out of independently translated parts. */
const SEGMENT_SPLIT = /(\s*[·•—–|]\s*|\s*\/\s*|\s*[:：]\s*)/;

/** Tokens that should never be translated (numbers, latin words, symbols). */
const KEEP_TOKEN = /^[\d\u0660-\u0669\u06F0-\u06F9%+\-–—.,:;!?/\\()[\]{}«»"'#…×]+$/;

function isShortLabel(core: string) {
  return core.split(/\s+/).length <= 6 && !/[.!?؟]\s/u.test(core);
}

function translateTokens(core: string, language: TranslationLanguage) {
  const tokens = core.split(/(\s+)/);
  let changed = false;
  const out = tokens.map((token) => {
    if (!token.trim() || KEEP_TOKEN.test(token) || !containsArabic(token)) return token;
    const direct = lookup(token, language);
    if (direct && direct !== token) {
      changed = true;
      return direct;
    }
    return token;
  });
  return changed ? out.join('') : undefined;
}

function translateSegments(core: string, language: TranslationLanguage) {
  const parts = core.split(SEGMENT_SPLIT);
  let changed = false;
  const out = parts.map((part) => {
    if (!part || !containsArabic(part) || SEGMENT_SPLIT.test(part)) return part;
    const trimmed = part.trim();
    const direct = lookup(trimmed, language);
    if (direct && direct !== trimmed) {
      changed = true;
      return part.replace(trimmed, direct);
    }
    const tokenised = translateTokens(trimmed, language);
    if (tokenised && tokenised !== trimmed) {
      changed = true;
      return part.replace(trimmed, tokenised);
    }
    return part;
  });
  return changed ? out.join('') : undefined;
}

/**
 * Arabic has no letter case, so short labels coming back from the machine
 * translation often start lowercase ("day", "piece"). Title-case them when
 * they are standalone labels rather than inline fragments.
 */
function normalizeCase(value: string, source: string, language: TranslationLanguage) {
  if (language === 'zh' || language === 'ar') return value;
  const trimmed = value.trim();
  if (!trimmed || value !== trimmed) return value;
  if (!isShortLabel(source.trim())) return value;
  if (source.trim().endsWith('…') || source.trim().endsWith('...')) return value;
  const first = trimmed.slice(0, 1);
  if (first !== first.toLowerCase()) return value;
  return trimmed.slice(0, 1).toUpperCase() + trimmed.slice(1);
}

/** Convert Arabic-Indic digits/separators to Latin ones for non-Arabic output. */
function normalizeDigits(value: string) {
  return value
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066C/g, ',')
    .replace(/\u066B/g, '.');
}

function resolve(core: string, language: TranslationLanguage): string | undefined {
  const direct = lookup(core, language);
  if (direct && direct !== core) return direct;

  // "الحالة: قيد التحضير" -> "Status: Preparing"
  const segmented = translateSegments(core, language);
  if (segmented) return segmented;

  // "تم تسجيل ٢ من ٣ مراحل" -> word-level fallback for short labels
  if (core.split(/\s+/).length <= 6) {
    const withoutPunctuation = core.replace(EDGE_PUNCTUATION, '').trim();
    if (withoutPunctuation && withoutPunctuation !== core) {
      const clean = lookup(withoutPunctuation, language);
      if (clean) return `${clean}${core.slice(withoutPunctuation.length)}`;
    }
    const tokenised = translateTokens(core, language);
    if (tokenised) return tokenised;
  }

  return undefined;
}

/**
 * Translate a single Arabic UI string using the generated dictionary.
 * Whitespace around the source string is preserved so inline labels keep
 * their spacing when they are rendered inside composed text nodes.
 */
export function translateString(value: string, language: TranslationLanguage): string {
  if (language === 'ar') return value;
  if (!containsArabic(value)) {
    return /[\u0660-\u0669\u06F0-\u06F9]/.test(value) ? normalizeDigits(value) : value;
  }

  const leading = value.match(/^\s*/)?.[0] ?? '';
  const trailing = value.match(/\s*$/)?.[0] ?? '';
  const core = value.trim().replace(/\s+/g, ' ');
  if (!core) return value;

  const translated = resolve(core, language);
  if (!translated || translated === core) return value;
  const branded = normalizeBrand(core, translated, language);
  return `${leading}${normalizeCase(normalizeDigits(branded), core, language)}${trailing}`;
}

/**
 * Translate the string children of a React node recursively. Nested elements
 * are left untouched because they render through their own <Text> wrapper.
 */
export function translateChildren(children: ReactNode, language: TranslationLanguage): ReactNode {
  if (typeof children === 'string') return translateString(children, language);
  if (typeof children === 'number') return children;
  if (Array.isArray(children)) return children.map((child) => translateChildren(child, language));
  if (isValidElement(children)) return children;
  return children;
}

export function translateProps<T extends { children?: ReactNode }>(props: T, language: TranslationLanguage): T {
  return props;
}

export { translations };
