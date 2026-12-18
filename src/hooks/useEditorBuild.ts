import { useState, useRef, useEffect } from "react";
import type { IntegrityCheckResult } from "@/components/editor/IntegrityCheckDialog";
import { idbGet } from "@/lib/idb-storage";
import { processArabicText, hasArabicChars as hasArabicCharsProcessing, hasArabicPresentationForms, removeArabicPresentationForms, reverseBidi } from "@/lib/arabic-processing";
import { stripBidiMarkers } from "@/lib/arabic-processing";
import { EditorState, hasTechnicalTags } from "@/components/editor/types";
import { BuildPreview } from "@/components/editor/BuildConfirmDialog";
import { repairTranslationTagsForBuild } from "@/lib/xc3-build-tag-guard";
import { diffFormatSpecifiers } from "@/lib/format-specifier-guard";
import { getEdgeFunctionUrl, getSupabaseFormDataHeaders } from "@/lib/supabase-edge";
import { buildRisenOutputFromState } from "@/lib/risen-extractor";
import { buildRisen3OutputFromState } from "@/lib/risen3-extractor";
import { BLACK2_DOCUMENT_KEY, exportBlack2Json, type Black2JsonDocument } from "@/lib/pokemon-black2/black2-json";
import { exportBlack2EnglishOnlyJson, isBlack2EnglishOnlyDocument, type Black2EnglishOnlyDocument } from "@/lib/pokemon-black2/black2-english-only";

// Yields to the browser event loop for one frame so React can flush state updates (progress messages).
const yieldToUI = () => new Promise<void>(r => setTimeout(r, 16));

export interface BuildStats {
  modifiedCount: number;
  expandedCount: number;
  fileSize: number;
  compressedSize?: number;
  avgBytePercent: number;
  maxBytePercent: number;
  longest: { key: string; bytes: number } | null;
  shortest: { key: string; bytes: number } | null;
  categories: Record<string, { total: number; modified: number }>;
}

export interface BdatFileStat {
  fileName: string;
  total: number;
  translated: number;
  hasError?: boolean;
}

export interface SafetyRepairEntry {
  key: string;
  label: string;
  action: 'repaired' | 'reverted';
  reason: string;
  missingControl: number;
  missingPua: number;
}

interface UseEditorBuildProps {
  state: EditorState | null;
  setState: React.Dispatch<React.SetStateAction<EditorState | null>>;
  setLastSaved: (msg: string) => void;
  arabicNumerals: boolean;
  mirrorPunctuation: boolean;
  forceSaveRef?: React.RefObject<() => Promise<void>>;
  /** Called after a successful build — used to auto-export translations as JSON. */
  onBuildSuccessRef?: React.RefObject<(() => void) | null>;
}

/** Xenoblade/BDAT and Danganronpa entries all build via the same
 * handleBuildXenoblade pipeline; Risen has its own dedicated `.p00`/`.pak`
 * format. Detected from the loaded entries themselves (same `.tab` heuristic
 * used everywhere else in the editor) rather than a passed-in flag, so this
 * never drifts out of sync with what's actually loaded. */
export function detectGameType(entries: EditorState["entries"]): "xenoblade" | "risen" | "risen3" | "black2" | "unknown" {
  if (entries.length === 0) return "unknown";
  const f = entries[0]?.msbtFile || "";
  if (f.startsWith("black2/")) return "black2";
  if (/\.gar3$/i.test(f)) return "risen3";
  if (/\.tab$/i.test(f)) return "risen";
  return "xenoblade";
}

