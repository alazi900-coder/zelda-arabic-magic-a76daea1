import { useState, useEffect, useCallback, useRef } from "react";
import { hasArabicPresentationForms } from "@/lib/arabic-processing";
import { ExtractedEntry, EditorState, categorizeFile, categorizeBdatTable, categorizeDanganronpaFile, categorizeRisenEntry, hasTechnicalTags, isTranslationExcludedText } from "@/components/editor/types";
import { categorizeFranBowEntry } from "@/lib/franbow/franbow-categories";
import { categorizeTwomEntry } from "@/lib/twom/twom-categories";
import { categorizeMother3Entry } from "@/lib/mother3/categories";
import { categorizeMetroidPrimeEntry } from "@/lib/metroid-prime/mp-categories";
import { categorizePkmEntry, PKM_FILE_RE } from "@/lib/pokemon/pkm-categories";
import { categorizeDsEntry, DS_FILE_RE } from "@/lib/dragonsword/ds-categories";
import { checkTagSequenceMatch } from "@/lib/xc3-build-tag-guard";
import { hasRisenTags, diffRisenTags } from "@/lib/risen-tag-guard";
import { categorizeLumenTaleEntry } from "@/lib/lumentale/lumentale-categories";
import { categorizeGtaIvEntry } from "@/lib/gtaiv/gtaiv-categories";
import { categorizeSteinsGateEntry } from "@/lib/steinsgate/steinsgate-categories";
import { validateSteinsGateTags } from "@/lib/steinsgate/steinsgate-tags";
import { validateCrashlandsTags } from "@/lib/crashlands/crashlands-tags";
import { categorizeCrashlandsEntry } from "@/lib/crashlands/crashlands-categories";
import { categorizeInazumaEntry } from "@/lib/inazuma/inazuma-categories";
import { categorizeGoldenSunEntry } from "@/lib/goldensun/goldensun-categories";
import { validateNinthDawnTags } from "@/lib/ninthdawn/ninthdawn-tags";
import { inazumaSlotsAgree, validateInazumaTags } from "@/lib/inazuma/inazuma-tags";
import { categorizeNinthDawnEntry } from "@/lib/ninthdawn/ninthdawn-categories";
import { validateGtaSaTags } from "@/lib/gtasa/gtasa-tags";
import { categorizeGtaSaEntry } from "@/lib/gtasa/gtasa-categories";
import { categorizePlatEntry, isPlatEntry } from "@/lib/nds/plat-categories";
import { categorizeBlack2Entry } from "@/lib/pokemon-black2/black2-json";
import { categorizePhEntry, isPhEntry } from "@/lib/ph/ph-categories";
import { editorTagPattern } from "@/lib/editor-tag-pattern";
import { measureEntryBytes } from "@/lib/entry-bytes";

export interface QualityStats {
  tooLong: number;
  nearLimit: number;
  missingTags: number;
  placeholderMismatch: number;
  total: number;
  problemKeys: Set<string>;
  damagedTags: number;
  tagOrderMismatch: number;
  damagedTagKeys: Set<string>;
  missingTagKeys: Set<string>;
  tagOrderKeys: Set<string>;
}

export interface NeedsImproveCount {
  total: number;
  tooShort: number;
  tooLong: number;
  stuck: number;
  mixed: number;
}

interface UseEditorQualityProps {
  state: EditorState | null;
}

interface EntryCacheResult {
  translation: string;
  cat: string;
  isTranslated: boolean;
  qTooLong: boolean;
  qNearLimit: boolean;
  qMissingTags: boolean;
  qPlaceholderMismatch: boolean;
  damagedTags: boolean;
  tagOrderMismatch: boolean;
  niTooShort: boolean;
  niTooLong: boolean;
  niStuck: boolean;
  niMixed: boolean;
}

// Module-level constants to avoid re-creation per entry
const encoder = new TextEncoder();
const MIXED_LANG_WHITELIST = new Set([
  'HP','MP','AP','TP','EXP','ATK','DEF','NPC','HUD','FPS','XP','DLC','UI','OK','NG',
  'NOAH','MIO','LANZ','SENA','TAION','EUNIE','RIKU','MANANA',
  'AIONIOS','KEVES','AGNUS','COLONY',
  'ARTS','TALENT','CHAIN','ATTACK','OUROBOROS','INTERLINK','BLADE','BLADES',
  'ZL','ZR','PLUS','MINUS',
]);
const RE_TAG = /\[[^\]]*\]/g;
const RE_PLACEHOLDER = /\uFFFC/g;