export function useEditorBuild({ state, setState, setLastSaved, arabicNumerals, mirrorPunctuation, forceSaveRef, onBuildSuccessRef }: UseEditorBuildProps) {
  // Use a ref to always access the LATEST state in async handlers
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  const [building, setBuilding] = useState(false);
  const [buildProgress, setBuildProgress] = useState("");
  const [applyingArabic, setApplyingArabic] = useState(false);
  const [buildStats, setBuildStats] = useState<BuildStats | null>(null);
  const [buildPreview, setBuildPreview] = useState<BuildPreview | null>(null);
  const [showBuildConfirm, setShowBuildConfirm] = useState(false);
  const [bdatFileStats, setBdatFileStats] = useState<BdatFileStat[]>([]);
  const [integrityResult, setIntegrityResult] = useState<IntegrityCheckResult | null>(null);
  const [showIntegrityDialog, setShowIntegrityDialog] = useState(false);
  const [checkingIntegrity, setCheckingIntegrity] = useState(false);
  const [safetyRepairs, setSafetyRepairs] = useState<SafetyRepairEntry[]>([]);
  const [showSafetyReport, setShowSafetyReport] = useState(false);

  const handleApplyArabicProcessing = () => {
    const currentState = stateRef.current;
    if (!currentState) return;
    setApplyingArabic(true);
    const newTranslations = { ...currentState.translations };
    let processedCount = 0, skippedCount = 0;
    for (const [key, value] of Object.entries(newTranslations)) {
      if (!value?.trim()) continue;
      if (hasArabicPresentationForms(value)) { skippedCount++; continue; }
      if (!hasArabicCharsProcessing(value)) continue;
      newTranslations[key] = processArabicText(value, { arabicNumerals, mirrorPunct: mirrorPunctuation });
      processedCount++;
    }
    setState(prev => prev ? { ...prev, translations: newTranslations } : null);
    setApplyingArabic(false);
    setLastSaved(`✅ تم تطبيق المعالجة العربية على ${processedCount} نص` + (skippedCount > 0 ? ` (تم تخطي ${skippedCount} نص معالج مسبقاً)` : ''));
    setTimeout(() => setLastSaved(""), 5000);
  };

  const handleUndoArabicProcessing = () => {
    const currentState = stateRef.current;
    if (!currentState) return;
    setApplyingArabic(true);
    const newTranslations = { ...currentState.translations };
    let revertedCount = 0;
    for (const [key, value] of Object.entries(newTranslations)) {
      if (!value?.trim()) continue;
      if (!hasArabicPresentationForms(value)) continue;
      // Reverse BiDi (self-inverse) then map presentation forms back to standard
      const unReversed = reverseBidi(value);
      newTranslations[key] = removeArabicPresentationForms(unReversed);
      revertedCount++;
    }
    setState(prev => prev ? { ...prev, translations: newTranslations } : null);
    setApplyingArabic(false);
    setLastSaved(`↩️ تم التراجع عن المعالجة العربية لـ ${revertedCount} نص`);
    setTimeout(() => setLastSaved(""), 5000);
  };

  const handlePreBuild = async () => {
    const currentState = stateRef.current;
    if (!currentState) return;
    
    // Force-save before preview too
    if (forceSaveRef?.current) {
      await forceSaveRef.current();
    }

    // Black 2 is a JSON-only workspace. Its source document lives in IndexedDB,
    // not in the BDAT/MSBT binary stores used by the Xenoblade build pipeline.
    if (detectGameType(currentState.entries) === "black2") {
      const translated = currentState.entries.filter(entry => {
        const value = currentState.translations[`${entry.msbtFile}:${entry.index}`];
        return typeof value === "string" && !!value.trim() && value !== entry.original;
      });
      setBuildPreview({
        totalTranslations: translated.length,
        protectedCount: 0,
        normalCount: translated.length,
        categories: { "Pokémon Black 2": translated.length },
        sampleKeys: translated.slice(0, 10).map(entry => `${entry.msbtFile}:${entry.index}`),
        isJsonExport: true,
      });
      setShowBuildConfirm(true);
      return;
    }

    const nonEmptyTranslations: Record<string, string> = {};
    for (const [k, v] of Object.entries(currentState.translations)) {
      if (v.trim()) nonEmptyTranslations[k] = v;
    }

    const protectedCount = Array.from(currentState.protectedEntries || []).filter(k => nonEmptyTranslations[k]).length;
    const normalCount = Object.keys(nonEmptyTranslations).length - protectedCount;

    // Category breakdown
    const categories: Record<string, number> = {};
    for (const key of Object.keys(nonEmptyTranslations)) {
      const parts = key.split(':')[0].split('/');
      const cat = parts.length > 1 ? parts[0] : 'Other';
      categories[cat] = (categories[cat] || 0) + 1;
    }

    // Compute warnings
    let overflowCount = 0;
    let unprocessedArabicCount = 0;
    let missingClosingTagCount = 0;
    const arabicRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
    const formsRegex = /[\uFB50-\uFDFF\uFE70-\uFEFF]/;
    const closingTagRegex = /\[\s*\/\s*\w+\s*:[^\]]*\]/g;

    for (const entry of currentState.entries) {
      const key = `${entry.msbtFile}:${entry.index}`;
      const trans = nonEmptyTranslations[key];
      if (!trans) continue;

      // Check byte overflow
      if (entry.maxBytes > 0) {
        const byteLen = new TextEncoder().encode(trans).length;
        if (byteLen > entry.maxBytes) overflowCount++;
      }

      // Check unprocessed Arabic
      if (arabicRegex.test(trans) && !formsRegex.test(trans)) {
        unprocessedArabicCount++;
      }

      // Check missing closing tags
      if (hasTechnicalTags(entry.original)) {
        const origClosing = [...entry.original.matchAll(closingTagRegex)].map(m => m[0]);
        for (const tag of origClosing) {
          if (!trans.includes(tag)) {
            missingClosingTagCount++;
            break; // count per-entry, not per-tag
          }
        }
      }
    }

    // Check if real files are loaded
    const bdatBinaryFileNames = await idbGet<string[]>("editorBdatBinaryFileNames");
    const hasBdatFiles = !!(bdatBinaryFileNames && bdatBinaryFileNames.length > 0);
    const isDemo = currentState.isDemo === true;

    // Count affected BDAT files
    let affectedFileCount = 0;
    if (hasBdatFiles && bdatBinaryFileNames) {
      for (const fileName of bdatBinaryFileNames) {
        const prefix = `bdat-bin:${fileName}:`;
        if (Object.keys(nonEmptyTranslations).some(k => k.startsWith(prefix))) {
          affectedFileCount++;
        }
      }
    }

    const sampleKeys = Object.keys(nonEmptyTranslations).slice(0, 10);

    console.log('[BUILD-PREVIEW] Total translations:', Object.keys(nonEmptyTranslations).length);
    console.log('[BUILD-PREVIEW] Overflow:', overflowCount, 'Unprocessed Arabic:', unprocessedArabicCount);
    console.log('[BUILD-PREVIEW] BDAT files:', affectedFileCount, 'isDemo:', isDemo);

    setBuildPreview({
      totalTranslations: Object.keys(nonEmptyTranslations).length,
      protectedCount,
      normalCount,
      categories,
      sampleKeys,
      overflowCount,
      unprocessedArabicCount,
      missingClosingTagCount,
      hasBdatFiles,
      isDemo,
      affectedFileCount,
    });
    setShowBuildConfirm(true);
  };

  const handleBuildXenoblade = async () => {
    // Always use the LATEST state via ref to avoid stale closures
    const currentState = stateRef.current;
    if (!currentState) return;
    // Close the build confirm dialog so progress messages are visible
    setShowBuildConfirm(false);
    // Force-save to IDB before reading data — prevents race condition with autosave
    if (forceSaveRef?.current) {
      await forceSaveRef.current();
    }
    setBuilding(true); setBuildProgress("تجهيز الترجمات...");
    try {
      const msbtFiles = await idbGet<Record<string, ArrayBuffer>>("editorMsbtFiles");
      const msbtFileNames = await idbGet<string[]>("editorMsbtFileNames");
      const bdatFiles = await idbGet<Record<string, string>>("editorBdatFiles");
      const bdatFileNames = await idbGet<string[]>("editorBdatFileNames");
      const bdatBinaryFiles = await idbGet<Record<string, ArrayBuffer>>("editorBdatBinaryFiles");
      const bdatBinaryFileNames = await idbGet<string[]>("editorBdatBinaryFileNames");

      const hasMsbt = msbtFiles && msbtFileNames && msbtFileNames.length > 0;
      const hasBdat = bdatFiles && bdatFileNames && bdatFileNames.length > 0;
      const hasBdatBinary = bdatBinaryFiles && bdatBinaryFileNames && bdatBinaryFileNames.length > 0;

      if (!hasMsbt && !hasBdat && !hasBdatBinary) {
        setBuildProgress("❌ لا توجد ملفات. يرجى العودة لصفحة المعالجة وإعادة رفع الملفات.");
        setBuilding(false);
        return;
      }

      // Process binary BDAT files locally
      const localBdatResults: { name: string; data: Uint8Array }[] = [];
      let localModifiedCount = 0;
      const newBdatFileStats: BdatFileStat[] = [];
      const allOverflowErrors: { fileName: string; key: string; originalBytes: number; translationBytes: number; reason?: string; newOffset?: number }[] = [];

      if (hasBdatBinary) {
        setBuildProgress("معالجة ملفات BDAT الثنائية محلياً...");
        const [
          { parseBdatFile },
          { patchBdatFile },
          { unhashLabel },
          { processArabicText, hasArabicPresentationForms: hasPF },
        ] = await Promise.all([
          import("@/lib/bdat-parser"),
          import("@/lib/bdat-writer"),
          import("@/lib/bdat-hash-dictionary"),
          import("@/lib/arabic-processing"),
        ]).catch(() => {
          throw new Error("فشل تحميل مكتبات البناء، يرجى تحديث الصفحة والمحاولة مجدداً");
        });

        // Working copy — intentionally mutable; each processing step below transforms values in sequence.
        const nonEmptyTranslations: Record<string, string> = {};
        for (const [k, v] of Object.entries(currentState.translations)) { if (v.trim()) nonEmptyTranslations[k] = v; }

        // Explicitly-cleared rows: emit the English original (or empty when
        // no English baseline exists) so a previously-built Arabic that is
        // still baked into the source BDAT does NOT come back as a fallback.
        const clearedKeys = currentState.clearedKeys;
        let clearedRevertCount = 0;
        let clearedBlankedCount = 0;
        // Keys explicitly cleared by the user with NO English baseline (orig is Arabic —
        // e.g. previously-built file re-uploaded). We must keep "" through the build;
        // the safety gates below compare "" vs the Arabic orig and would otherwise
        // revert, silently re-introducing the cleared text into the output file.
        const intentionallyBlankedKeys = new Set<string>();
        if (clearedKeys && clearedKeys.size > 0) {
          const ARABIC_ANY = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
          const entryByKey = new Map<string, string>();
          for (const e of currentState.entries) entryByKey.set(`${e.msbtFile}:${e.index}`, e.original);
          for (const key of clearedKeys) {
            if (nonEmptyTranslations[key]) continue; // user re-translated after clearing
            const orig = entryByKey.get(key);
            if (orig && !ARABIC_ANY.test(orig)) {
              nonEmptyTranslations[key] = orig;
              clearedRevertCount++;
            } else {
              nonEmptyTranslations[key] = "";
              intentionallyBlankedKeys.add(key);
              clearedBlankedCount++;
            }
          }
          if (clearedRevertCount > 0 || clearedBlankedCount > 0) {
            console.log(`[BUILD] 🗑️ Cleared overrides: ${clearedRevertCount} reverted to English, ${clearedBlankedCount} blanked`);
          }
        }

        const totalKeys = Object.keys(currentState.translations).length;
        const nonEmptyCount = Object.keys(nonEmptyTranslations).length;

        // === DIAGNOSTIC: translation source provenance ===
        // Confirms to the user (and dev console) that the build is reading from
        // live React state (which is mirrored to IDB under `editorState`), NOT
        // from the legacy `buildTranslations` snapshot. We also peek at the
        // snapshot size for comparison so a stale/diverging snapshot is visible.
        try {
          const snapshot = await idbGet<Record<string, string>>("buildTranslations");
          const snapshotSize = snapshot ? Object.keys(snapshot).filter(k => snapshot[k]?.trim()).length : 0;
          console.log(
            `[BUILD-SOURCE] ✅ Using LIVE in-memory translations (React state → editorState IDB).\n` +
            `              In-memory non-empty: ${nonEmptyCount} / ${totalKeys} total keys.\n` +
            `              buildTranslations snapshot in IDB: ${snapshotSize} (NOT used — kept only as manual safety net).`
          );
          setBuildProgress(
            `📊 المصدر: الذاكرة الحيّة (${nonEmptyCount} ترجمة)` +
            (snapshotSize > 0 ? ` · snapshot قديم محفوظ: ${snapshotSize} (لم يُستخدم)` : '')
          );
        } catch {
          setBuildProgress(`📊 وجدت ${nonEmptyCount} ترجمة من أصل ${totalKeys} مفتاح...`);
        }
        await yieldToUI();
        console.log('[BUILD] ✅ State has', totalKeys, 'total keys,', nonEmptyCount, 'non-empty');

        
        if (nonEmptyCount === 0) {
          setBuildProgress(`❌ لا توجد ترجمات! تأكد من ترجمة النصوص أولاً. (${totalKeys} مفتاح بدون ترجمات)`);
          setBuilding(false);
          return;
        }

        // Auto Arabic processing before build
        let autoProcessedCountBin = 0;
        // Strip newlines from bubble dialogue files (tlk, fev, cq) — game engine hides text with \n in bubbles
        const BUBBLE_FILE_PATTERNS = /(?:^|[:/])(?:tlk_|fev_|cq_)/i;
        let strippedNewlineCount = 0;
        for (const [key, value] of Object.entries(nonEmptyTranslations)) {
          if (!value?.trim()) continue;
          // Strip BiDi isolate markers before game build
          if (value.includes('\u2068') || value.includes('\u2069')) {
            nonEmptyTranslations[key] = stripBidiMarkers(value);
          }
          // Strip \n from bubble dialogue files
          if (value.includes('\n') && BUBBLE_FILE_PATTERNS.test(key)) {
            nonEmptyTranslations[key] = value.replace(/\n/g, ' ');
            strippedNewlineCount++;
          }
          const current = nonEmptyTranslations[key];
          if (hasArabicPresentationForms(current)) continue;
          if (!hasArabicCharsProcessing(current)) continue;
          nonEmptyTranslations[key] = processArabicText(current, { arabicNumerals, mirrorPunct: mirrorPunctuation });
          autoProcessedCountBin++;
        }
        if (strippedNewlineCount > 0) {
          setBuildProgress(`🫧 إزالة فواصل أسطر من ${strippedNewlineCount} نص فقاعي (tlk/fev/cq)...`);
          await yieldToUI();
        }
        if (autoProcessedCountBin > 0) {
          setBuildProgress(`✅ تمت معالجة ${autoProcessedCountBin} نص عربي تلقائياً...`);
          await yieldToUI();
        }

      // Build lookups from key → original text and key → label (needed by all protections below)
      const entryOriginals = new Map<string, string>();
      const entryLabels = new Map<string, string>();
      for (const entry of currentState.entries) {
        const k = `${entry.msbtFile}:${entry.index}`;
        entryOriginals.set(k, entry.original);
        entryLabels.set(k, entry.label);
      }

      // Detect entries whose "original" is actually a previously-built Arabic output
      // (contains Arabic Presentation Forms — never produced by source English files).
      // For these, safety gates must NOT revert user edits to the Arabic original:
      // doing so silently re-bakes the old translation and discards the user's edit
      // or clear. We skip the revert-to-orig branches for these keys; the user's
      // intent wins. Only critical structural fixes (broken brackets) still apply.
      const PRES_FORMS_DETECT = /[\uFB50-\uFDFF\uFE70-\uFEFF]/;
      const previouslyBuiltKeys = new Set<string>();
      for (const [k, orig] of entryOriginals) {
        if (PRES_FORMS_DETECT.test(orig)) previouslyBuiltKeys.add(k);
      }
      if (previouslyBuiltKeys.size > 0) {
        console.log(`[BUILD] 🔓 ${previouslyBuiltKeys.size} entries detected as previously-built — trusting user edits over Arabic "original"`);
      }

      // === NEW PROTECTION 1: Fix broken/unclosed bracket tags ===
      // Detect tags like [XENO:wait wait=key  (missing ]) that cause engine freezes
      let brokenBracketFixCount = 0;
      let brokenBracketRevertCount = 0;
      for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
        const orig = entryOriginals.get(key);
        if (!orig) continue;
        const openCount = (trans.match(/\[(?:XENO|System|ML):/g) || []).length;
        const closedCount = (trans.match(/\[(?:XENO|System|ML):[^\]]*\]/g) || []).length;
        if (openCount > closedCount) {
          const fixed = trans.replace(/(\[(?:XENO|System|ML):(?:(?![[\]]).){0,200})(?=\[|$)/g, '$1]');
          const fixedOpen = (fixed.match(/\[(?:XENO|System|ML):/g) || []).length;
          const fixedClosed = (fixed.match(/\[(?:XENO|System|ML):[^\]]*\]/g) || []).length;
          if (fixedOpen === fixedClosed) {
            nonEmptyTranslations[key] = fixed;
            brokenBracketFixCount++;
          } else if (!previouslyBuiltKeys.has(key)) {
            // KEEP the translation — only warn about broken brackets.
            brokenBracketRevertCount++;
            console.warn(`[BUILD-SAFETY] Broken bracket in ${key} — translation kept (no revert)`);
          }
        }
      }
      if (brokenBracketFixCount > 0 || brokenBracketRevertCount > 0) {
        const parts: string[] = [];
        if (brokenBracketFixCount > 0) parts.push(`🔧 إصلاح ${brokenBracketFixCount} قوس مكسور`);
        if (brokenBracketRevertCount > 0) parts.push(`↩️ استعادة ${brokenBracketRevertCount} نص (أقواس غير قابلة للإصلاح)`);
        setBuildProgress(`🔒 ${parts.join(' | ')}...`);
        console.warn(`[BUILD-SAFETY] Broken brackets: fixed=${brokenBracketFixCount}, reverted=${brokenBracketRevertCount}`);
        await yieldToUI();
      }

      // === NEW PROTECTION 2: Fix MIXED_FORMS (partially processed Arabic) ===
      const RAW_ARABIC_RE = /[\u0621-\u064A]/;
      const PRES_FORMS_RE = /[\uFB50-\uFDFF\uFE70-\uFEFF]/;
      let mixedFormsFixCount = 0;
      for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
        if (previouslyBuiltKeys.has(key)) continue; // user edited a previously-built file — trust as-is
        if (!RAW_ARABIC_RE.test(trans) || !PRES_FORMS_RE.test(trans)) continue;
        const { reverseBidi: revBidi, removeArabicPresentationForms: removePF } = await import("@/lib/arabic-processing");
        const rawText = removePF(revBidi(trans));
        const reprocessed = processArabicText(rawText, { arabicNumerals, mirrorPunct: mirrorPunctuation });
        // Verify control/PUA chars survived the reprocessing before committing
        const origCC = (trans.match(/[\uFFF9-\uFFFC]/g) || []).length;
        const origPUA = (trans.match(/[\uE000-\uE0FF]/g) || []).length;
        const newCC  = (reprocessed.match(/[\uFFF9-\uFFFC]/g) || []).length;
        const newPUA = (reprocessed.match(/[\uE000-\uE0FF]/g) || []).length;
        if (origCC > 0 && newCC !== origCC || origPUA > 0 && newPUA !== origPUA) {
          console.warn(`[BUILD-SAFETY] Mixed forms re-process lost tags for ${key} — skipped`);
          continue;
        }
        nonEmptyTranslations[key] = reprocessed;
        mixedFormsFixCount++;
      }
      if (mixedFormsFixCount > 0) {
        setBuildProgress(`🔄 إعادة معالجة ${mixedFormsFixCount} نص عربي بمعالجة ناقصة...`);
        console.warn(`[BUILD-SAFETY] Re-processed ${mixedFormsFixCount} MIXED_FORMS entries`);
        await yieldToUI();
      }

      // === NEW PROTECTION 3: Remove stray Latin characters in Arabic text ===
      let strayLatinFixCount = 0;
      const STRAY_LATIN_RE = /(?<=[^\x00-\x7F])([a-zA-Z])(?=[^\x00-\x7F])/g;
      for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
        if (!hasArabicCharsProcessing(trans)) continue;
        const cleaned = trans.replace(STRAY_LATIN_RE, '');
        if (cleaned !== trans) {
          nonEmptyTranslations[key] = cleaned;
          strayLatinFixCount++;
        }
      }
      if (strayLatinFixCount > 0) {
        setBuildProgress(`🧹 إزالة أحرف لاتينية شاردة من ${strayLatinFixCount} نص...`);
        console.warn(`[BUILD-SAFETY] Removed stray Latin chars from ${strayLatinFixCount} entries`);
        await yieldToUI();
      }

      // === PROTECTION 4: NULL char warning (NEVER revert) ===
      // Translations containing NULL characters are kept; only a warning is
      // surfaced so the user can decide whether to fix them.
      let nullCharFixCount = 0;
      for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
        if (trans.includes('\x00')) {
          nullCharFixCount++;
          console.warn(`[BUILD-SAFETY] NULL char in ${key} — translation kept (no revert)`);
        }
      }
      if (nullCharFixCount > 0) {
        setBuildProgress(`⚠️ ${nullCharFixCount} نص يحتوي على رموز NULL — تم الاحتفاظ بالترجمة...`);
        await yieldToUI();
      }

      // === PROTECTION 5: Repair (NEVER revert) entries with missing $N variables ===
      // Try local repair first. If repair fails, keep the translation and warn.
      let dollarVarFixCount = 0;
      let dollarVarRepairCount = 0;
      for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
        if (previouslyBuiltKeys.has(key)) continue;
        const orig = entryOriginals.get(key);
        if (!orig) continue;
        const origVars = orig.match(/\$\d+/g);
        if (!origVars || origVars.length === 0) continue;
        if (origVars.some(v => !trans.includes(v))) {
          // Try to repair $N via tag guard (handles دولار1, 1.$, $.1, etc.)
          const repaired = repairTranslationTagsForBuild(orig, trans);
          if (repaired.changed && origVars.every(v => repaired.text.includes(v))) {
            nonEmptyTranslations[key] = repaired.text;
            dollarVarRepairCount++;
          } else {
            // Keep the user's translation — just count for the warning report.
            dollarVarFixCount++;
            console.warn(`[BUILD-SAFETY] Missing $N in ${key} — translation kept (no revert)`);
          }
        }
      }
      if (dollarVarRepairCount > 0) {
        setBuildProgress(`💲 إصلاح ${dollarVarRepairCount} نص بمتغيرات $N...`);
        await yieldToUI();
      }
      if (dollarVarFixCount > 0) {
        setBuildProgress(`⚠️ ${dollarVarFixCount} نص بمتغيرات $N غير قابلة للإصلاح — تم الاحتفاظ بالترجمة...`);
        await yieldToUI();
      }

      // === Post-BiDi bracket tag validation (NEVER revert) ===
      // After Arabic processing, bracket tags [Tag:Value] may get corrupted by BiDi reversal.
      // Translation is always kept — we only warn so the user can fix it manually.
      const BRACKET_TAG_RE_BUILD = /\\?\[\s*\/?\s*\w+\s*:[^\]]*?\\?\]|\d+\s*\\?\[[A-Z]{2,10}\\?\]|\\?\[[A-Z]{2,10}\\?\]\s*\d+|\\?\[\s*[A-Za-z][A-Za-z0-9]*(?:[ '/-]+[A-Za-z0-9]+)*\s*\\?\]|\[\s*\w+\s*=\s*[^\]]*\]|\{\s*\w+\s*:[^}]*\}/g;
      let bracketRevertCount = 0;
      for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
        if (previouslyBuiltKeys.has(key)) continue;
        const orig = entryOriginals.get(key);
        if (!orig) continue;
        const origBracketTags = orig.match(BRACKET_TAG_RE_BUILD) || [];
        if (origBracketTags.length === 0) continue;
        const missingTags = origBracketTags.filter(tag => !trans.includes(tag));
        if (missingTags.length > 0) {
          // Translation kept — warning only.
          bracketRevertCount++;
          console.warn(`[BUILD-SAFETY] Bracket tag changed in ${key}: missing ${missingTags.join(', ')} — translation kept (no revert)`);
        }
      }
      if (bracketRevertCount > 0) {
        setBuildProgress(`⚠️ ${bracketRevertCount} نص بأقواس تقنية تالفة بعد المعالجة العربية — تم الاحتفاظ بالترجمة...`);
        await yieldToUI();
      }

      // === PROTECTION 6: Tag repair (NO revert to English) ===
      // Apply best-effort tag repair. Never silently revert to English here —
      // even a slightly-wrong tag order is preferable to losing the translation entirely.
      let tagRepairCount = 0;
      const tagOrderRevertCount = 0;
      for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
        if (previouslyBuiltKeys.has(key)) continue;
        const orig = entryOriginals.get(key);
        if (!orig) continue;
        if (!hasTechnicalTags(orig)) continue;
        const repaired = repairTranslationTagsForBuild(orig, trans);
        if (repaired.changed) {
          nonEmptyTranslations[key] = repaired.text;
          tagRepairCount++;
        }
        if (!repaired.sequenceMatch) {
          console.warn(`[BUILD-SAFETY] Tag sequence mismatch in ${key} — kept translation (no revert)`);
        }
      }
      if (tagRepairCount > 0) {
        setBuildProgress(`🔀 إصلاح ترتيب الوسوم في ${tagRepairCount} نص...`);
        await yieldToUI();
      }


      // layout calculations. Translating them causes freezes/crashes.
      const PROTECTED_TABLE_PATTERNS = [
        /^MNU_style_standard_ms$/i,
        /^MNU_style_\w+_ms$/i,        // All MNU style measurement tables
        /^MNU_font_/i,                 // Font configuration tables
        /^sys_/i,                      // System tables (config, not dialogue)
      ];

      let protectedRevertCount = 0;
      for (const [key, _trans] of Object.entries(nonEmptyTranslations)) {
        if (previouslyBuiltKeys.has(key)) continue;
        const label = entryLabels.get(key) || '';
        // Extract table name from label like "TableName[row].column"
        const tableMatch = label.match(/^([^[]+)\[/);
        if (!tableMatch) continue;
        const tableName = tableMatch[1];
        if (PROTECTED_TABLE_PATTERNS.some(p => p.test(tableName))) {
          const orig = entryOriginals.get(key);
          if (orig) {
            nonEmptyTranslations[key] = orig;
            protectedRevertCount++;
          }
        }
      }
      if (protectedRevertCount > 0) {
        setBuildProgress(`🛡️ حماية: تم استعادة ${protectedRevertCount} نص تقني (جداول قياس/نظام) لمنع تجمد اللعبة`);
        console.warn(`[BUILD-SAFETY] Protected ${protectedRevertCount} technical table entries from translation`);
        await yieldToUI();
      }

      // === Safety gate: smart-repair translations with missing control/PUA characters ===
      const RE_CONTROL_BUILD = /[\uFFF9\uFFFA\uFFFB\uFFFC]/g;
      const RE_PUA_BUILD = /[\uE000-\uE0FF]/g;
      const RE_SPECIAL = /[\uFFF9-\uFFFC\uE000-\uE0FF]/g;
      let repairedCount = 0;
      let revertedCount = 0;
      const repairLog: SafetyRepairEntry[] = [];

      for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
        if (previouslyBuiltKeys.has(key)) continue;
        const orig = entryOriginals.get(key);
        if (!orig) continue;

        const origControlChars = orig.match(RE_CONTROL_BUILD) || [];
        const transControlChars = trans.match(RE_CONTROL_BUILD) || [];
        const origPuaChars = orig.match(RE_PUA_BUILD) || [];
        const transPuaChars = trans.match(RE_PUA_BUILD) || [];

        const controlMissing = origControlChars.length > 0 && transControlChars.length < origControlChars.length;
        const puaMissing = origPuaChars.length > 0 && transPuaChars.length < origPuaChars.length;
        const missingControlN = controlMissing ? origControlChars.length - transControlChars.length : 0;
        const missingPuaN = puaMissing ? origPuaChars.length - transPuaChars.length : 0;

        if (!controlMissing && !puaMissing) continue;
        const entryLabel = entryLabels.get(key) || key;

        // Smart repair: use original as structural template, inject translated content
        // Split original by special chars to get the "frame"
        const origParts = orig.split(RE_SPECIAL);
        const origSpecials: string[] = [];
        let m: RegExpExecArray | null;
        RE_SPECIAL.lastIndex = 0;
        while ((m = RE_SPECIAL.exec(orig)) !== null) origSpecials.push(m[0]);

        // Strip all special chars from translation to get pure translated text
        RE_SPECIAL.lastIndex = 0;
        const pureTransText = trans.replace(RE_SPECIAL, '').trim();

        if (!pureTransText) {
          // NEVER revert — keep the user's translation and just warn.
          revertedCount++;
          repairLog.push({ key, label: entryLabel, action: 'repaired', reason: '⚠️ تم الاحتفاظ بالترجمة — لا يوجد نص بعد إزالة الرموز', missingControl: missingControlN, missingPua: missingPuaN });
          continue;
        }

        // If original has simple structure (special chars only at start/end), 
        // wrap the translation with the same prefix/suffix
        if (origParts.length === origSpecials.length + 1) {
          // Reconstruct: origPart[0] may be empty (prefix specials), 
          // replace the middle text parts with translated text
          // Strategy: keep prefix specials + translated text + suffix specials
          let prefix = '';
          let suffix = '';
          
          // Collect leading specials (where original text parts are empty)
          let leadIdx = 0;
          while (leadIdx < origParts.length - 1 && origParts[leadIdx].trim() === '') {
            prefix += origParts[leadIdx] + origSpecials[leadIdx];
            leadIdx++;
          }
          
          // Collect trailing specials (where original text parts are empty)
          let trailIdx = origParts.length - 1;
          const trailParts: string[] = [];
          while (trailIdx > leadIdx && origParts[trailIdx].trim() === '') {
            trailParts.unshift(origSpecials[trailIdx - 1] + origParts[trailIdx]);
            trailIdx--;
          }
          suffix = trailParts.join('');

          // Middle specials that are between actual text
          const middleSpecials = origSpecials.slice(leadIdx, trailIdx);
          
          if (middleSpecials.length === 0) {
            // Simple case: just prefix + translated text + suffix
            nonEmptyTranslations[key] = prefix + pureTransText + suffix;
            repairedCount++;
            repairLog.push({ key, label: entryLabel, action: 'repaired', reason: 'حقن رموز في بداية/نهاية النص', missingControl: missingControlN, missingPua: missingPuaN });
          } else {
            // Has inline specials — try to distribute them proportionally in the translated text
            // Split translated text roughly into same number of segments
            const segments = middleSpecials.length + 1;
            const avgLen = Math.ceil(pureTransText.length / segments);
            let rebuilt = prefix;
            let pos = 0;
            for (let s = 0; s < segments; s++) {
              if (s === segments - 1) {
                rebuilt += pureTransText.slice(pos);
              } else {
                // Find a good break point near avgLen (prefer space)
                let breakAt = pos + avgLen;
                if (breakAt >= pureTransText.length) breakAt = pureTransText.length;
                else {
                  // Look for nearest space
                  const spaceAfter = pureTransText.indexOf(' ', breakAt);
                  const spaceBefore = pureTransText.lastIndexOf(' ', breakAt);
                  if (spaceAfter !== -1 && spaceAfter - breakAt < 10) breakAt = spaceAfter + 1;
                  else if (spaceBefore > pos) breakAt = spaceBefore + 1;
                }
                rebuilt += pureTransText.slice(pos, breakAt);
                rebuilt += middleSpecials[s];
                pos = breakAt;
              }
            }
            rebuilt += suffix;
            nonEmptyTranslations[key] = rebuilt;
            repairedCount++;
            repairLog.push({ key, label: entryLabel, action: 'repaired', reason: 'توزيع رموز داخلية في النص', missingControl: missingControlN, missingPua: missingPuaN });
          }
        } else {
          // NEVER revert — keep the user's translation and warn instead.
          revertedCount++;
          repairLog.push({ key, label: entryLabel, action: 'repaired', reason: '⚠️ تم الاحتفاظ بالترجمة — بنية رموز معقدة لم تُصلَح تلقائياً', missingControl: missingControlN, missingPua: missingPuaN });
        }
      }

      if (repairedCount > 0 || revertedCount > 0) {
        setSafetyRepairs(repairLog);
        const parts: string[] = [];
        if (repairedCount > 0) parts.push(`🔧 إصلاح ${repairedCount} ترجمة (حقن رموز مفقودة)`);
        if (revertedCount > 0) parts.push(`↩️ استعادة ${revertedCount} نص أصلي (بنية معقدة)`);
        setBuildProgress(`🛡️ حماية: ${parts.join(' | ')} — اضغط لعرض التقرير`);
        setShowSafetyReport(true);
        console.warn(`[BUILD-SAFETY] Repaired: ${repairedCount}, Reverted: ${revertedCount}`);
        await yieldToUI();
      } else {
        setSafetyRepairs([]);
      }

      // === Auto-truncation: cap translations at Nx original byte length ===
      const truncLimit = (await import('@/lib/bdat-settings')).loadBdatSettings().truncationLimit;
      let truncatedCount = 0;
      for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
        const orig = entryOriginals.get(key);
        if (!orig || orig.length < 10) continue;
        const origLen = new TextEncoder().encode(orig).length;
        const transLen = new TextEncoder().encode(trans).length;
        const maxAllowed = Math.max(origLen * truncLimit, 200);
        if (transLen > maxAllowed) {
          let truncated = trans;
          while (new TextEncoder().encode(truncated).length > maxAllowed && truncated.length > 1) {
            // Cut at word boundary (last space) instead of mid-character
            const cutPoint = Math.floor(truncated.length * 0.9);
            const spaceIdx = truncated.lastIndexOf(' ', cutPoint);
            truncated = truncated.slice(0, spaceIdx > cutPoint * 0.5 ? spaceIdx : cutPoint);
          }

          // Post-truncation safety: verify control chars & PUA survived
          const origControlCount = (orig.match(/[\uFFF9-\uFFFC]/g) || []).length;
          const origPuaCount = (orig.match(/[\uE000-\uE0FF]/g) || []).length;
          const truncControlCount = (truncated.match(/[\uFFF9-\uFFFC]/g) || []).length;
          const truncPuaCount = (truncated.match(/[\uE000-\uE0FF]/g) || []).length;

          if ((truncControlCount < origControlCount || truncPuaCount < origPuaCount) && !previouslyBuiltKeys.has(key)) {
            // Truncation lost vital chars — KEEP the (untruncated) translation and warn.
            console.warn(`[BUILD-TRUNC] Kept "${key}" — truncation would have lost control/PUA chars (no revert)`);
          } else {
            nonEmptyTranslations[key] = truncated;
          }
          truncatedCount++;
        }
      }
      if (truncatedCount > 0) {
        setBuildProgress(`✂️ تم تقليص ${truncatedCount} نص طويل جداً (أكثر من ${truncLimit}x الأصل)...`);
        await yieldToUI();
      }

        let finalTagRepairCount = 0;
        let finalTagRevertCount = 0;
        let finalFormatSpecIssueCount = 0;
        for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
          if (previouslyBuiltKeys.has(key)) continue;
          const orig = entryOriginals.get(key);
          if (!orig) continue;

          // Format specifiers (%s/%d/%i/%f) are the one tag type where ORDER
          // (not just presence) must survive Arabic processing — the engine
          // substitutes runtime values into them in stored-string order, so a
          // reversal-induced swap silently puts the wrong value in the wrong
          // slot. Warn-only (like the control/PUA check below): the Deep
          // Diagnostic panel already offers a one-click "restore original"
          // fix for this exact issue before build, so this is a last-resort
          // net, not a silent auto-revert that could itself false-positive.
          const specDiff = diffFormatSpecifiers(orig, trans);
          if (specDiff.missing.length > 0 || specDiff.extra.length > 0 || specDiff.reordered) {
            finalFormatSpecIssueCount++;
            repairLog.push({
              key, label: entryLabels.get(key) || key, action: 'repaired',
              reason: specDiff.reordered
                ? '⚠️ معاملات الصيغة (%s/%d) معكوسة الترتيب — راجعها قبل الاعتماد على هذا البناء'
                : '⚠️ معامل صيغة (%s/%d) مفقود أو زائد — راجعها قبل الاعتماد على هذا البناء',
              missingControl: 0, missingPua: 0,
            });
          }

          // After Arabic processing (reshaping + BiDi), only control chars (U+FFF9-FFFC)
          // and PUA chars (U+E000-E0FF) survive unchanged. Bracket tags like [Tag:Value]
          // and \[Word\] get distorted by BiDi reversal, so comparing full tag multisets
          // here causes false positives that revert valid translations to English.
          // FIX: Only check control/PUA char integrity at this stage.
          const origCC = (orig.match(RE_CONTROL_BUILD) || []).length;
          const transCC = (trans.match(RE_CONTROL_BUILD) || []).length;
          const origPUA = (orig.match(RE_PUA_BUILD) || []).length;
          const transPUA = (trans.match(RE_PUA_BUILD) || []).length;
          const ccBroken = origCC > 0 && transCC !== origCC;
          const puaBroken = origPUA > 0 && transPUA !== origPUA;
          if (!ccBroken && !puaBroken) continue; // tags are fine after Arabic processing

          // Try smart repair
          const tagRepair = repairTranslationTagsForBuild(orig, trans);
          if (tagRepair.changed) {
            nonEmptyTranslations[key] = tagRepair.text;
            finalTagRepairCount++;
            // Re-check after repair
            const fixedCC = (tagRepair.text.match(RE_CONTROL_BUILD) || []).length;
            const fixedPUA = (tagRepair.text.match(RE_PUA_BUILD) || []).length;
            if ((origCC > 0 && fixedCC !== origCC) || (origPUA > 0 && fixedPUA !== origPUA)) {
              // KEEP the repaired translation even if some chars are still missing.
              finalTagRevertCount++;
              repairLog.push({ key, label: entryLabels.get(key) || key, action: 'repaired',
                reason: '⚠️ تم الاحتفاظ بالترجمة — رموز تحكم/خاصة مفقودة بعد الإصلاح', missingControl: origCC - fixedCC, missingPua: origPUA - fixedPUA });
            }
          } else {
            // Repair couldn't make any changes — but don't blindly revert to English.
            // Keep the user's translation and just log the missing chars warning.
            console.warn(`[BUILD-SAFETY] Kept translation despite missing control/PUA chars ${key}: missingCC=${ccBroken ? origCC - transCC : 0} missingPUA=${puaBroken ? origPUA - transPUA : 0}`);
          }
        }

        if (finalTagRepairCount > 0 || finalTagRevertCount > 0 || finalFormatSpecIssueCount > 0) {
          // Update safety report with any new reverts/warnings
          if (finalTagRevertCount > 0 || finalFormatSpecIssueCount > 0) setSafetyRepairs([...repairLog]);
          const parts: string[] = [];
          if (finalTagRepairCount > 0) parts.push(`🏷️ إصلاح ${finalTagRepairCount} نص (وسوم + متغيرات $N)`);
          if (finalTagRevertCount > 0) parts.push(`↩️ استعادة ${finalTagRevertCount} نص أصلي (وسوم غير قابلة للإصلاح)`);
          if (finalFormatSpecIssueCount > 0) parts.push(`🧮 ${finalFormatSpecIssueCount} نص بمعاملات صيغة (%s/%d) مفقودة/معكوسة — راجعها`);
          setBuildProgress(`${parts.join(' | ')} قبل حقن ترجمات BDAT...`);
          if (finalTagRevertCount > 0 || finalFormatSpecIssueCount > 0) setShowSafetyReport(true);
          await yieldToUI();
        }

        // === Build Summary Log ===
        const totalRevertedAll = revertedCount + finalTagRevertCount + protectedRevertCount + bracketRevertCount + brokenBracketRevertCount + nullCharFixCount + dollarVarFixCount;
        const totalRepairedAll = repairedCount + finalTagRepairCount + brokenBracketFixCount + mixedFormsFixCount + strayLatinFixCount;
        const keptCount = nonEmptyCount - totalRevertedAll;
        console.log('%c[BUILD-LOG] ══════════════════════════════════════', 'color: #6366f1; font-weight: bold');
        console.log(`%c[BUILD-LOG] 📊 ملخص البناء`, 'color: #6366f1; font-weight: bold');
        console.log(`[BUILD-LOG]  ├─ إجمالي الترجمات: ${nonEmptyCount}`);
        console.log(`[BUILD-LOG]  ├─ ✅ تم الحفاظ عليها: ${keptCount}`);
        console.log(`[BUILD-LOG]  ├─ 🔧 تم إصلاحها: ${totalRepairedAll} (رموز: ${repairedCount}, وسوم: ${finalTagRepairCount}, أقواس: ${brokenBracketFixCount}, مختلط: ${mixedFormsFixCount}, لاتيني: ${strayLatinFixCount})`);
        console.log(`[BUILD-LOG]  ├─ ↩️ أُرجعت للأصل: ${totalRevertedAll} (رموز: ${revertedCount}, وسوم: ${finalTagRevertCount}, محمية: ${protectedRevertCount}, BiDi: ${bracketRevertCount}, أقواس: ${brokenBracketRevertCount}, NULL: ${nullCharFixCount}, $N: ${dollarVarFixCount})`);
        if (autoProcessedCountBin > 0) console.log(`[BUILD-LOG]  ├─ 🔤 معالجة عربية تلقائية: ${autoProcessedCountBin}`);
        if (truncatedCount > 0) console.log(`[BUILD-LOG]  ├─ ✂️ تم تقليصها: ${truncatedCount}`);
        if (strippedNewlineCount > 0) console.log(`[BUILD-LOG]  ├─ 🫧 إزالة أسطر فقاعية: ${strippedNewlineCount}`);
        console.log(`[BUILD-LOG]  └─ نسبة النجاح: ${nonEmptyCount > 0 ? Math.round((keptCount / nonEmptyCount) * 100) : 0}%`);
        console.log('%c[BUILD-LOG] ══════════════════════════════════════', 'color: #6366f1; font-weight: bold');
        setBuildProgress(`📊 ملخص: ${keptCount} محفوظة، ${totalRepairedAll} مُصلحة، ${totalRevertedAll} مُستعادة — جارٍ البناء...`);
        await yieldToUI();

        // CRITICAL: re-apply explicit clears AFTER all safety gates above.
        // Otherwise the gates (control-char / $N / bracket-tag / tag-sequence
        // checks) compare "" vs the Arabic original and revert, undoing the
        // user's intent to clear those rows.
        if (intentionallyBlankedKeys.size > 0) {
          for (const k of intentionallyBlankedKeys) {
            nonEmptyTranslations[k] = "";
          }
          console.log(`[BUILD] 🔒 Re-enforced blank on ${intentionallyBlankedKeys.size} explicitly-cleared keys`);
        }

        // Pre-scan: build per-file index of translations for O(1) lookup
      const perFileTranslations = new Map<string, Map<string, string>>();
      const perFileLegacy = new Map<string, Map<string, string>>();
      for (const [key, trans] of Object.entries(nonEmptyTranslations)) {
        if (key.startsWith('bdat-bin:')) {
          const secondColon = key.indexOf(':', 9);
          if (secondColon === -1) continue;
          const fName = key.slice(9, secondColon);
          const rest = key.slice(secondColon + 1);
          const lastColon = rest.lastIndexOf(':');
          if (lastColon === -1) continue;
          const mapKey = rest.slice(0, lastColon);
          if (mapKey.split(':').length < 3) continue;
          if (!perFileTranslations.has(fName)) perFileTranslations.set(fName, new Map());
          perFileTranslations.get(fName)!.set(mapKey, trans);
        } else if (key.startsWith('bdat:')) {
          const secondColon = key.indexOf(':', 5);
          if (secondColon === -1) continue;
          const fName = key.slice(5, secondColon);
          if (!perFileLegacy.has(fName)) perFileLegacy.set(fName, new Map());
          perFileLegacy.get(fName)!.set(key, trans);
        }
      }

      const filesWithTranslations = new Set([...perFileTranslations.keys(), ...perFileLegacy.keys()]);
      const filesToBuild = bdatBinaryFileNames!.filter(f => filesWithTranslations.has(f));
      const skippedCount = bdatBinaryFileNames!.length - filesToBuild.length;
      if (skippedCount > 0) {
        setBuildProgress(`⏭️ تخطي ${skippedCount} ملف بدون ترجمات، بناء ${filesToBuild.length} ملف فقط...`);
        await yieldToUI();
      }

      // Process files in batches to keep UI responsive
      const BUILD_BATCH = 5;
      for (let batchStart = 0; batchStart < filesToBuild.length; batchStart += BUILD_BATCH) {
        const batchEnd = Math.min(batchStart + BUILD_BATCH, filesToBuild.length);
        setBuildProgress(`⚙️ بناء ${batchStart + 1}-${batchEnd} من ${filesToBuild.length} ملف...`);

        for (let fi = batchStart; fi < batchEnd; fi++) {
          const fileName = filesToBuild[fi];
          const buf = bdatBinaryFiles![fileName];
          if (!buf) continue;
          try {
            const data = new Uint8Array(buf);
            const bdatFile = parseBdatFile(data, unhashLabel);

            const translationMap = new Map<string, string>();

            // Use pre-indexed translations — no scanning needed
            const fileTransMap = perFileTranslations.get(fileName);
            if (fileTransMap) {
              for (const [mapKey, trans] of fileTransMap) {
                const processed = hasPF(trans) ? trans : processArabicText(trans, { arabicNumerals, mirrorPunct: mirrorPunctuation });
                translationMap.set(mapKey, processed);
              }
            }

            // Legacy fallback
            if (translationMap.size === 0) {
              const legacyMap = perFileLegacy.get(fileName);
              if (legacyMap && legacyMap.size > 0) {
                const { extractBdatStrings } = await import("@/lib/bdat-parser");
                const extractedStrings = extractBdatStrings(bdatFile, fileName);
                for (let i = 0; i < extractedStrings.length; i++) {
                  const s = extractedStrings[i];
                  const stateKey = `bdat:${fileName}:${i}`;
                  const trans = legacyMap.get(stateKey);
                  if (!trans) continue;
                  const processed = hasPF(trans) ? trans : processArabicText(trans, { arabicNumerals, mirrorPunct: mirrorPunctuation });
                  translationMap.set(`${s.tableName}:${s.rowIndex}:${s.columnName}`, processed);
                  localModifiedCount++;
                }
              }
            }

            // Record per-file stats (use translationMap size instead of expensive re-parse)
            newBdatFileStats.push({
              fileName,
              total: translationMap.size, // approximate — avoids costly extractBdatStrings
              translated: translationMap.size,
            });

            if (translationMap.size > 0) {
              const { result: patched, overflowErrors, patchedCount, skippedCount: patchSkipped, tableStats } = patchBdatFile(bdatFile, translationMap);
              localBdatResults.push({ name: fileName, data: patched });
              for (const e of overflowErrors) {
                allOverflowErrors.push({ fileName, ...e });
              }
              const u16Tables = tableStats.filter(ts => ts.hasU16Columns && ts.stringsSkipped > 0);
              if (u16Tables.length > 0) {
                console.warn(`[BUILD-BDAT] ${fileName}: ${u16Tables.length} u16 overflow tables`);
              }
              localModifiedCount += patchedCount;
            } else {
              localBdatResults.push({ name: fileName, data });
            }
          } catch (e) {
            console.warn(`Failed to rebuild BDAT ${fileName}:`, e);
            newBdatFileStats.push({ fileName, total: 0, translated: 0, hasError: true });
            localBdatResults.push({ name: fileName, data: new Uint8Array(buf) });
          }
        }
        // Yield to UI between batches
        await yieldToUI();
      }

        // Update stats state so UI can display per-file breakdown
        setBdatFileStats(newBdatFileStats);
      }
      
      // Handle MSBT and JSON BDAT files via server
      if (hasMsbt || hasBdat) {
        const formData = new FormData();
        if (hasMsbt) {
          for (let i = 0; i < msbtFileNames!.length; i++) {
            const name = msbtFileNames![i];
            const buf = msbtFiles![name];
            if (buf) formData.append(`msbt_${i}`, new File([new Uint8Array(buf)], name));
          }
        }
        if (hasBdat) {
          for (let i = 0; i < bdatFileNames!.length; i++) {
            const name = bdatFileNames![i];
            const text = bdatFiles![name];
            if (text) formData.append(`bdat_${i}`, new File([text], name, { type: 'application/json' }));
          }
        }
        
        const nonEmptyTranslations: Record<string, string> = {};
        for (const [k, v] of Object.entries(currentState.translations)) { if (v.trim()) nonEmptyTranslations[k] = v; }

        // Auto Arabic processing before build
        let autoProcessedCountMsbt = 0;
        for (const [key, value] of Object.entries(nonEmptyTranslations)) {
          if (!value?.trim()) continue;
          if (hasArabicPresentationForms(value)) continue;
          if (!hasArabicCharsProcessing(value)) continue;
          nonEmptyTranslations[key] = processArabicText(value, { arabicNumerals, mirrorPunct: mirrorPunctuation });
          autoProcessedCountMsbt++;
        }
        if (autoProcessedCountMsbt > 0) {
          setBuildProgress(`✅ تمت معالجة ${autoProcessedCountMsbt} نص عربي تلقائياً...`);
          await yieldToUI();
        }

        // Hard safety gate before server build — uses pure `evaluateMsbtSafety`
        // helper from `src/lib/build-safety-gates.ts` so that the logic is
        // covered by unit tests and cannot silently regress.
        const { evaluateMsbtSafety } = await import("@/lib/build-safety-gates");
        let fixedTechnicalCount = 0;
        const msbtRepairLog: SafetyRepairEntry[] = [];
        for (const entry of currentState.entries) {
          const key = `${entry.msbtFile}:${entry.index}`;
          const trans = nonEmptyTranslations[key];
          if (!trans) continue;

          const result = evaluateMsbtSafety(entry.original, trans);
          const label = entry.msbtFile && entry.index !== undefined ? `${entry.msbtFile}#${entry.index}` : key;

          // NEVER delete translations. Even catastrophic conditions
          // (NULL, unbalanced brackets, Ruby mismatch) are reported as
          // warnings only — the user keeps full control over the text.
          if (result.action === "delete") {
            msbtRepairLog.push({
              key, label, action: "repaired",
              reason: `⚠️ تحذير خطر — تم الاحتفاظ بالترجمة: ${result.reason || "بنية غير آمنة"}`,
              missingControl: 0, missingPua: 0,
            });
            console.warn(`[BUILD-SAFETY] MSBT entry kept with critical warning ${key}: ${result.reason}`);
          } else if (result.action === "repair") {
            fixedTechnicalCount++;
            msbtRepairLog.push({
              key, label, action: "repaired",
              reason: result.warnings.length > 0
                ? `إصلاح وسوم تقنية (${result.warnings.join(" / ")})`
                : "إصلاح وسوم تقنية",
              missingControl: 0, missingPua: 0,
            });
          } else if (result.warnings.length > 0) {
            // Kept but with warnings — show in report so the user knows.
            msbtRepairLog.push({
              key, label, action: "repaired",
              reason: `تم الاحتفاظ بالترجمة مع تنبيهات: ${result.warnings.join(" / ")}`,
              missingControl: 0, missingPua: 0,
            });
          }

          nonEmptyTranslations[key] = result.text;
        }

        // Merge MSBT report with any earlier (BDAT-side) entries and surface it.
        if (msbtRepairLog.length > 0) {
          setSafetyRepairs(prev => [...prev, ...msbtRepairLog]);
          setShowSafetyReport(true);
        }

        if (fixedTechnicalCount > 0) {
          setBuildProgress(`🏷️ تم إصلاح ${fixedTechnicalCount} نص MSBT قبل البناء...`);
          await yieldToUI();
        }

        formData.append("translations", JSON.stringify(nonEmptyTranslations));
        formData.append("protectedEntries", JSON.stringify(Array.from(currentState.protectedEntries || [])));
        if (arabicNumerals) formData.append("arabicNumerals", "true");
        if (mirrorPunctuation) formData.append("mirrorPunctuation", "true");
        
        setBuildProgress("إرسال للمعالجة...");
        const response = await fetch(getEdgeFunctionUrl("arabize-xenoblade?mode=build"), {
          method: 'POST',
          headers: getSupabaseFormDataHeaders(),
          body: formData,
        });
        if (!response.ok) {
          const ct = response.headers.get('content-type') || '';
          if (ct.includes('json')) {
            try {
              const err = await response.json();
              throw new Error(err.error || `خطأ من الخادم: ${response.status}`);
            } catch (jsonErr) {
              if (jsonErr instanceof Error && jsonErr.message.startsWith('خطأ')) throw jsonErr;
              throw new Error(`خطأ من الخادم: ${response.status}`);
            }
          }
          throw new Error(`خطأ من الخادم: ${response.status}`);
        }
        setBuildProgress("تحميل الملف...");
        const blob = await response.blob();
        const modifiedCount = parseInt(response.headers.get('X-Modified-Count') || '0') + localModifiedCount;
        
        // Pack everything into a single ZIP (server ZIP + local BDAT results)
        if (localBdatResults.length > 0) {
          setBuildProgress(`دمج ${localBdatResults.length} ملف BDAT مع ملفات MSBT في ZIP واحد...`);
          const JSZip = (await import("jszip")).default;
          // Load the server ZIP so we can merge it
          const serverZip = await JSZip.loadAsync(blob);
          for (const result of localBdatResults) {
            const cleanName = result.name.replace(/\.(txt|bin)$/i, "");
            const finalName = cleanName.endsWith(".bdat") ? cleanName : cleanName + ".bdat";
            serverZip.file(finalName, result.data);
          }
          const mergedBlob = await serverZip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
          const mergedUrl = URL.createObjectURL(mergedBlob);
          const a = document.createElement("a");
          a.href = mergedUrl;
          a.download = "xenoblade_arabized.zip";
          a.click();
          URL.revokeObjectURL(mergedUrl);
          const overflowSummary = allOverflowErrors.length > 0
            ? ` ⚠️ ${allOverflowErrors.length} نص تجاوز الحجم وتم تخطيه`
            : '';
          setBuildProgress(`✅ تم بنجاح! تم تعديل ${modifiedCount} نص — جميع الملفات في ZIP واحد${overflowSummary}`);
        } else {
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = blobUrl;
          a.download = "xenoblade_arabized.zip";
          a.click();
          setBuildProgress(`✅ تم بنجاح! تم تعديل ${modifiedCount} نص — الملفات في ملف ZIP`);
        }
      } else if (localBdatResults.length > 0) {
        // Only binary BDAT files → pack ALL into a single ZIP
        setBuildProgress(`تجميع ${localBdatResults.length} ملف BDAT في ZIP...`);
        const JSZip = (await import("jszip")).default;
        const zip = new JSZip();
        for (const result of localBdatResults) {
          const cleanName = result.name.replace(/\.(txt|bin)$/i, "");
          const finalName = cleanName.endsWith(".bdat") ? cleanName : cleanName + ".bdat";
          zip.file(finalName, result.data);
        }
        const zipBlob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
        const zipUrl = URL.createObjectURL(zipBlob);
        const a = document.createElement("a");
        a.href = zipUrl;
        a.download = "xenoblade_arabized_bdat.zip";
        a.click();
        URL.revokeObjectURL(zipUrl);
        const overflowSummary = allOverflowErrors.length > 0
          ? ` ⚠️ ${allOverflowErrors.length} نص تجاوز الحجم الأصلي وتم تخطيه`
          : '';
        setBuildProgress(`✅ تم بنجاح! ${localBdatResults.length} ملف BDAT في ZIP — تم تطبيق ${localModifiedCount} نص${overflowSummary}`);
      }
      
      // Save translations snapshot for future re-extraction
      try {
        const { idbSet } = await import("@/lib/idb-storage");
        const nonEmpty: Record<string, string> = {};
        for (const [k, v] of Object.entries(currentState.translations || {})) {
          if (v && (v as string).trim()) nonEmpty[k] = v as string;
        }
        if (Object.keys(nonEmpty).length > 0) {
          await idbSet("buildTranslations", nonEmpty);
        }
      } catch (e) {
        console.warn("Could not save build translations snapshot:", e);
      }

      // Auto-export translations to a JSON file after a successful build so the
      // user always has a fresh, on-disk backup of exactly what was built.
      try {
        onBuildSuccessRef?.current?.();
      } catch (e) {
        console.warn("Post-build auto-export failed:", e);
      }

      setBuilding(false);
    } catch (err) {
      setBuildProgress(`❌ ${err instanceof Error ? err.message : 'خطأ غير معروف'}`);
      setBuilding(false);
    }
  };

  const handleCheckIntegrity = async () => {
    const currentState = stateRef.current;
    if (!currentState) return;
    setCheckingIntegrity(true);
    setShowIntegrityDialog(true);

    try {
      const { idbGet } = await import("@/lib/idb-storage");
      const bdatBinaryFiles = await idbGet<Record<string, ArrayBuffer>>("editorBdatBinaryFiles");
      const bdatBinaryFileNames = await idbGet<string[]>("editorBdatBinaryFileNames");

      // All translated (non-empty) keys
      const allTransKeys = Object.keys(currentState.translations).filter(k => currentState.translations[k]?.trim());
      // All entry keys (including untranslated) — used to count total extracted strings per file
      const allEntryKeys = currentState.entries
        ? currentState.entries.map(e => `${e.msbtFile}:${e.index}`)
        : Object.keys(currentState.translations);

      // Collect unique filenames from entry keys + translated keys
      const newFormatFiles = new Set<string>();
      const oldFormatFiles = new Set<string>();

      const collectFileNames = (keys: string[]) => {
        for (const key of keys) {
          if (key.startsWith('bdat-bin:')) {
            const parts = key.split(':');
            if (parts.length >= 2) newFormatFiles.add(parts[1]);
          } else if (key.startsWith('bdat:')) {
            const parts = key.split(':');
            if (parts.length >= 2) oldFormatFiles.add(parts[1]);
          }
        }
      };
      collectFileNames(allEntryKeys);
      collectFileNames(allTransKeys);

      const allFileNames = new Set([
        ...Array.from(newFormatFiles),
        ...Array.from(oldFormatFiles),
        ...(bdatBinaryFileNames || []),
      ]);

      const files: IntegrityCheckResult['files'] = [];
      let totalWillApply = 0;
      let totalOrphaned = 0;
      let hasLegacy = false;

      for (const fileName of Array.from(allFileNames)) {
        const fileExists = !!(bdatBinaryFiles && bdatBinaryFiles[fileName]);
        const isLegacyFormat = oldFormatFiles.has(fileName) && !newFormatFiles.has(fileName);
        if (isLegacyFormat) hasLegacy = true;

        const prefix = `bdat-bin:${fileName}:`;

        // Count translated (non-empty) for this file
        const matched = allTransKeys.filter(k => k.startsWith(prefix)).length;

        // Count total entries loaded for this file (translated + untranslated)
        const totalLoaded = allEntryKeys.filter(k => k.startsWith(prefix)).length;

        // Count orphaned old-format keys
        const oldPrefix = `bdat:${fileName}:`;
        const orphanedCount = (!fileExists && isLegacyFormat)
          ? allTransKeys.filter(k => k.startsWith(oldPrefix)).length
          : 0;

        // Total = from loaded entries; fallback to re-parsing IDB file
        let total = totalLoaded;
        if (total === 0 && fileExists && bdatBinaryFiles![fileName]) {
          try {
            const { parseBdatFile, extractBdatStrings } = await import("@/lib/bdat-parser");
            const { unhashLabel } = await import("@/lib/bdat-hash-dictionary");
            const data = new Uint8Array(bdatBinaryFiles![fileName]);
            const bdatFile = parseBdatFile(data, unhashLabel);
            total = extractBdatStrings(bdatFile, fileName).length;
          } catch { total = 0; }
        }

        files.push({ fileName, matched, total, orphaned: orphanedCount, isLegacyFormat, fileExists });

        if (fileExists && !isLegacyFormat) totalWillApply += matched;
        if (!fileExists || isLegacyFormat) totalOrphaned += isLegacyFormat
          ? allTransKeys.filter(k => k.startsWith(`bdat:${fileName}:`)).length
          : 0;
      }

      // Count MSBT/other translated entries too
      const msbtTranslated = allTransKeys.filter(k => !k.startsWith('bdat-bin:') && !k.startsWith('bdat:')).length;
      if (msbtTranslated > 0) totalWillApply += msbtTranslated;

      const isHealthy = files.length > 0
        && !hasLegacy
        && files.every(f => f.fileExists)
        && files.some(f => f.matched > 0);

      setIntegrityResult({
        files: files.sort((a, b) => b.matched - a.matched),
        willApply: totalWillApply,
        orphaned: totalOrphaned,
        hasLegacy,
        isHealthy,
      });
    } catch (e) {
      console.error('[INTEGRITY]', e);
      setIntegrityResult({ files: [], willApply: 0, orphaned: 0, hasLegacy: false, isHealthy: false });
    } finally {
      setCheckingIntegrity(false);
    }
  };

  const handleBuild = async () => {
    const currentState = stateRef.current;
    if (!currentState) return;
    setShowBuildConfirm(false);
    // Force-save before build
    if (forceSaveRef?.current) {
      await forceSaveRef.current();
    }

    const detected = detectGameType(currentState.entries);

    if (detected === "black2") {
      setBuilding(true);
      setBuildProgress("جاري تصدير JSON الخاص بـ Pokémon Black 2...");
      try {
        const original = await idbGet<Black2JsonDocument | Black2EnglishOnlyDocument>(BLACK2_DOCUMENT_KEY);
        if (!original) {
          throw new Error("ملف JSON الأصلي غير محفوظ. ارجع إلى قسم Black 2 وأعد استيراد ملف JSON.");
        }
        // Reuse the original complete document so every bank, id, metadata field,
        // and message control token survives unchanged. Only "arabic" is updated.
        const output = isBlack2EnglishOnlyDocument(original)
          ? exportBlack2EnglishOnlyJson(original, currentState.entries, currentState.translations)
          : exportBlack2Json(original, currentState.entries, currentState.translations);
        const blob = new Blob([JSON.stringify(output, null, 2)], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        try {
          const link = document.createElement("a");
          link.href = url;
          link.download = "Pokemon-Black-2-Arabic-Translated.json";
          link.click();
        } finally {
          URL.revokeObjectURL(url);
        }
        const translatedCount = currentState.entries.filter(entry => {
          const key = entry.msbtFile + ":" + entry.index;
          const value = currentState.translations[key];
          return typeof value === "string" && !!value.trim() && value !== entry.original;
        }).length;
        setBuildProgress(`✅ تم تصدير JSON الأصلي مع ${translatedCount} ترجمة في حقل arabic، دون تعديل بقية الحقول أو طلب ملفات BDAT.`);
      } catch (error) {
        setBuildProgress(`❌ ${error instanceof Error ? error.message : "فشل تصدير ملف Black 2"}`);
      } finally {
        setBuilding(false);
      }
      return;
    }

    if (detected === "xenoblade") {
      return handleBuildXenoblade();
    }

    if (detected === "risen") {
      setBuilding(true); setBuildProgress("جاري بناء ملف Risen...");
      try {
        const result = await buildRisenOutputFromState(currentState.translations, currentState.entries);
        const blob = new Blob([result.buffer], { type: "application/octet-stream" });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = result.filename;
        a.click();
        URL.revokeObjectURL(blobUrl);
        setBuildProgress(`✅ تم البناء! ${result.translatedCount} ترجمة${result.tagRepairCount > 0 ? ` | ⚠️ ${result.tagRepairCount} وسم Risen أُلحق تلقائياً — راجعها` : ""}`);
      } catch (err) {
        setBuildProgress(`❌ ${err instanceof Error ? err.message : 'خطأ غير معروف'}`);
      } finally {
        setBuilding(false);
      }
      return;
    }

    if (detected === "risen3") {
      setBuilding(true); setBuildProgress("جاري بناء ملف Risen 3...");
      try {
        const result = await buildRisen3OutputFromState(currentState.translations, currentState.entries);
        const blob = new Blob([result.buffer], { type: "application/octet-stream" });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = result.filename;
        a.click();
        URL.revokeObjectURL(blobUrl);
        setBuildProgress(`✅ تم البناء! ${result.translatedCount} ترجمة${result.tagRepairCount > 0 ? ` | ⚠️ ${result.tagRepairCount} وسم Risen أُلحق تلقائياً — راجعها` : ""}`);
      } catch (err) {
        setBuildProgress(`❌ ${err instanceof Error ? err.message : 'خطأ غير معروف'}`);
      } finally {
        setBuilding(false);
      }
      return;
    }

    // Unknown/undetectable game type — fail loudly instead of silently
    // guessing a build format for entries this editor doesn't recognize.
    setBuildProgress("❌ تعذّر تحديد نوع اللعبة لهذا الملف — لا يمكن تحديد مسار البناء الصحيح.");
  };

  const dismissBuildProgress = () => { setBuildProgress(""); };

  return {
    building,
    buildProgress,
    dismissBuildProgress,
    applyingArabic,
    buildStats,
    setBuildStats,
    buildPreview,
    showBuildConfirm,
    setShowBuildConfirm,
    bdatFileStats,
    safetyRepairs,
    showSafetyReport,
    setShowSafetyReport,
    integrityResult,
    showIntegrityDialog,
    setShowIntegrityDialog,
    checkingIntegrity,
    handleApplyArabicProcessing,
    handleUndoArabicProcessing,
    handlePreBuild,
    handleBuild,
    handleCheckIntegrity,
  };
}