/**
 * The tags to discount before asking whether a translation still has English
 * left in it.
 *
 * `RE_TAG` above only knows `[...]`, which is Xenoblade's shape. A game whose
 * tags are written any other way kept its tag text in the string, and the
 * letters inside it were then counted as untranslated English: Platinum's
 * `{STRVAR_1 1, 0, 0}` scored as the word "STRVAR", so every one of its 6,513
 * lines carried a mixed-language warning. `{FD:01}` (Gen 3), `<Exit>` (Risen)
 * and `~y~` (GTA IV) fail the same way.
 *
 * This is the pattern that draws a tag as a chip on the card, so what the
 * check discounts is exactly what the translator sees marked as untouchable.
 * Every rule in it requires a delimiter, so it cannot swallow ordinary prose
 * and hide a real mixed-language line.
 *
 * A fresh regex per call \u2014 the shared one carries `lastIndex` between calls.
 */
const tagsToDiscount = (file?: string) => editorTagPattern(file);
const RE_CONTROL_CHARS = /[\uFFF9-\uFFFC\uE000-\uF8FF]/g;
const RE_ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const RE_ENGLISH_WORDS = /[a-zA-Z]{2,}/g;
const RE_BDAT_LABEL = /^.+?\[\d+\]\./;
const CHUNK_SIZE = 5000;

export function computeEntryResult(entry: ExtractedEntry, translation: string, cat: string): EntryCacheResult {
  const trimmed = translation.trim();
  const hasContent = trimmed !== '';
  // Rows excluded from translation entirely (e.g. GTA IV script-event
  // labels) never need a human translation, so they count as done here too
  // — otherwise overall progress could never reach 100%. Quality checks
  // below still gate on hasContent: running them against a synthetic
  // "translated" empty string would falsely flag these as too-short.
  const isTranslated = hasContent || isTranslationExcludedText(entry.original, entry.msbtFile);
  let qTooLong = false, qNearLimit = false, qMissingTags = false, qPlaceholderMismatch = false;
  let damagedTags = false;
  let tagOrderMismatch = false;
  let niTooShort = false, niTooLong = false, niStuck = false, niMixed = false;

  if (hasContent) {
    if (entry.maxBytes > 0) {
      // Inazuma's patched engine stores one byte per Arabic letter, not UTF-8's two.
      const bytes = entry.msbtFile.startsWith("inazuma/") ? measureEntryBytes(entry.msbtFile, trimmed) : encoder.encode(trimmed).length;
      if (bytes > entry.maxBytes) qTooLong = true;
      else if (bytes / entry.maxBytes > 0.8) qNearLimit = true;
    }

    if (/\.tab$/i.test(entry.msbtFile)) {
      // Risen 1 uses <Tag>/$(name) formats, not XC3's [Tag] brackets — this is
      // the only detector that can surface tags already lost BEFORE the
      // write-guard/masking protection existed (e.g. a historical <Exit> that
      // got translated away to "خروج").
      if (hasRisenTags(entry.original) && diffRisenTags(entry.original, trimmed).missingTags.length > 0) {
        qMissingTags = true;
      }
    } else {
      RE_TAG.lastIndex = 0;
      const origTags: string[] = [];
      let m: RegExpExecArray | null;
      while ((m = RE_TAG.exec(entry.original)) !== null) origTags.push(m[0]);
      for (const tag of origTags) {
        if (!trimmed.includes(tag)) { qMissingTags = true; break; }
      }
    }

    RE_PLACEHOLDER.lastIndex = 0;
    const origPh = (entry.original.match(RE_PLACEHOLDER) || []).length;
    RE_PLACEHOLDER.lastIndex = 0;
    const transPh = (trimmed.match(RE_PLACEHOLDER) || []).length;
    if (origPh !== transPh) qPlaceholderMismatch = true;

    if (hasTechnicalTags(entry.original)) {
      RE_CONTROL_CHARS.lastIndex = 0;
      const origCC = (entry.original.match(RE_CONTROL_CHARS) || []).length;
      RE_CONTROL_CHARS.lastIndex = 0;
      const transCC = (trimmed.match(RE_CONTROL_CHARS) || []).length;
      if (transCC < origCC) damagedTags = true;
      // Check tag sequence order
      if (!damagedTags && !checkTagSequenceMatch(entry.original, trimmed)) {
        tagOrderMismatch = true;
      }
    }

    const origTrimmed = entry.original?.trim();
    if (origTrimmed && origTrimmed.length > 5 && trimmed.length < origTrimmed.length * 0.3) {
      niTooShort = true;
    }
    niTooLong = qTooLong;
    if (hasArabicPresentationForms(trimmed)) niStuck = true;

    // Mixed language check - only if has Arabic chars (fast pre-check)
    if (RE_ARABIC.test(trimmed)) {
      RE_PLACEHOLDER.lastIndex = 0;
      const stripped = trimmed.replace(tagsToDiscount(entry.msbtFile), '').replace(RE_PLACEHOLDER, '').trim();
      if (stripped) {
        RE_ENGLISH_WORDS.lastIndex = 0;
        const englishWords = stripped.match(RE_ENGLISH_WORDS);
        if (englishWords && englishWords.length > 0) {
          const hasReal = englishWords.some(w => !MIXED_LANG_WHITELIST.has(w.toUpperCase()));
          if (hasReal) niMixed = true;
        }
      }
    }
  }

  if (hasContent && entry.msbtFile.startsWith("steinsgate/")) {
    const check = validateSteinsGateTags(entry.original, translation);
    damagedTags = !check.valid;
    qMissingTags = check.expected.some(tag => !check.actual.includes(tag));
    tagOrderMismatch = !check.valid && check.expected.length === check.actual.length;
  }
  if (hasContent && entry.msbtFile.startsWith("crashlands/")) {
    const check = validateCrashlandsTags(entry.original, translation);
    damagedTags = !check.valid;
    qMissingTags = check.expected.some(tag => !check.actual.includes(tag));
    tagOrderMismatch = !check.valid && check.expected.length === check.actual.length;
  }
  if (hasContent && entry.msbtFile.startsWith("ninthdawn/")) {
    const check = validateNinthDawnTags(entry.original, translation);
    damagedTags = !check.valid;
    qMissingTags = check.expected.some(tag => !check.actual.includes(tag));
    tagOrderMismatch = !check.valid && check.expected.length === check.actual.length;
  }
  if (hasContent && entry.msbtFile.startsWith("gtasa/")) {
    const check = validateGtaSaTags(entry.original, translation);
    damagedTags = !check.valid;
    qMissingTags = check.expected.some(tag => !check.actual.includes(tag));
    tagOrderMismatch = !check.valid && check.expected.length === check.actual.length;
  }
  if (hasContent && entry.msbtFile.startsWith("inazuma/")) {
    const check = validateInazumaTags(entry.original, translation);
    // This cartridge writes its line break as the two characters `\` and `n`,
    // which puts it in the same token list as `%s`. A translation that merged
    // two lines therefore read as a missing *value* and raised both the
    // "رموز تالفة" and "رموز تقنية مختلفة" badges at once, for a line whose
    // only fault is that it needs splitting. That is reported by the deep scan
    // as "يحتاج تقسيم", the same as every other game, so it is not a tag fault
    // here either.
    const onlyLineBreaks = !check.valid && inazumaSlotsAgree(entry.original, translation);
    damagedTags = !check.valid && !onlyLineBreaks;
    qMissingTags = !onlyLineBreaks && check.expected.some(tag => !check.actual.includes(tag));
    tagOrderMismatch = !check.valid && !onlyLineBreaks && check.expected.length === check.actual.length;
  }
  return { translation, cat, isTranslated, qTooLong, qNearLimit, qMissingTags, qPlaceholderMismatch, damagedTags, tagOrderMismatch, niTooShort, niTooLong, niStuck, niMixed };
}

export function useEditorQuality({ state }: UseEditorQualityProps) {
  const [categoryProgress, setCategoryProgress] = useState<Record<string, { total: number; translated: number }>>({});
  const [qualityStats, setQualityStats] = useState<QualityStats>({ tooLong: 0, nearLimit: 0, missingTags: 0, placeholderMismatch: 0, total: 0, problemKeys: new Set<string>(), damagedTags: 0, tagOrderMismatch: 0, damagedTagKeys: new Set<string>(), missingTagKeys: new Set<string>(), tagOrderKeys: new Set<string>() });
  const [needsImproveCount, setNeedsImproveCount] = useState<NeedsImproveCount>({ total: 0, tooShort: 0, tooLong: 0, stuck: 0, mixed: 0 });
  const [translatedCount, setTranslatedCount] = useState(0);
  const combinedStatsTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cacheRef = useRef<Map<string, EntryCacheResult>>(new Map());
  const abortRef = useRef(false);

  const isTranslationTooShort = useCallback((entry: ExtractedEntry, translation: string): boolean => {
    if (!translation?.trim() || !entry.original?.trim()) return false;
    return translation.trim().length < entry.original.trim().length * 0.3 && entry.original.trim().length > 5;
  }, []);

  const isTranslationTooLong = useCallback((entry: ExtractedEntry, translation: string): boolean => {
    if (!translation?.trim() || entry.maxBytes <= 0) return false;
    if (entry.msbtFile.startsWith("inazuma/")) return measureEntryBytes(entry.msbtFile, translation) > entry.maxBytes;
    return encoder.encode(translation).length > entry.maxBytes;
  }, []);

  const hasStuckChars = useCallback((translation: string): boolean => {
    if (!translation?.trim()) return false;
    return hasArabicPresentationForms(translation);
  }, []);

  const isMixedLanguage = useCallback((translation: string): boolean => {
    if (!translation?.trim()) return false;
    const stripped = translation.replace(tagsToDiscount(), '').replace(RE_PLACEHOLDER, '').trim();
    if (!stripped) return false;
    const hasArabic = RE_ARABIC.test(stripped);
    RE_ENGLISH_WORDS.lastIndex = 0;
    const englishWords = stripped.match(RE_ENGLISH_WORDS) || [];
    const realEnglish = englishWords.filter(w => !MIXED_LANG_WHITELIST.has(w.toUpperCase()));
    return hasArabic && realEnglish.length > 0;
  }, []);

  const needsImprovement = useCallback((entry: ExtractedEntry, translation: string): boolean => {
    return isTranslationTooShort(entry, translation) || 
           isTranslationTooLong(entry, translation) || 
           hasStuckChars(translation) || 
           isMixedLanguage(translation);
  }, [isTranslationTooShort, isTranslationTooLong, hasStuckChars, isMixedLanguage]);

  // === Chunked async stats computation — non-blocking ===
  useEffect(() => {
    if (!state) return;
    if (combinedStatsTimerRef.current) clearTimeout(combinedStatsTimerRef.current);
    abortRef.current = true; // cancel any in-flight chunked processing

    combinedStatsTimerRef.current = setTimeout(() => {
      abortRef.current = false;
      const cache = cacheRef.current;
      const entries = state.entries;
      const translations = state.translations;
      const newCache = new Map<string, EntryCacheResult>();

      // Accumulators
      const progress: Record<string, { total: number; translated: number }> = {};
      let qTooLong = 0, qNearLimit = 0, qMissingTags = 0, qPlaceholderMismatch = 0;
      const problemKeys = new Set<string>();
      let niTooShort = 0, niTooLong = 0, niStuck = 0, niMixed = 0;
      const needsImproveKeys = new Set<string>();
      let translated = 0;
      let damagedTagsCount = 0;
      let tagOrderMismatchCount = 0;
      const damagedTagKeys = new Set<string>();
      const missingTagKeys = new Set<string>();
      const tagOrderKeys = new Set<string>();

      let idx = 0;

      const processChunk = () => {
        if (abortRef.current) return; // new computation superseded this one

        const end = Math.min(idx + CHUNK_SIZE, entries.length);
        for (; idx < end; idx++) {
          const entry = entries[idx];
          const key = `${entry.msbtFile}:${entry.index}`;
          const translation = translations[key] || '';
          const isBdat = RE_BDAT_LABEL.test(entry.label);
          const sourceFile = entry.msbtFile.startsWith('bdat-bin:') ? entry.msbtFile.split(':')[1] : entry.msbtFile.startsWith('bdat:') ? entry.msbtFile.slice(5) : undefined;
          const isRisen = !isBdat && /\.(tab|gar3)$/i.test(entry.msbtFile);
          const isMother3 = !isBdat && !isRisen && /^(bank_\d+|names_\w+|menu_\w+)$/.test(entry.msbtFile);
          const isMetroidPrime = !isBdat && !isRisen && !isMother3 && /^TEXT_/.test(entry.msbtFile);
          const isPkm = !isBdat && !isRisen && !isMother3 && !isMetroidPrime && PKM_FILE_RE.test(entry.msbtFile);
          const isDs = !isBdat && !isRisen && !isMother3 && !isMetroidPrime && !isPkm && DS_FILE_RE.test(entry.msbtFile);
          const isLumenTale = entry.msbtFile.startsWith('lumentale/');
          const isGtaIv = entry.msbtFile.startsWith('gtaiv/');
          const isSteinsGate = entry.msbtFile.startsWith('steinsgate/');
          const isCrashlands = entry.msbtFile.startsWith('crashlands/');
          const isNinthDawn = entry.msbtFile.startsWith('ninthdawn/');
          const isFranBow = entry.msbtFile.startsWith('franbow/');
          const isTwom = entry.msbtFile.startsWith('twom/');
          const isGtaSa = entry.msbtFile.startsWith('gtasa/');
          const isInazuma = entry.msbtFile.startsWith('inazuma/');
          const isGoldenSun = entry.msbtFile.startsWith('goldensun/');
          const isBlack2 = entry.msbtFile.startsWith('black2/');
          const isDr = !isBdat && !isRisen && !isMother3 && !isMetroidPrime && !isPkm && !isDs && !isLumenTale && !isGtaIv && !isSteinsGate && !isCrashlands && !isNinthDawn && !isFranBow && !isTwom && !isGtaSa && !isInazuma && !isGoldenSun && !isBlack2 && entry.msbtFile.includes(':') && !entry.msbtFile.startsWith('bdat');
          const cat = isBdat ? categorizeBdatTable(entry.label, sourceFile) : isRisen ? categorizeRisenEntry(entry) : isMother3 ? categorizeMother3Entry(entry) : isMetroidPrime ? categorizeMetroidPrimeEntry(entry) : isPkm ? categorizePkmEntry(entry) : isDs ? categorizeDsEntry(entry) : isLumenTale ? categorizeLumenTaleEntry(entry) : isGtaIv ? categorizeGtaIvEntry(entry) : isSteinsGate ? categorizeSteinsGateEntry(entry) : isCrashlands ? categorizeCrashlandsEntry(entry) : isNinthDawn ? categorizeNinthDawnEntry(entry) : isFranBow ? categorizeFranBowEntry(entry) : isTwom ? categorizeTwomEntry(entry) : isGtaSa ? categorizeGtaSaEntry(entry) : isPlatEntry(entry) ? categorizePlatEntry(entry) : isBlack2 ? categorizeBlack2Entry(entry) : isPhEntry(entry) ? categorizePhEntry(entry) : isInazuma ? categorizeInazumaEntry(entry) : isGoldenSun ? categorizeGoldenSunEntry(entry) : isDr ? categorizeDanganronpaFile(entry.msbtFile) : categorizeFile(entry.msbtFile);

          const cached = cache.get(key);
          let result: EntryCacheResult;
          if (cached && cached.translation === translation && cached.cat === cat) {
            result = cached;
          } else {
            result = computeEntryResult(entry, translation, cat);
          }
          newCache.set(key, result);

          if (!progress[cat]) progress[cat] = { total: 0, translated: 0 };
          progress[cat].total++;
          if (result.isTranslated) {
            progress[cat].translated++;
            translated++;
            if (result.qTooLong) { qTooLong++; problemKeys.add(key); }
            if (result.qNearLimit) { qNearLimit++; problemKeys.add(key); }
            if (result.qMissingTags) { qMissingTags++; problemKeys.add(key); missingTagKeys.add(key); }
            if (result.qPlaceholderMismatch) { qPlaceholderMismatch++; problemKeys.add(key); }
            if (result.damagedTags) { damagedTagsCount++; damagedTagKeys.add(key); problemKeys.add(key); }
            if (result.tagOrderMismatch) { tagOrderMismatchCount++; tagOrderKeys.add(key); problemKeys.add(key); }
            if (result.niTooShort) { niTooShort++; needsImproveKeys.add(key); }
            if (result.niTooLong) { niTooLong++; needsImproveKeys.add(key); }
            if (result.niStuck) { niStuck++; needsImproveKeys.add(key); }
            if (result.niMixed) { niMixed++; needsImproveKeys.add(key); }
          }
        }

        if (idx < entries.length) {
          // Yield to main thread, then continue
          setTimeout(processChunk, 0);
        } else {
          // Done — commit results
          cacheRef.current = newCache;
          setCategoryProgress(progress);
          setQualityStats({ tooLong: qTooLong, nearLimit: qNearLimit, missingTags: qMissingTags, placeholderMismatch: qPlaceholderMismatch, total: problemKeys.size, problemKeys, damagedTags: damagedTagsCount, tagOrderMismatch: tagOrderMismatchCount, damagedTagKeys, missingTagKeys, tagOrderKeys });
          setNeedsImproveCount({ total: needsImproveKeys.size, tooShort: niTooShort, tooLong: niTooLong, stuck: niStuck, mixed: niMixed });
          setTranslatedCount(translated);
        }
      };

      processChunk();
    }, 500);
    return () => {
      abortRef.current = true;
      if (combinedStatsTimerRef.current) clearTimeout(combinedStatsTimerRef.current);
    };
  }, [state?.entries, state?.translations]);

  return {
    categoryProgress,
    qualityStats,
    needsImproveCount,
    translatedCount,
    isTranslationTooShort,
    isTranslationTooLong,
    hasStuckChars,
    isMixedLanguage,
    needsImprovement,
  };
}
