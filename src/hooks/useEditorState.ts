import { resolveAiGameProfile } from "@/lib/ai-game-profiles";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { toast } from "@/hooks/use-toast";
import { idbSet, idbGet, checkAndMigrateSchema } from "@/lib/idb-storage";
import { APP_VERSION } from "@/lib/version";
import { hasArabicPresentationForms, reshapeArabic, processArabicText } from "@/lib/arabic-processing";
import {
  defaultEditorWorkspace,
  editorWorkspaceStorageKey,
  readEditorWorkspace,
  type EditorWorkspaceSnapshot,
} from "@/lib/editor-workspace";
import {
  createEditorWorkspaceBackup,
  downloadEditorWorkspaceBackup,
  parseEditorWorkspaceBackup,
  restoreEditorState,
} from "@/lib/editor-workspace-backup";

import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";


import { useEditorGlossary } from "@/hooks/useEditorGlossary";
import { useEditorFileIO } from "@/hooks/useEditorFileIO";
import { useEditorQuality } from "@/hooks/useEditorQuality";
import { useEditorBuild } from "@/hooks/useEditorBuild";
import { useEditorTranslation } from "@/hooks/useEditorTranslation";
import { useEditorSettings } from "@/hooks/useEditorSettings";
import { useEditorScanResults } from "@/hooks/useEditorScanResults";
import { useEditorReview } from "@/hooks/useEditorReview";
import { useEditorCleanup } from "@/hooks/useEditorCleanup";
import { hasActiveEditorScope } from "@/lib/editor-scope";
import { deepDiagPredicates, matchesDeepDiagFilter } from "@/lib/deep-diagnostic-predicates";
import { useAutoPilot } from "@/hooks/useAutoPilot";
import { repairInazumaTags } from "@/lib/inazuma/inazuma-tags";
import { ExtractedEntry, EditorState, AUTOSAVE_DELAY, PAGE_SIZE, categorizeFile, categorizeBdatTable, categorizeDanganronpaFile, categorizeRisenEntry, hasArabicChars, unReverseBidi, isTechnicalText, isTranslationExcludedText, hasTechnicalTags, restoreTagsLocally, FilterStatus, FilterTechnical } from "@/components/editor/types";
import {
  scanTranslationsForRestore,
  buildRestoreUpdates,
  buildSmartReorderUpdates,
  type RestoreReport,
} from "@/lib/tag-restore";
import { normalizeBreakStyleToSource } from "@/lib/balance-lines";
import { hasRisenTags, restoreRisenTags } from "@/lib/risen-tag-guard";
import { mergeGuardedTranslations } from "@/lib/risen-write-guard";
import { NO_OWNER_LABEL, getItemIdPrefix, getInfoIdPrefix, type RisenSectionFilterValue } from "@/lib/risen/categories";
import { categorizeMother3Entry } from "@/lib/mother3/categories";
import { categorizeLumenTaleEntry } from "@/lib/lumentale/lumentale-categories";
import { categorizeMetroidPrimeEntry } from "@/lib/metroid-prime/mp-categories";
import { categorizePlatEntry } from "@/lib/nds/plat-categories";
import { categorizeBlack2Entry, validateBlack2Translation } from "@/lib/pokemon-black2/black2-json";
import { categorizePhEntry } from "@/lib/ph/ph-categories";
import { categorizeSteinsGateEntry } from "@/lib/steinsgate/steinsgate-categories";
import { analyzeSteinsGateUnsupportedCharacters, STEINSGATE_WORKSPACE_KEY, type SteinsGateUnsupportedCharacter } from "@/lib/steinsgate/steinsgate-format";
import { isSteinsGateCharSupported } from "@/lib/steinsgate/steinsgate-format";
import { normalizeSteinsGateText, type SteinsGateReplacement } from "@/lib/steinsgate/steinsgate-normalize";
import { isSteinsGateTranslatable, repairSteinsGateTags, validateSteinsGateTags } from "@/lib/steinsgate/steinsgate-tags";
import { isChineseSource, repairCrashlandsTags, validateCrashlandsTags } from "@/lib/crashlands/crashlands-tags";
import { categorizeCrashlandsEntry } from "@/lib/crashlands/crashlands-categories";
import { categorizeInazumaEntry } from "@/lib/inazuma/inazuma-categories";
import { categorizeGoldenSunEntry } from "@/lib/goldensun/goldensun-categories";
import { analyzeGoldenSunUnsupportedCharacters, type GoldenSunUnsupportedCharacter } from "@/lib/goldensun/goldensun-rom";
import { scanGoldenSun2BuildTranslations } from "@/lib/goldensun/goldensun2-build-scan";
import { analyzeInazumaUnsupportedCharacters, type InazumaUnsupportedCharacter } from "@/lib/inazuma/inazuma-arabic-font";
import { fromInazumaBreakTokens } from "@/lib/inazuma/inazuma-break-tokens";
import { repairNinthDawnTags, validateNinthDawnTags } from "@/lib/ninthdawn/ninthdawn-tags";
import { categorizeNinthDawnEntry } from "@/lib/ninthdawn/ninthdawn-categories";
import { repairGtaSaTags, validateGtaSaTags } from "@/lib/gtasa/gtasa-tags";
import { categorizeGtaSaEntry } from "@/lib/gtasa/gtasa-categories";
import { repairFranBowTags, validateFranBowTags } from "@/lib/franbow/franbow-tags";
import { categorizeFranBowEntry } from "@/lib/franbow/franbow-categories";
import { repairTwomTags, validateTwomTags } from "@/lib/twom/twom-tags";
import { categorizeTwomEntry } from "@/lib/twom/twom-categories";
import { analyzePlatUnsupportedCharacters, ensurePlatTables, type PlatUnsupportedCharacter } from "@/lib/nds/plat-charmap";
import { fromBreakTokens } from "@/lib/nds/plat-break-tokens";
import { categorizePkmEntry, PKM_FILE_RE } from "@/lib/pokemon/pkm-categories";
import { categorizeDsEntry, DS_FILE_RE } from "@/lib/dragonsword/ds-categories";
import { measureEntryBytes } from "@/lib/entry-bytes";
import { extractMother3Entries, MOTHER3_BUFFER_KEY, MOTHER3_SOURCE_GAME } from "@/lib/mother3/m3-editor-bridge";
import { getLongestLineLength } from "@/lib/risen-line-split";
import { KHBBS_FILE_RE } from "@/lib/khbbs-editor-bridge";
import { analyzeKHBBSCTDText, type KHBBSUnsupportedCharacter } from "@/lib/khbbs-ctd";
import { validateLumenTaleTranslation } from "@/lib/lumentale/lumentale-token-guard";
import { categorizeGtaIvEntry } from "@/lib/gtaiv/gtaiv-categories";
import { analyzeGtaIvUnsupportedCharacters, repairGtaIvDollarAmountSequence, validateGtaIvDollarAmountSequence, validateGtaIvRuntimeTokenSequence, type GtaIvUnsupportedCharacter } from "@/lib/gtaiv/gxt-format";

/** Below the 40-char dialogue-box limit, to also catch texts that would wrap in the narrower item/book boxes. */
const LONG_TEXT_LINE_THRESHOLD = 35;
export function useEditorState() {
  // === Extracted hooks ===
  const settings = useEditorSettings();
  const {
    arabicNumerals, mirrorPunctuation, userGeminiKey, userDeepSeekKey, userTokenRouterKey, userGmiCloudKey, userCodeCraftKey, userCerebrasKey, aiModel, translationProvider,
    myMemoryEmail, myMemoryCharsUsed, addMyMemoryChars, aiRequestsToday, aiRequestsMonth,
    addAiRequest, rebalanceNewlines, npcMaxLines, npcMode, npcSplitCharLimit, setNpcSplitCharLimit,
    newlineSplitCharLimit, setNewlineSplitCharLimit, autoSmartReview, setAutoSmartReview,
    aiThrottleEnabled, setAiThrottleEnabled,
    customPromptInstructions, setCustomPromptInstructions,
    categoryPromptTemplates, setCategoryPromptTemplate,
    aiRoutingMode, setAiRoutingMode,
    aiBatchSize, setAiBatchSize,
    translationCacheEnabled, setTranslationCacheEnabled,
    enhancedMemory, saveToEnhancedMemory,
    legacyCommaSplitEnabled,
  } = settings;

  // Which Risen game these entries belong to (set manually on /risen/process)
  // — read once so AI prompts use the right game's lore instead of always
  // assuming Risen 1. Only meaningful when entries are actually Risen; unused
  // for Xenoblade/BDAT sessions.
  const [risenVariant, setRisenVariant] = useState<'risen1' | 'risen2'>('risen1');
  // Read once: the technical-tag guard has game-specific contracts.
  const [editorSourceGame, setEditorSourceGame] = useState('');
  useEffect(() => {
    idbGet<string>('editor-source-game').then(g => {
      setEditorSourceGame(g || '');
      if (g === 'risen2') setRisenVariant('risen2');
    });
  }, []);

  const scanResults = useEditorScanResults();
  const {
    reviewing, setReviewing, reviewResults, setReviewResults,
    suggestingShort, setSuggestingShort, shortSuggestions, setShortSuggestions,
    improvingTranslations, setImprovingTranslations, improveResults, setImproveResults,
    fixingMixed, setFixingMixed,
    checkingConsistency, setCheckingConsistency, consistencyResults, setConsistencyResults,
    scanningSentences, setScanningSentences,
    newlineCleanResults, setNewlineCleanResults, diacriticsCleanResults, setDiacriticsCleanResults,
    
    mirrorCharsResults, setMirrorCharsResults, tagBracketFixResults, setTagBracketFixResults,
    arabicTextFixResults, setArabicTextFixResults, newlineSplitResults, setNewlineSplitResults,
    npcSplitResults, setNpcSplitResults, lineSyncResults, setLineSyncResults,
    unifiedSplitResults, setUnifiedSplitResults,
    smartReviewFindings, setSmartReviewFindings, smartReviewing, setSmartReviewing,
    glossaryComplianceResults, setGlossaryComplianceResults, checkingGlossaryCompliance, setCheckingGlossaryCompliance,
    enhanceResults, setEnhanceResults, enhancingTranslations, setEnhancingTranslations,
    advancedAnalysisTab, setAdvancedAnalysisTab,
    literalResults, setLiteralResults, styleResults, setStyleResults,
    consistencyCheckResult, setConsistencyCheckResult,
    alternativeResults, setAlternativeResults, fullAnalysisResults, setFullAnalysisResults,
    advancedAnalyzing, setAdvancedAnalyzing, advancedAnalysisCancelRef,
    autoCorrectResults, setAutoCorrectResults, autoCorrectApplied, setAutoCorrectApplied,
    autoCorrectProgress, setAutoCorrectProgress, autoCorrectAbortRef,
    weakTranslations, setWeakTranslations, detectingWeak, setDetectingWeak,
    detectWeakProgress, setDetectWeakProgress, detectWeakAbortRef,
    reviewedKeysRef, addReviewedKeys, clearReviewedKeys,
  } = scanResults;

  // === Core state ===
  const [state, setState] = useState<EditorState | null>(null);
  useEffect(() => {
    const first = state?.entries[0]?.msbtFile;
    if (!first) return;
    settings.setActiveAiGameProfile(resolveAiGameProfile(first, risenVariant));
  }, [state?.entries, risenVariant, settings.setActiveAiGameProfile]);

  const [search, setSearch] = useState("");
  const [filterFile, setFilterFile] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string[]>([]);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [filterTechnical, setFilterTechnical] = useState<FilterTechnical>("all");
  const [filterTable, setFilterTable] = useState<string>("all");
  const [filterColumn, setFilterColumn] = useState<string>("all");
  // Risen 1 sub-filters (Level 2): Owner within the dialogue category, ID-prefix within items,
  // and a generic ID-prefix "section" browser usable within any single active category.
  // No-op for other games.
  const [filterRisenOwner, setFilterRisenOwner] = useState<string | null>(null);
  const [filterRisenItemPrefix, setFilterRisenItemPrefix] = useState<string | null>(null);
  const [filterRisenSection, setFilterRisenSection] = useState<RisenSectionFilterValue | null>(null);
  const [translateProgress, setTranslateProgress] = useState("");
  const [lastSaved, setLastSaved] = useState<string>("");
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudStatus, setCloudStatus] = useState("");
  const [quickReviewMode, setQuickReviewMode] = useState(false);
  const [quickReviewIndex, setQuickReviewIndex] = useState(0);
  const [showQualityStats, setShowQualityStats] = useState(false);
  const [previousTranslations, setPreviousTranslations] = useState<Record<string, string>>({});
  const [currentPage, setCurrentPage] = useState(0);
  const [showRetranslateConfirm, setShowRetranslateConfirm] = useState(false);
  const [pinnedKeys, setPinnedKeys] = useState<Set<string> | null>(null);
  const [isSearchPinned, setIsSearchPinned] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [workspaceReady, setWorkspaceReady] = useState(false);



  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const workspaceSaveTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const forceSaveRef = useRef<() => Promise<void>>(async () => {});
  const { user } = useAuth();
  const [pendingRecovery, setPendingRecovery] = useState<{ translationCount: number; entryCount: number; lastDate?: string } | null>(null);
  const [hasStoredOriginals, setHasStoredOriginals] = useState(false);
  const [originalsDetectedAsPreviousBuild, setOriginalsDetectedAsPreviousBuild] = useState(false);

  const applyWorkspace = useCallback((workspace: EditorWorkspaceSnapshot) => {
    setSearch(workspace.search);
    setFilterFile(workspace.filterFile);
    setFilterCategory(workspace.filterCategory);
    setFilterStatus(workspace.filterStatus);
    setFilterTechnical(workspace.filterTechnical);
    setFilterTable(workspace.filterTable);
    setFilterColumn(workspace.filterColumn);
    setFiltersOpen(workspace.filtersOpen);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const restoreWorkspace = async () => {
      try {
        const sourceGame = await idbGet<string>("editor-source-game");
        const storedWorkspace = await idbGet<unknown>(editorWorkspaceStorageKey(sourceGame));
        if (!cancelled) applyWorkspace(readEditorWorkspace(storedWorkspace));
      } catch (err) {
        console.error("[workspace] restore failed:", err);
      } finally {
        if (!cancelled) setWorkspaceReady(true);
      }
    };
    void restoreWorkspace();
    return () => { cancelled = true; };
  }, [applyWorkspace]);

  const glossary = useEditorGlossary({
    state, setState, setLastSaved, setCloudSyncing, setCloudStatus, userId: user?.id,
  });
  const { activeGlossary, parseGlossaryMap } = glossary;

  const quality = useEditorQuality({ state });
  const { isTranslationTooShort, isTranslationTooLong, hasStuckChars, isMixedLanguage, needsImprovement, qualityStats, needsImproveCount, categoryProgress, translatedCount } = quality;

  /**
   * Drops a category id from `filterCategory` once it's clear no loaded entry
   * can ever match it -- typically a stale id restored from a saved workspace
   * after that category was renamed (e.g. Inazuma's "iz-menu" becoming
   * "iz-match"). Left in place, such an id makes `filterCategory.length > 0`
   * forever without matching anything, so the editor opens to "0 نص" and
   * never recovers until a fresh, valid card is clicked.
   *
   * `categoryProgress` is exactly the set of category ids the currently
   * loaded entries actually produce (built by the same chunked pass that
   * feeds the category cards), so a dead id is simply one missing from it.
   * Waiting for it to be non-empty avoids pruning against a progress object
   * still mid-computation from a game switch.
   */
  useEffect(() => {
    const validIds = Object.keys(categoryProgress);
    if (validIds.length === 0) return;
    setFilterCategory(prev => {
      const pruned = prev.filter(id => validIds.includes(id));
      return pruned.length === prev.length ? prev : pruned;
    });
  }, [categoryProgress]);

  // Ref wired below to fileIO.handleExportTranslations so the build can auto-export after success
  const onBuildSuccessRef = useRef<(() => void) | null>(null);
  const build = useEditorBuild({ state, setState, setLastSaved, arabicNumerals, mirrorPunctuation, forceSaveRef, onBuildSuccessRef });
  const { building, buildProgress, dismissBuildProgress, applyingArabic, buildStats, setBuildStats, buildPreview, showBuildConfirm, setShowBuildConfirm, bdatFileStats, safetyRepairs, showSafetyReport, setShowSafetyReport, integrityResult, showIntegrityDialog, setShowIntegrityDialog, checkingIntegrity, handleApplyArabicProcessing, handleUndoArabicProcessing, handlePreBuild, handleBuild, handleCheckIntegrity } = build;


  // === Protection handlers ===
  const toggleProtection = (key: string) => {
    if (!state) return;
    const newProtected = new Set(state.protectedEntries || []);
    if (newProtected.has(key)) newProtected.delete(key);
    else newProtected.add(key);
    setState(prev => prev ? { ...prev, protectedEntries: newProtected } : null);
  };

  const toggleTechnicalBypass = (key: string) => {
    if (!state) return;
    const newBypass = new Set(state.technicalBypass || []);
    if (newBypass.has(key)) newBypass.delete(key);
    else newBypass.add(key);
    setState(prev => prev ? { ...prev, technicalBypass: newBypass } : null);
  };

  const handleProtectAllArabic = () => {
    if (!state) return;
    const arabicRegex = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF\u0750-\u077F\u08A0-\u08FF]/;
    const newProtected = new Set(state.protectedEntries || []);
    let count = 0;
    for (const entry of state.entries) {
      const key = `${entry.msbtFile}:${entry.index}`;
      if (arabicRegex.test(entry.original) && !newProtected.has(key)) {
        newProtected.add(key);
        count++;
      }
    }
    setState(prev => prev ? { ...prev, protectedEntries: newProtected } : null);
    setLastSaved(`✅ تم حماية ${count} نص معرّب من العكس`);
    setTimeout(() => setLastSaved(""), 3000);
  };

  const handleFixReversed = (entry: ExtractedEntry) => {
    if (!state) return;
    const key = `${entry.msbtFile}:${entry.index}`;
    const corrected = unReverseBidi(entry.original);
    const newProtected = new Set(state.protectedEntries || []);
    newProtected.add(key);
    setState(prev => prev ? {
      ...prev,
      ...mergeGuardedTranslations(prev, { [key]: corrected }),
      protectedEntries: newProtected,
    } : null);
  };

  const handleFixAllReversed = () => {
    if (!state) return;
    const updates: Record<string, string> = {};
    const newProtected = new Set(state.protectedEntries || []);
    let count = 0, skippedProtected = 0, skippedTranslated = 0, skippedSame = 0;

    for (const entry of state.entries) {
      const key = `${entry.msbtFile}:${entry.index}`;
      if (hasArabicChars(entry.original)) {
        if (newProtected.has(key)) { skippedProtected++; continue; }
        const existing = state.translations[key]?.trim();
        const isAutoDetected = !existing || existing === entry.original || existing === entry.original.trim();
        if (isAutoDetected) {
          const corrected = unReverseBidi(entry.original);
          if (corrected !== entry.original) {
            updates[key] = corrected;
            newProtected.add(key);
            count++;
          } else { skippedSame++; }
        } else { skippedTranslated++; }
      }
    }

    setState(prev => prev ? { ...prev, ...mergeGuardedTranslations(prev, updates), protectedEntries: newProtected } : null);
    const parts: string[] = [];
    if (count > 0) parts.push("تم تصحيح: " + count + " نص");
    if (skippedProtected > 0) parts.push("محمية: " + skippedProtected);
    if (skippedTranslated > 0) parts.push("مترجمة: " + skippedTranslated);
    if (skippedSame > 0) parts.push("بلا تغيير: " + skippedSame);
    setLastSaved((count > 0 ? "✅ " : "⚠️ ") + parts.join(" | "));
    setTimeout(() => setLastSaved(""), 5000);
  };

  // === Load / Save ===
  // NOTE: `clearedKeys` is an explicit set of rows the user wiped via
  // "مسح الترجمات". Without this guard, the page-refresh path would
  // re-detect baked-in Arabic from `entry.original` and silently restore the
  // very rows the user just cleared.
  const detectPreTranslated = useCallback((editorState: EditorState, clearedKeys?: Set<string>): Record<string, string> => {
    const arabicRegex = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF\u0750-\u077F\u08A0-\u08FF]/;
    const autoTranslations: Record<string, string> = {};
    for (const entry of editorState.entries) {
      const key = `${entry.msbtFile}:${entry.index}`;
      if (clearedKeys?.has(key)) continue;
      if (!editorState.translations[key]?.trim() && arabicRegex.test(entry.original)) {
        autoTranslations[key] = entry.original;
      }
    }
    return autoTranslations;
  }, []);

  const loadSavedState = useCallback(async () => {
    const stored = await idbGet<EditorState>("editorState");
    if (!stored) return null;
    const validKeys = new Set(stored.entries.map(e => `${e.msbtFile}:${e.index}`));
    // Parse clearedKeys FIRST so detectPreTranslated can honor them.
    const storedClearedEarly = (stored as unknown as { clearedKeys?: unknown }).clearedKeys;
    const clearedFromStorage = new Set<string>(
      Array.isArray(storedClearedEarly)
        ? (storedClearedEarly as string[]).filter(k => validKeys.has(k))
        : []
    );
    const autoTranslations = detectPreTranslated({
      entries: stored.entries,
      translations: stored.translations || {},
      protectedEntries: new Set(),
    }, clearedFromStorage);

    // Build legacy key mapping for old sequential keys
    const entriesByFile: Record<string, ExtractedEntry[]> = {};
    for (const entry of stored.entries) {
      const parts = entry.msbtFile.split(':');
      const filename = parts.length >= 2 ? parts[1] : entry.msbtFile;
      if (!entriesByFile[filename]) entriesByFile[filename] = [];
      entriesByFile[filename].push(entry);
    }

    const filteredStored: Record<string, string> = {};
    let legacyConverted = 0;
    for (const [k, v] of Object.entries(stored.translations || {})) {
      if (validKeys.has(k)) {
        filteredStored[k] = v;
      } else {
        // Try legacy key conversion: "bdat-bin:filename.bdat:NUMBER"
        const parts = k.split(':');
        if (parts.length === 3 && !isNaN(parseInt(parts[2], 10))) {
          const filename = parts[1];
          const idx = parseInt(parts[2], 10);
          const fileEntries = entriesByFile[filename];
          if (fileEntries && idx < fileEntries.length) {
            const entry = fileEntries[idx];
            const newKey = `${entry.msbtFile}:${entry.index}`;
            if (!filteredStored[newKey]) {
              filteredStored[newKey] = v;
              legacyConverted++;
            }
          }
        }
      }
    }

    const mergedTranslations = { ...autoTranslations, ...filteredStored };
    const protectedSet = new Set<string>(
      Array.isArray(stored.protectedEntries) ? (stored.protectedEntries as string[]) : []
    );
    // technicalBypass is declared as Set<string> on EditorState but serialized as string[]
    const storedBypass = (stored as unknown as { technicalBypass?: unknown }).technicalBypass;
    const bypassSet = new Set<string>(
      Array.isArray(storedBypass) ? (storedBypass as string[]) : []
    );
    // clearedKeys: reuse the early-parsed set so the page-refresh path
    // restores the same explicit-clear markers that gated detectPreTranslated.
    const clearedSet = clearedFromStorage;
    const arabicRegex = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF\u0750-\u077F\u08A0-\u08FF]/;
    for (const entry of stored.entries) {
      const key = `${entry.msbtFile}:${entry.index}`;
      if (arabicRegex.test(entry.original)) {
        if (hasArabicPresentationForms(entry.original)) continue;
        const existingTranslation = mergedTranslations[key]?.trim();
        if (existingTranslation && existingTranslation !== entry.original && existingTranslation !== entry.original.trim()) {
          protectedSet.add(key);
        }
      }
    }
    // === One-time auto-repair: restore every protected tag family, including Reshef #0–#5 and %.
    // The restoration routine also corrects reversed tag order and extra control tokens.
    let autoFixCount = 0;
    for (const entry of stored.entries) {
      if (!hasTechnicalTags(entry.original)) continue;
      const key = `${entry.msbtFile}:${entry.index}`;
      const trans = mergedTranslations[key] || '';
      if (!trans.trim()) continue;
      const fixed = restoreTagsLocally(entry.original, trans);
      if (fixed !== trans) {
        mergedTranslations[key] = fixed;
        autoFixCount++;
      }
    }

    const finalState: EditorState = {
      entries: stored.entries,
      translations: mergedTranslations,
      protectedEntries: protectedSet,
      technicalBypass: bypassSet,
      clearedKeys: clearedSet,
    };

    // Save immediately if we auto-fixed or converted legacy keys
    if (autoFixCount > 0 || legacyConverted > 0) {
      await idbSet("editorState", {
        entries: finalState.entries,
        translations: finalState.translations,
        protectedEntries: Array.from(finalState.protectedEntries || []),
        technicalBypass: Array.from(finalState.technicalBypass || []),
        clearedKeys: Array.from(finalState.clearedKeys || []),
      });
    }

    return { finalState, autoTranslations, autoFixCount, legacyConverted };
  }, [detectPreTranslated]);

  const handleRecoverSession = useCallback(async () => {
    const result = await loadSavedState();
    if (!result) return;
    const { finalState, autoTranslations, autoFixCount, legacyConverted } = result;
    setState(finalState);
    setPendingRecovery(null);

    const autoCount = Object.keys(autoTranslations).length;
    const parts: string[] = [];
    if (autoCount > 0) parts.push(`اكتشاف ${autoCount} نص معرّب مسبقاً`);
    if (autoFixCount > 0) parts.push(`🔧 إصلاح تلقائي لـ ${autoFixCount} رمز تالف`);
    if (legacyConverted > 0) parts.push(`🔄 تحويل ${legacyConverted} مفتاح قديم`);
    setLastSaved(parts.length > 0 ? `تم التحميل + ${parts.join(' + ')}` : "تم التحميل من الحفظ السابق ✅");
  }, [loadSavedState]);

  const handleStartFresh = useCallback(async () => {
    await idbSet("editorState", null);
    setPendingRecovery(null);
    // Load demo data
    const demoEntries: ExtractedEntry[] = [
      { msbtFile: "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:0:name", index: 0, label: "SYS_CharacterName[0].name", original: "Noah", maxBytes: 24 },
      { msbtFile: "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:1:name", index: 0, label: "SYS_CharacterName[1].name", original: "Mio", maxBytes: 18 },
      { msbtFile: "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:2:name", index: 0, label: "SYS_CharacterName[2].name", original: "Eunie", maxBytes: 30 },
      { msbtFile: "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:3:name", index: 0, label: "SYS_CharacterName[3].name", original: "Taion", maxBytes: 30 },
    ];
    setState({
      entries: demoEntries,
      translations: {},
      protectedEntries: new Set(),
      technicalBypass: new Set(),
      isDemo: true,
    });
    setLastSaved("🆕 تم البدء من جديد");
  }, []);

  useEffect(() => {
    const loadState = async () => {
      // Phase 1 — Schema versioning gate. Runs BEFORE any read so that an
      // incompatible old structure can be auto-backed-up + wiped first.
      try {
        const result = await checkAndMigrateSchema(APP_VERSION);
        if (result.status === "migrated") {
          toast({
            title: "🔄 ترقية بنية البيانات",
            description: result.backupTriggered
              ? `تم تنزيل نسخة احتياطية تلقائياً (من v${result.storedSchemaVersion} إلى v المستقرة) ثم مسح البيانات القديمة. يمكنك إعادة استيراد JSON.`
              : "تم تحديث بنية البيانات. لا توجد ترجمات قديمة لاسترجاعها.",
            duration: 12000,
          });
        } else if (result.status === "appVersionChanged") {
          console.info(`[idb] App version changed ${result.storedAppVersion} → ${APP_VERSION}`);
        }
      } catch (err) {
        console.error("[idb] schema check failed:", err);
      }

      // Check if stored originals exist
      const savedOriginals = await idbGet<Record<string, string>>("originalTexts");
      if (savedOriginals && Object.keys(savedOriginals).length > 0) {
        setHasStoredOriginals(true);
      }

      let stored = await idbGet<EditorState>("editorState");

      // Per-game recovery: if the shared "editorState" key was overwritten by
      // opening another game (or is empty), fall back to this game's snapshot.
      try {
        const currentGame = await idbGet<string>("editor-source-game");
        if (currentGame) {
          const snap = await idbGet<EditorState>(`editorState:${currentGame}`);
          if (snap && snap.entries && snap.entries.length > 0) {
            const snapCount = Object.values(snap.translations || {}).filter(v => v?.trim()).length;
            const storedCount = Object.values(stored?.translations || {}).filter(v => v?.trim()).length;
            if (!stored || !stored.entries?.length) {
              stored = snap;
            } else if (snapCount > storedCount && (
              currentGame !== "goldensun2" ||
              (snap.entries.length === stored.entries.length &&
                snap.entries.every((entry, i) =>
                  entry.msbtFile === stored!.entries[i].msbtFile &&
                  entry.index === stored!.entries[i].index &&
                  entry.original === stored!.entries[i].original
                ))
            )) {
              // Lost Age catalogue IDs can repeat across unrelated dumps.
              // Never merge translations from a different source catalogue.
              // For other games retain the existing richer-snapshot recovery.
              const merged: Record<string, string> = { ...(snap.translations || {}) };
              for (const [k, v] of Object.entries(stored.translations || {})) {
                if (v?.trim()) merged[k] = v;
              }
              stored = { ...stored, translations: merged };
            }

          }
        }
      } catch (err) {
        console.error("[idb] per-game recovery failed:", err);
      }

      if (stored && stored.entries && stored.entries.length > 0) {

        // Mother3 extraction only ever runs once, at ROM upload — a later code
        // change that adds a new table (e.g. the menus table) would otherwise
        // never surface for an already-saved session, since reload just restores
        // this same stored array. Re-run extraction from the already-saved ROM
        // buffer and add any entries missing from the stored array — additive
        // only, so existing entries/translations are never touched or lost.
        const sourceGame = await idbGet<string>("editor-source-game");
        if (sourceGame === MOTHER3_SOURCE_GAME) {
          const romBuffer = await idbGet<ArrayBuffer>(MOTHER3_BUFFER_KEY);
          if (romBuffer) {
            const known = new Set(stored.entries.map((e) => `${e.msbtFile}:${e.index}`));
            const fresh = extractMother3Entries(new Uint8Array(romBuffer)).entries;
            const missing = fresh.filter((e) => !known.has(`${e.msbtFile}:${e.index}`));
            if (missing.length > 0) {
              stored.entries = [...stored.entries, ...missing];
            }
          }
        }
        const isFreshExtraction = !!(stored as { freshExtraction?: unknown }).freshExtraction;
        
        if (isFreshExtraction) {
          // Freshly extracted data — load directly, no recovery dialog
          // Clear the flag so next time recovery dialog shows normally
          const storedClearedFresh = (stored as unknown as { clearedKeys?: unknown }).clearedKeys;
          const freshClearedSet = new Set<string>(
            Array.isArray(storedClearedFresh) ? (storedClearedFresh as string[]) : []
          );
          const autoTranslations = detectPreTranslated({
            entries: stored.entries,
            translations: stored.translations || {},
            protectedEntries: new Set(),
          }, freshClearedSet);
          const mergedTranslations = { ...autoTranslations, ...(stored.translations || {}) };
          
          // Check if originals contain presentation forms (re-extraction from built file)
          const presentationFormsCount = stored.entries.filter((e: ExtractedEntry) => hasArabicPresentationForms(e.original)).length;
          let finalEntries = stored.entries;
          
          if (presentationFormsCount > 0 && savedOriginals && Object.keys(savedOriginals).length > 0) {
            // Auto-restore originals from saved English texts
            let restoredCount = 0;
            finalEntries = stored.entries.map((entry: ExtractedEntry) => {
              const key = `${entry.msbtFile}:${entry.index}`;
              const savedOriginal = savedOriginals[key];
              if (savedOriginal && hasArabicPresentationForms(entry.original)) {
                restoredCount++;
                return { ...entry, original: savedOriginal };
              }
              return entry;
            });
            if (restoredCount > 0) {
              setOriginalsDetectedAsPreviousBuild(true);
              toast({
                title: "🔄 تم استعادة النصوص الأصلية",
                description: `تم اكتشاف ${presentationFormsCount} نص من ملف مبني سابقاً — استُعيد ${restoredCount} نص أصلي إنجليزي`,
                duration: 8000,
              });
            }
          } else if (presentationFormsCount > 0) {
            setOriginalsDetectedAsPreviousBuild(true);
            toast({
              title: "⚠️ ملف مبني سابقاً",
              description: "تم اكتشاف نصوص عربية مُشكَّلة في الأصل. لا توجد نصوص إنجليزية محفوظة للاستعادة — استخرج من الملف الأصلي أولاً ثم أعد البناء.",
              duration: 10000,
            });
          }

          setState({
            entries: finalEntries,
            translations: mergedTranslations,
            protectedEntries: new Set(stored.protectedEntries || []),
            technicalBypass: new Set(stored.technicalBypass || []),
            clearedKeys: freshClearedSet,
            isDemo: false,
          });
          // Remove freshExtraction flag for future loads
          await idbSet("editorState", {
            entries: finalEntries,
            translations: mergedTranslations,
            protectedEntries: Array.from(stored.protectedEntries || []),
            technicalBypass: Array.from(stored.technicalBypass || []),
            clearedKeys: Array.from(freshClearedSet),
          });
          const autoCount = Object.keys(autoTranslations).length;
          setLastSaved(`تم تحميل ${stored.entries.length} نص مستخرج` + (autoCount > 0 ? ` + اكتشاف ${autoCount} نص معرّب` : ''));
          return;
        }
        
        // Count real translations (not auto-detected)
        const translationCount = Object.values(stored.translations || {}).filter(v => v?.trim()).length;
        if (translationCount > 0) {
          // Show recovery dialog
          setPendingRecovery({
            translationCount,
            entryCount: stored.entries.length,
          });
          return;
        }
        // Entries exist but no translations yet — load them directly
        setState({
          entries: stored.entries,
          translations: stored.translations || {},
          protectedEntries: new Set(stored.protectedEntries || []),
          technicalBypass: new Set(stored.technicalBypass || []),
          isDemo: false,
        });
        setLastSaved("تم تحميل نصوص مستخرجة");
        return;
      }
      // No saved state — show demo
      const demoEntries: ExtractedEntry[] = [
        { msbtFile: "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:0:name", index: 0, label: "SYS_CharacterName[0].name", original: "Noah", maxBytes: 24 },
        { msbtFile: "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:1:name", index: 0, label: "SYS_CharacterName[1].name", original: "Mio", maxBytes: 18 },
        { msbtFile: "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:2:name", index: 0, label: "SYS_CharacterName[2].name", original: "Eunie", maxBytes: 30 },
        { msbtFile: "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:3:name", index: 0, label: "SYS_CharacterName[3].name", original: "Taion", maxBytes: 30 },
        { msbtFile: "bdat-bin:SYS_ItemName.bdat:SYS_ItemName:0:name", index: 0, label: "SYS_ItemName[0].name", original: "Lucky Clover", maxBytes: 72 },
        { msbtFile: "bdat-bin:SYS_ItemName.bdat:SYS_ItemName:1:name", index: 0, label: "SYS_ItemName[1].name", original: "Nopon Coin", maxBytes: 60 },
        { msbtFile: "bdat-bin:MNU_MainMenu.bdat:MNU_MainMenu:0:caption", index: 0, label: "MNU_MainMenu[0].caption", original: "Party", maxBytes: 36 },
        { msbtFile: "bdat-bin:MNU_MainMenu.bdat:MNU_MainMenu:1:caption", index: 0, label: "MNU_MainMenu[1].caption", original: "Quests", maxBytes: 42 },
        { msbtFile: "bdat-bin:MNU_MainMenu.bdat:MNU_MainMenu:2:caption", index: 0, label: "MNU_MainMenu[2].caption", original: "Map", maxBytes: 24 },
        { msbtFile: "bdat-bin:FLD_NpcTalk.bdat:FLD_NpcTalk:0:msg", index: 0, label: "FLD_NpcTalk[0].msg", original: "\uFFF9Press \uE000\uFFFA to speak with \uFFFBNoah\uFFFC", maxBytes: 300 },
        { msbtFile: "bdat-bin:FLD_NpcTalk.bdat:FLD_NpcTalk:1:msg", index: 0, label: "FLD_NpcTalk[1].msg", original: "You need \uFFF9\uE002 3 Nopon Coins\uFFFA to unlock this\uFFFB.", maxBytes: 350 },
        { msbtFile: "bdat-bin:QST_QuestName.bdat:QST_QuestName:0:name", index: 0, label: "QST_QuestName[0].name", original: "Beyond the Boundary", maxBytes: 120 },
        { msbtFile: "bdat-bin:QST_QuestName.bdat:QST_QuestName:1:name", index: 0, label: "QST_QuestName[1].name", original: "A Life Sent On", maxBytes: 90 },
      ];
      const demoTranslations: Record<string, string> = {
        "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:0:name:0": "نوا",
        "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:1:name:0": "ميو",
        "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:2:name:0": "يوني",
        "bdat-bin:SYS_CharacterName.bdat:SYS_CharacterName:3:name:0": "تايون",
        "bdat-bin:SYS_ItemName.bdat:SYS_ItemName:0:name:0": "البرسيم المحظوظ",
        "bdat-bin:SYS_ItemName.bdat:SYS_ItemName:1:name:0": "عملة النوبون",
        "bdat-bin:MNU_MainMenu.bdat:MNU_MainMenu:0:caption:0": "الفريق",
        "bdat-bin:MNU_MainMenu.bdat:MNU_MainMenu:1:caption:0": "المهام",
        "bdat-bin:MNU_MainMenu.bdat:MNU_MainMenu:2:caption:0": "الخريطة",
        "bdat-bin:FLD_NpcTalk.bdat:FLD_NpcTalk:0:msg:0": "اضغط للتحدث مع نوا",
        "bdat-bin:FLD_NpcTalk.bdat:FLD_NpcTalk:1:msg:0": "تحتاج 3 عملات نوبون لفتح هذا.",
        "bdat-bin:QST_QuestName.bdat:QST_QuestName:0:name:0": "ما وراء الحدود",
        "bdat-bin:QST_QuestName.bdat:QST_QuestName:1:name:0": "حياة تمضي قُدُماً",
      };
      setState({
        entries: demoEntries,
        translations: demoTranslations,
        protectedEntries: new Set(),
        technicalBypass: new Set(),
        isDemo: true,
      });
      setLastSaved("تم تحميل بيانات تجريبية");
    };
    loadState();
  }, []);

  const saveToIDB = useCallback(async (editorState: EditorState) => {
    const payload = {
      entries: editorState.entries,
      translations: editorState.translations,
      protectedEntries: Array.from(editorState.protectedEntries || []),
      technicalBypass: Array.from(editorState.technicalBypass || []),
      clearedKeys: Array.from(editorState.clearedKeys || []),
    };
    try {
      await idbSet("editorState", payload);
      // Per-game snapshot: the shared "editorState" key gets overwritten whenever
      // another game is opened. Keeping a copy per game means translations are
      // never lost by switching games.
      try {
        const game = await idbGet<string>("editor-source-game");
        if (game) await idbSet(`editorState:${game}`, payload);
        if (game === "goldensun2") {
          const fingerprint = await idbGet<string>("goldensun2CatalogFingerprint");
          if (fingerprint) {
            await idbSet(`editorState:goldensun2:${fingerprint}`, payload);
            await idbSet("goldensun2Translations:" + fingerprint, payload.translations);
          }
        }
      } catch (err) {
        console.error("[idb] per-game snapshot failed:", err);
      }
      setLastSaved(`آخر حفظ: ${new Date().toLocaleTimeString("ar-SA")}`);
    } catch (err) {
      console.error("[idb] project save failed:", err);
      setLastSaved("تعذّر الحفظ المحلي — لا تغلق الصفحة قبل تصدير نسخة احتياطية أو إتاحة مساحة تخزين.");
    }
  }, []);


  // Keep a ref to the latest state for forceSave
  const latestStateRef = useRef<EditorState | null>(null);
  useEffect(() => { latestStateRef.current = state; }, [state]);

  // Force-save: flush pending autosave immediately (call before build)
  const forceSave = useCallback(async (): Promise<void> => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = undefined;
    }
    const s = latestStateRef.current;
    if (s) {
      await saveToIDB(s);
      console.log('[FORCE-SAVE] Saved', Object.keys(s.translations).length, 'translation keys to IDB');
    }
  }, [saveToIDB]);

  // Wire the ref so useEditorBuild can call it
  useEffect(() => { forceSaveRef.current = forceSave; }, [forceSave]);

  useEffect(() => {
    if (!state) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => saveToIDB(state), AUTOSAVE_DELAY);
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
    // Watch clearedKeys too: clearing a row may not mutate `translations`
    // (if the row had no value yet) but still must be persisted so a page
    // refresh doesn't re-detect baked-in Arabic from entry.original.
  }, [state?.translations, state?.clearedKeys, saveToIDB]);

  useEffect(() => {
    if (!workspaceReady) return;
    if (workspaceSaveTimerRef.current) clearTimeout(workspaceSaveTimerRef.current);
    const workspace: EditorWorkspaceSnapshot = {
      version: 1,
      search,
      filterFile,
      filterCategory,
      filterStatus,
      filterTechnical,
      filterTable,
      filterColumn,
      filtersOpen,
    };
    workspaceSaveTimerRef.current = setTimeout(() => {
      void (async () => {
        try {
          const sourceGame = await idbGet<string>("editor-source-game");
          await idbSet(editorWorkspaceStorageKey(sourceGame), workspace);
        } catch (err) {
          console.error("[workspace] save failed:", err);
        }
      })();
    }, 450);
    return () => { if (workspaceSaveTimerRef.current) clearTimeout(workspaceSaveTimerRef.current); };
  }, [workspaceReady, search, filterFile, filterCategory, filterStatus, filterTechnical, filterTable, filterColumn, filtersOpen]);

  const resetWorkspace = useCallback(async () => {
    const workspace = defaultEditorWorkspace();
    applyWorkspace(workspace);
    setPinnedKeys(null);
    setIsSearchPinned(false);
    setCurrentPage(0);
    try {
      const sourceGame = await idbGet<string>("editor-source-game");
      await idbSet(editorWorkspaceStorageKey(sourceGame), workspace);
      setLastSaved("تمت إعادة ضبط مساحة العمل");
    } catch (err) {
      console.error("[workspace] reset failed:", err);
      setLastSaved("تمت إعادة ضبط مساحة العمل لهذه الجلسة فقط");
    }
  }, [applyWorkspace]);

  const currentWorkspaceSnapshot = useCallback((): EditorWorkspaceSnapshot => ({
    version: 1,
    search,
    filterFile,
    filterCategory,
    filterStatus,
    filterTechnical,
    filterTable,
    filterColumn,
    filtersOpen,
  }), [search, filterFile, filterCategory, filterStatus, filterTechnical, filterTable, filterColumn, filtersOpen]);

  const resolveBackupGame = useCallback(async () => {
    return editorSourceGame || (await idbGet<string>("editor-source-game")) || "editor";
  }, [editorSourceGame]);

  /** تصدير صريح لبيانات النصوص ومساحة العمل، وليس لإعدادات أو مفاتيح الذكاء. */
  const handleExportWorkspaceBackup = useCallback(async () => {
    if (!state) {
      toast({ title: "لا توجد بيانات لحفظها", description: "افتح ملفات اللعبة أولاً ثم أنشئ النسخة الاحتياطية.", variant: "destructive" });
      return;
    }
    try {
      const sourceGame = await resolveBackupGame();
      const backup = createEditorWorkspaceBackup({
        state,
        workspace: currentWorkspaceSnapshot(),
        sourceGame,
        appVersion: APP_VERSION,
      });
      downloadEditorWorkspaceBackup(backup);
      setLastSaved(`تم تنزيل نسخة احتياطية: ${Object.keys(state.translations).length} ترجمة`);
      toast({ title: "تم تنزيل النسخة الاحتياطية", description: "تتضمن الترجمات ومساحة العمل فقط؛ لا تتضمن المفاتيح أو ملفات اللعبة." });
    } catch (error) {
      console.error("[backup] export failed:", error);
      toast({ title: "تعذّر إنشاء النسخة الاحتياطية", description: "لم تُغيّر بيانات المحرر.", variant: "destructive" });
    }
  }, [state, resolveBackupGame, currentWorkspaceSnapshot]);

  const applyWorkspaceBackup = useCallback(async (rawBackup: unknown, sourceName: string) => {
    if (!state) return;
    const parsed = parseEditorWorkspaceBackup(rawBackup);
    if (!parsed.ok) {
      toast({ title: "رفض النسخة الاحتياطية", description: parsed.reason, variant: "destructive" });
      return;
    }
    const backup = parsed.backup;
    const currentGame = await resolveBackupGame();
    const translationCount = Object.keys(backup.editorState.translations).length;
    const gameWarning = backup.sourceGame && backup.sourceGame !== currentGame
      ? `\n\nتنبيه: هذه النسخة تخص «${backup.sourceGame}» بينما اللعبة المفتوحة «${currentGame}».`
      : "";
    const confirmed = window.confirm(
      `استعادة ${translationCount} ترجمة من «${sourceName}»؟\n\nسيُحفظ تلقائياً وضعك الحالي أولاً، ثم تُستبدل الترجمات ومساحة العمل فقط. المفاتيح وملفات اللعبة لا تتغير.${gameWarning}`,
    );
    if (!confirmed) return;

    try {
      const beforeImport = createEditorWorkspaceBackup({
        state,
        workspace: currentWorkspaceSnapshot(),
        sourceGame: currentGame,
        appVersion: APP_VERSION,
      });
      await idbSet(`editorWorkspaceBackup:before-import:${currentGame}`, beforeImport);

      const restored = restoreEditorState(backup.editorState);
      await saveToIDB(restored);
      await idbSet(editorWorkspaceStorageKey(currentGame), backup.workspace);
      setPreviousTranslations(state.translations);
      setState(restored);
      applyWorkspace(backup.workspace);
      setPinnedKeys(null);
      setIsSearchPinned(false);
      setCurrentPage(0);
      setLastSaved(`تمت استعادة ${translationCount} ترجمة من نسخة احتياطية`);
      toast({ title: "تمت الاستعادة بأمان", description: "حُفظت حالتك السابقة محلياً ويمكن استعادتها من قائمة النسخة الاحتياطية." });
    } catch (error) {
      console.error("[backup] import failed:", error);
      toast({ title: "تعذّرت الاستعادة", description: "أُوقفت العملية قبل تغيير واجهة المحرر.", variant: "destructive" });
    }
  }, [state, resolveBackupGame, currentWorkspaceSnapshot, saveToIDB, applyWorkspace]);

  const handleImportWorkspaceBackup = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = async (event) => {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        await applyWorkspaceBackup(JSON.parse(await file.text()), file.name);
      } catch {
        toast({ title: "ملف JSON غير صالح", description: "لم تُغيّر بيانات المحرر.", variant: "destructive" });
      }
    };
    input.click();
  }, [applyWorkspaceBackup]);

  const handleRestorePreImportWorkspaceBackup = useCallback(async () => {
    try {
      const currentGame = await resolveBackupGame();
      const backup = await idbGet<unknown>(`editorWorkspaceBackup:before-import:${currentGame}`);
      if (!backup) {
        toast({ title: "لا توجد نسخة تلقائية للاستعادة", description: "تُنشأ هذه النسخة عند تأكيد استيراد نسخة احتياطية." });
        return;
      }
      await applyWorkspaceBackup(backup, "النسخة التلقائية قبل آخر استيراد");
    } catch (error) {
      console.error("[backup] recovery lookup failed:", error);
      toast({ title: "تعذّر قراءة النسخة التلقائية", variant: "destructive" });
    }
  }, [resolveBackupGame, applyWorkspaceBackup]);

  // === Computed values ===
  const msbtFiles = useMemo(() => {
    if (!state) return [];
    const set = new Set(state.entries.map(e => e.msbtFile));
    return Array.from(set).sort();
  }, [state?.entries]);

  // === Count multi-line translations ===
  const multiLineCount = useMemo(() => {
    if (!state) return 0;
    let count = 0;
    for (const v of Object.values(state.translations)) {
      if (v && v.includes('\n')) count++;
    }
    return count;
  }, [state?.translations]);

  // === Count entries where English original has \n ===
  const newlinesCount = useMemo(() => {
    if (!state) return 0;
    return state.entries.filter(e => e.original.includes('\n')).length;
  }, [state?.entries]);


  // === Count entries with technical tags ===
  const tagsCount = useMemo(() => {
    if (!state) return 0;
    return state.entries.filter(e => hasTechnicalTags(e.original)).length;
  }, [state?.entries]);

  // === Count fuzzy-matched entries ===
  const fuzzyCount = useMemo(() => {
    if (!state?.fuzzyScores) return 0;
    return Object.keys(state.fuzzyScores).length;
  }, [state?.fuzzyScores]);

  // === Count entries where translation exceeds max_utf8_bytes ===
  const byteOverflowCount = useMemo(() => {
    if (!state) return 0;
    let count = 0;
    for (const e of state.entries) {
      if (e.maxBytes <= 0) continue;
      const key = `${e.msbtFile}:${e.index}`;
      const translation = state.translations[key] || '';
      if (!translation.trim()) continue;
      const byteUsed = measureEntryBytes(e.msbtFile, translation);
      if (byteUsed > e.maxBytes) count++;
    }
    return count;
  }, [state?.entries, state?.translations]);

  // Kingdom Hearts: use the same analysis as the CTD builder, then retain the
  // affected rows and an aggregate symbol list for the build-options filter.
  const khbbsUnsupportedReport = useMemo(() => {
    const keys = new Set<string>();
    const characters = new Map<string, KHBBSUnsupportedCharacter>();
    if (!state) return { keys, characters: [] as KHBBSUnsupportedCharacter[] };

    for (const entry of state.entries) {
      if (!KHBBS_FILE_RE.test(entry.msbtFile)) continue;
      const key = `${entry.msbtFile}:${entry.index}`;
      const translation = state.translations[key] || '';
      if (!translation.trim()) continue;

      const unsupported = analyzeKHBBSCTDText(translation).unsupported;
      if (unsupported.length === 0) continue;
      keys.add(key);
      for (const item of unsupported) {
        const previous = characters.get(item.unicode);
        characters.set(item.unicode, previous
          ? { ...previous, count: previous.count + item.count }
          : { ...item });
      }
    }

    return {
      keys,
      characters: [...characters.values()].sort((a, b) => b.count - a.count || a.unicode.localeCompare(b.unicode)),
    };
  }, [state?.entries, state?.translations]);
  const khbbsUnsupportedKeys = khbbsUnsupportedReport.keys;
  const khbbsUnsupportedCount = khbbsUnsupportedKeys.size;

  // GTA IV: use the exact post-shaping font check used by the GXT builder.
  const gtaIvUnsupportedReport = useMemo(() => {
    const keys = new Set<string>();
    const characters = new Map<string, GtaIvUnsupportedCharacter>();
    if (!state) return { keys, characters: [] as GtaIvUnsupportedCharacter[] };

    for (const entry of state.entries) {
      if (!entry.msbtFile.startsWith("gtaiv/")) continue;
      const key = `${entry.msbtFile}:${entry.index}`;
      const translation = state.translations[key] || "";
      if (!translation.trim()) continue;
      const unsupported = analyzeGtaIvUnsupportedCharacters(translation, entry.original).unsupported;
      if (unsupported.length === 0) continue;
      keys.add(key);
      for (const item of unsupported) {
        const previous = characters.get(item.unicode);
        characters.set(item.unicode, previous
          ? { ...previous, count: previous.count + item.count }
          : { ...item });
      }
    }
    return {
      keys,
      characters: [...characters.values()].sort((a, b) => b.count - a.count || a.unicode.localeCompare(b.unicode)),
    };
  }, [state?.entries, state?.translations]);
  const gtaIvUnsupportedKeys = gtaIvUnsupportedReport.keys;
  const gtaIvUnsupportedCount = gtaIvUnsupportedKeys.size;

  // Platinum: characters the game's font has no slot for. The build already
  // refuses such a line and names the character afterwards; naming it here
  // instead lets it be fixed before the build rather than after, and the
  // filter puts the affected lines on screen by themselves.
  //
  // Shaped first, exactly as the build shapes it (plat-editor-bridge.ts): the
  // font is keyed by presentation forms, so the bare letters a translator
  // types are not what gets looked up, and analysing the unshaped text would
  // report every Arabic letter in the line as missing.
  // The charmap arrives over the network, and the analysis reads nothing until
  // it does. Without this the panel would sit at zero for a Platinum session
  // that never pressed Build, which reads exactly like "no problems".
  const [platTablesReady, setPlatTablesReady] = useState(false);
  const hasPlatEntries = state?.entries?.[0]?.msbtFile.startsWith("platinum/") ?? false;
  useEffect(() => {
    if (!hasPlatEntries || platTablesReady) return;
    let cancelled = false;
    void ensurePlatTables().then(() => {
      if (!cancelled) setPlatTablesReady(true);
    }).catch(() => {
      // Leave it unready: the build reports the same characters itself, so a
      // failed fetch costs the preview, not the safety net.
    });
    return () => { cancelled = true; };
  }, [hasPlatEntries, platTablesReady]);

  const platUnsupportedReport = useMemo(() => {
    const keys = new Set<string>();
    const characters = new Map<string, PlatUnsupportedCharacter>();
    if (!state) return { keys, characters: [] as PlatUnsupportedCharacter[] };

    for (const entry of state.entries) {
      if (!entry.msbtFile.startsWith("platinum/")) continue;
      const key = `${entry.msbtFile}:${entry.index}`;
      const translation = state.translations[key] || "";
      if (!translation.trim()) continue;
      // Through the same door the build uses: `▼` and `▽` stand for the pause
      // codes, not for themselves, so looking them up as characters reports two
      // that have no slot in the font while the build writes them perfectly.
      const unsupported = analyzePlatUnsupportedCharacters(reshapeArabic(fromBreakTokens(translation)));
      if (unsupported.length === 0) continue;
      keys.add(key);
      for (const item of unsupported) {
        const previous = characters.get(item.unicode);
        characters.set(item.unicode, previous
          ? { ...previous, count: previous.count + item.count }
          : { ...item });
      }
    }
    return {
      keys,
      characters: [...characters.values()].sort((a, b) => b.count - a.count || a.unicode.localeCompare(b.unicode)),
    };
  }, [state?.entries, state?.translations, platTablesReady]);
  const platUnsupportedKeys = platUnsupportedReport.keys;
  const platUnsupportedCount = platUnsupportedKeys.size;

  // Steins;Gate: the glyph map is built when the ISO is imported and lives in
  // the workspace, so the report waits for it the way the Platinum one waits
  // for its charmap. Without it the panel would read "no problems" for a
  // session that has not pressed Build.
  const [steinsGateGlyphMap, setSteinsGateGlyphMap] = useState<Record<string, number[]> | null>(null);
  const hasSteinsGateEntries = state?.entries?.[0]?.msbtFile.startsWith("steinsgate/") ?? false;
  useEffect(() => {
    if (!hasSteinsGateEntries || steinsGateGlyphMap) return;
    let cancelled = false;
    void idbGet<{ glyphMap?: Record<string, number[]> }>(STEINSGATE_WORKSPACE_KEY).then((workspace) => {
      if (!cancelled && workspace?.glyphMap) setSteinsGateGlyphMap(workspace.glyphMap);
    }).catch(() => {
      // Leave it unset: the build names the character itself, so a failed read
      // costs the preview, not the safety net.
    });
    return () => { cancelled = true; };
  }, [hasSteinsGateEntries, steinsGateGlyphMap]);

  const steinsGateUnsupportedReport = useMemo(() => {
    const keys = new Set<string>();
    const keysByCharacter = new Map<string, Set<string>>();
    const characters = new Map<string, SteinsGateUnsupportedCharacter>();
    if (!state || !steinsGateGlyphMap) {
      return { keys, keysByCharacter, characters: [] as SteinsGateUnsupportedCharacter[] };
    }

    for (const entry of state.entries) {
      if (!entry.msbtFile.startsWith("steinsgate/")) continue;
      const key = `${entry.msbtFile}:${entry.index}`;
      const translation = state.translations[key] || "";
      if (!translation.trim()) continue;
      // Through the same door the build uses: the font holds Arabic
      // presentation forms, so the text is shaped before it is looked up.
      const unsupported = analyzeSteinsGateUnsupportedCharacters(translation, steinsGateGlyphMap);
      if (unsupported.length === 0) continue;
      keys.add(key);
      for (const item of unsupported) {
        const previous = characters.get(item.unicode);
        characters.set(item.unicode, previous
          ? { ...previous, count: previous.count + item.count }
          : { ...item });
        const rows = keysByCharacter.get(item.unicode);
        if (rows) rows.add(key);
        else keysByCharacter.set(item.unicode, new Set([key]));
      }
    }
    return {
      keys,
      keysByCharacter,
      characters: [...characters.values()].sort((a, b) => b.count - a.count || a.unicode.localeCompare(b.unicode)),
    };
  }, [state?.entries, state?.translations, steinsGateGlyphMap]);
  const steinsGateUnsupportedKeys = steinsGateUnsupportedReport.keys;
  const steinsGateUnsupportedCount = steinsGateUnsupportedKeys.size;

  // Inazuma Eleven: the patched font carries 125 letter presentation forms
  // and nothing else, so an AI translation's own punctuation or a character
  // outside the covered set gets the whole line refused at build time. This
  // is the same "tell me which one, and how many lines" report the build's
  // own refusal doesn't give -- run through the same door the build uses,
  // `processArabicText`, so what this counts is exactly what gets refused.
  const inazumaUnsupportedReport = useMemo(() => {
    const keys = new Set<string>();
    const keysByCharacter = new Map<string, Set<string>>();
    const characters = new Map<string, InazumaUnsupportedCharacter>();
    if (!state) return { keys, keysByCharacter, characters: [] as InazumaUnsupportedCharacter[] };

    for (const entry of state.entries) {
      if (!entry.msbtFile.startsWith("inazuma/")) continue;
      const key = `${entry.msbtFile}:${entry.index}`;
      const translation = state.translations[key] || "";
      if (!translation.trim()) continue;
      // `▼` is the editor's page break, not a letter: it goes to the ROM as `\f`.
      const unsupported = analyzeInazumaUnsupportedCharacters(processArabicText(fromInazumaBreakTokens(translation)));
      if (unsupported.length === 0) continue;
      keys.add(key);
      for (const item of unsupported) {
        const previous = characters.get(item.unicode);
        characters.set(item.unicode, previous
          ? { ...previous, count: previous.count + item.count }
          : { ...item });
        const rows = keysByCharacter.get(item.unicode);
        if (rows) rows.add(key);
        else keysByCharacter.set(item.unicode, new Set([key]));
      }
    }
    return {
      keys,
      keysByCharacter,
      characters: [...characters.values()].sort((a, b) => b.count - a.count || a.unicode.localeCompare(b.unicode)),
    };
  }, [state?.entries, state?.translations]);
  const inazumaUnsupportedKeys = inazumaUnsupportedReport.keys;
  const inazumaUnsupportedCount = inazumaUnsupportedKeys.size;

  // Golden Sun: the same report, through the same encoder the build uses
  // (goldensunTextToBytes), which leaves such a character out of the line.
  const goldenSunUnsupportedReport = useMemo(() => {
    const keys = new Set<string>();
    const keysByCharacter = new Map<string, Set<string>>();
    const characters = new Map<string, GoldenSunUnsupportedCharacter>();
    if (!state) return { keys, keysByCharacter, characters: [] as GoldenSunUnsupportedCharacter[] };

    for (const entry of state.entries) {
      if (!entry.msbtFile.startsWith("goldensun/") || entry.msbtFile.startsWith("goldensun/lost-age/")) continue;
      const key = `${entry.msbtFile}:${entry.index}`;
      const translation = state.translations[key] || "";
      if (!translation.trim()) continue;
      const unsupported = analyzeGoldenSunUnsupportedCharacters(translation);
      if (unsupported.length === 0) continue;
      keys.add(key);
      for (const item of unsupported) {
        const previous = characters.get(item.unicode);
        characters.set(item.unicode, previous
          ? { ...previous, count: previous.count + item.count }
          : { ...item });
        const rows = keysByCharacter.get(item.unicode);
        if (rows) rows.add(key);
        else keysByCharacter.set(item.unicode, new Set([key]));
      }
    }
    return {
      keys,
      keysByCharacter,
      characters: [...characters.values()].sort((a, b) => b.count - a.count || a.unicode.localeCompare(b.unicode)),
    };
  }, [state?.entries, state?.translations]);
  const goldenSunUnsupportedKeys = goldenSunUnsupportedReport.keys;
  const goldenSunUnsupportedCount = goldenSunUnsupportedKeys.size;

  // Crashlands: 5,711 rows come out of `campaign_story_zh-cn.json`, a file
  // whose name says Chinese but whose contents are mostly untranslated
  // English. The few hundred that really are Chinese have no English to work
  // from, so a translator needs to be able to pull them out on their own.
  const crashlandsChineseKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!state) return keys;
    for (const entry of state.entries) {
      if (!entry.msbtFile.startsWith("crashlands/")) continue;
      if (isChineseSource(entry.original)) keys.add(`${entry.msbtFile}:${entry.index}`);
    }
    return keys;
  }, [state?.entries]);
  const crashlandsChineseCount = crashlandsChineseKeys.size;

  // Which single unsupported character the list is narrowed to, by `U+XXXX`.
  // Null means the filter shows every row that has any of them.
  const [unsupportedCharFilter, setUnsupportedCharFilter] = useState<string | null>(null);
  const steinsGateUnsupportedFilterKeys = unsupportedCharFilter
    ? steinsGateUnsupportedReport.keysByCharacter.get(unsupportedCharFilter) ?? new Set<string>()
    : steinsGateUnsupportedKeys;
  const inazumaUnsupportedFilterKeys = unsupportedCharFilter
    ? inazumaUnsupportedReport.keysByCharacter.get(unsupportedCharFilter) ?? new Set<string>()
    : inazumaUnsupportedKeys;
  const goldenSunUnsupportedFilterKeys = unsupportedCharFilter
    ? goldenSunUnsupportedReport.keysByCharacter.get(unsupportedCharFilter) ?? new Set<string>()
    : goldenSunUnsupportedKeys;

  // Leaving the filter drops the single-character narrowing with it, so coming
  // back through the dropdown shows every affected row rather than the one
  // character that happened to be picked last time.
  useEffect(() => {
    if (filterStatus !== "steinsgate-unsupported" && filterStatus !== "inazuma-unsupported" && filterStatus !== "goldensun-unsupported" && unsupportedCharFilter) setUnsupportedCharFilter(null);
  }, [filterStatus, unsupportedCharFilter]);

  // What pressing "convert" would do, worked out before it is pressed: which
  // character becomes which, how often, and how many rows move. Nothing is
  // written here.
  const steinsGateNormalizePreview = useMemo(() => {
    const empty = { replacements: [] as SteinsGateReplacement[], rows: 0, updates: {} as Record<string, string> };
    if (!state || !steinsGateGlyphMap) return empty;
    const supported = (char: string) => isSteinsGateCharSupported(char, steinsGateGlyphMap);
    const totals = new Map<string, SteinsGateReplacement>();
    const updates: Record<string, string> = {};
    for (const entry of state.entries) {
      if (!entry.msbtFile.startsWith("steinsgate/")) continue;
      const key = `${entry.msbtFile}:${entry.index}`;
      const translation = state.translations[key] || "";
      if (!translation.trim()) continue;
      const result = normalizeSteinsGateText(translation, supported);
      if (result.replacements.length === 0) continue;
      updates[key] = result.text;
      for (const item of result.replacements) {
        const previous = totals.get(item.from);
        totals.set(item.from, previous ? { ...previous, count: previous.count + item.count } : { ...item });
      }
    }
    return {
      replacements: [...totals.values()].sort((a, b) => b.count - a.count || a.from.localeCompare(b.from)),
      rows: Object.keys(updates).length,
      updates,
    };
  }, [state?.entries, state?.translations, steinsGateGlyphMap]);

  // GTA IV: lines the community mod itself never translated (its container
  // row has zero of the mod's Arabic glyph units) — flagged at extraction
  // time in gtaiv-editor-bridge.ts once both GTA IV files are loaded.
  const gtaIvNeedsModKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!state) return keys;
    for (const entry of state.entries) {
      if (entry.gtaivNeedsModTranslation) keys.add(`${entry.msbtFile}:${entry.index}`);
    }
    return keys;
  }, [state?.entries]);
  const gtaIvNeedsModCount = gtaIvNeedsModKeys.size;

  // Golden Sun II: show the same exact problematic rows in the deep filter
  // that will be encountered by the ROM builder (hidden Unicode included).
  const gs2BuildIssueKeys = useMemo(() => new Set(
    state ? scanGoldenSun2BuildTranslations(state.entries, state.translations).map(f => f.key) : [],
  ), [state?.entries, state?.translations]);

  // === Deep diagnostic counts — uses shared predicates so the dropdown
  // badge count is GUARANTEED to match the filteredEntries length. ===
  const deepDiagnosticCounts = useMemo(() => {
    const counts = { xenoNMissing: 0, excessiveLines: 0, byteBudget: 0, newlineDiff: 0, breakMissing: 0, identicalOriginal: 0, gs2BuildIssues: gs2BuildIssueKeys.size };
    if (!state) return counts;
    for (const e of state.entries) {
      const key = `${e.msbtFile}:${e.index}`;
      const translation = state.translations[key] || '';
      if (!translation.trim()) continue;
      if (deepDiagPredicates.xenoNMissing(e.original, translation)) counts.xenoNMissing++;
      if (deepDiagPredicates.excessiveLines(e.original, translation)) counts.excessiveLines++;
      if (deepDiagPredicates.byteBudget(e.original, translation)) counts.byteBudget++;
      if (deepDiagPredicates.newlineDiff(e.original, translation)) counts.newlineDiff++;
      if (deepDiagPredicates.breakMissing(e.original, translation)) counts.breakMissing++;
      if (deepDiagPredicates.identicalOriginal(e.original, translation)) counts.identicalOriginal++;
    }
    return counts;
  }, [state?.entries, state?.translations, gs2BuildIssueKeys]);

  // === Extract unique BDAT table and column names from labels ===
  const bdatTableNames = useMemo(() => {
    if (!state) return [];
    const set = new Set<string>();
    for (const e of state.entries) {
      const match = e.label.match(/^(.+?)\[\d+\]\./);
      if (match) set.add(match[1]);
    }
    return Array.from(set).sort();
  }, [state?.entries]);

  const bdatTableCounts = useMemo(() => {
    if (!state) return {} as Record<string, number>;
    const counts: Record<string, number> = {};
    for (const e of state.entries) {
      const match = e.label.match(/^(.+?)\[\d+\]\./);
      if (match) {
        counts[match[1]] = (counts[match[1]] || 0) + 1;
      }
    }
    return counts;
  }, [state?.entries]);

  const bdatColumnNames = useMemo(() => {
    if (!state) return [];
    const set = new Set<string>();
    for (const e of state.entries) {
      const match = e.label.match(/\.([^.]+)$/);
      const tblMatch = e.label.match(/^(.+?)\[\d+\]\./);
      if (match && tblMatch) {
        if (filterTable === "all" || tblMatch[1] === filterTable) {
          set.add(match[1]);
        }
      }
    }
    return Array.from(set).sort();
  }, [state?.entries, filterTable]);

  const bdatColumnCounts = useMemo(() => {
    if (!state) return {} as Record<string, number>;
    const counts: Record<string, number> = {};
    for (const e of state.entries) {
      const match = e.label.match(/^(.+?)\[\d+\]\.(.+)$/);
      if (match) {
        if (filterTable === "all" || match[1] === filterTable) {
          counts[match[2]] = (counts[match[2]] || 0) + 1;
        }
      }
    }
    return counts;
  }, [state?.entries, filterTable]);

  // === Filtered entries ===
  const filteredEntries = useMemo(() => {
    if (!state) return [];
    // If search is pinned, show only pinned keys (bypass all filters)
    if (pinnedKeys) {
      return state.entries.filter(e => pinnedKeys.has(`${e.msbtFile}:${e.index}`) && (!e.msbtFile.startsWith("steinsgate/") || isSteinsGateTranslatable(e.msbtFile, e.original)));
    }
    return state.entries.filter(e => {
      if (e.msbtFile.startsWith("steinsgate/") && !isSteinsGateTranslatable(e.msbtFile, e.original)) return false;
      const key = `${e.msbtFile}:${e.index}`;
      const translation = state.translations[key] || '';
      // Rows excluded from translation entirely (e.g. GTA IV script-event
      // labels) never need a human translation, so they never count as
      // "untranslated" — matching how they're already skipped everywhere
      // else (AI batching, export).
      const isTranslated = translation.trim() !== '' || isTranslationExcludedText(e.original, e.msbtFile);
      const isTechnical = isTechnicalText(e.original, e.msbtFile);
      const matchSearch = !search ||
        e.original.toLowerCase().includes(search.toLowerCase()) ||
        e.label.includes(search) ||
        translation.includes(search);
      const matchFile = filterFile === "all" || e.msbtFile === filterFile;
      const isBdat = /^.+?\[\d+\]\./.test(e.label);
      const sourceFile = e.msbtFile.startsWith('bdat-bin:') ? e.msbtFile.split(':')[1] : e.msbtFile.startsWith('bdat:') ? e.msbtFile.slice(5) : undefined;
      const isRisen = !isBdat && /\.(tab|gar3)$/i.test(e.msbtFile);
      const isMother3 = !isBdat && !isRisen && /^(bank_\d+|names_\w+|menu_\w+)$/.test(e.msbtFile);
      const isMetroidPrime = !isBdat && !isRisen && !isMother3 && /^TEXT_/.test(e.msbtFile);
      const isPkm = !isBdat && !isRisen && !isMother3 && !isMetroidPrime && PKM_FILE_RE.test(e.msbtFile);
      const isDs = !isBdat && !isRisen && !isMother3 && !isMetroidPrime && !isPkm && DS_FILE_RE.test(e.msbtFile);
      const isLumenTale = e.msbtFile.startsWith('lumentale/');
      const isGtaIv = e.msbtFile.startsWith('gtaiv/');
      const isSteinsGate = e.msbtFile.startsWith('steinsgate/');
      const isCrashlands = e.msbtFile.startsWith('crashlands/');
      const isNinthDawn = e.msbtFile.startsWith('ninthdawn/');
      const isFranBow = e.msbtFile.startsWith('franbow/');
      const isTwom = e.msbtFile.startsWith('twom/');
      const isGtaSa = e.msbtFile.startsWith('gtasa/');
      const isPlat = e.msbtFile.startsWith('platinum/');
      const isBlack2 = e.msbtFile.startsWith('black2/');
      const isPh = e.msbtFile.startsWith('ph/');
      const isInazuma = e.msbtFile.startsWith('inazuma/');
      const isGoldenSun = e.msbtFile.startsWith('goldensun/');
      const isDr = !isBdat && !isRisen && !isMother3 && !isMetroidPrime && !isPkm && !isDs && !isLumenTale && !isGtaIv && !isSteinsGate && !isCrashlands && !isNinthDawn && !isFranBow && !isTwom && !isGtaSa && !isInazuma && !isGoldenSun && !isBlack2 && e.msbtFile.includes(':') && !e.msbtFile.startsWith('bdat');
      const risenCat = isRisen ? categorizeRisenEntry(e) : undefined;
      const matchCategory = filterCategory.length === 0 || filterCategory.includes(isBdat ? categorizeBdatTable(e.label, sourceFile, e.original) : isRisen ? risenCat! : isMother3 ? categorizeMother3Entry(e) : isMetroidPrime ? categorizeMetroidPrimeEntry(e) : isPkm ? categorizePkmEntry(e) : isDs ? categorizeDsEntry(e) : isLumenTale ? categorizeLumenTaleEntry(e) : isGtaIv ? categorizeGtaIvEntry(e) : isSteinsGate ? categorizeSteinsGateEntry(e) : isCrashlands ? categorizeCrashlandsEntry(e) : isNinthDawn ? categorizeNinthDawnEntry(e) : isFranBow ? categorizeFranBowEntry(e) : isTwom ? categorizeTwomEntry(e) : isGtaSa ? categorizeGtaSaEntry(e) : isPlat ? categorizePlatEntry(e) : isBlack2 ? categorizeBlack2Entry(e) : isPh ? categorizePhEntry(e) : isInazuma ? categorizeInazumaEntry(e) : isGoldenSun ? categorizeGoldenSunEntry(e) : isDr ? categorizeDanganronpaFile(e.msbtFile) : categorizeFile(e.msbtFile));
      const matchRisenOwner = !isRisen || !filterRisenOwner || risenCat !== "risen-dialogue" ||
        (e.risenOwner?.trim() || NO_OWNER_LABEL) === filterRisenOwner;
      const matchRisenItemPrefix = !isRisen || !filterRisenItemPrefix || risenCat !== "risen-items" ||
        getItemIdPrefix(e.label) === filterRisenItemPrefix;
      const matchRisenSection = !isRisen || !filterRisenSection || risenCat !== filterRisenSection.category ||
        getInfoIdPrefix(e.label) === filterRisenSection.prefix;
      const matchStatus = 
        filterStatus === "all" || 
        (filterStatus === "translated" && isTranslated) ||
        (filterStatus === "untranslated" && !isTranslated) ||
        (filterStatus === "problems" && qualityStats.problemKeys.has(key)) ||
        (filterStatus === "needs-improve" && isTranslated && needsImprovement(e, translation)) ||
        (filterStatus === "too-short" && isTranslated && isTranslationTooShort(e, translation)) ||
        (filterStatus === "too-long" && isTranslated && isTranslationTooLong(e, translation)) ||
        (filterStatus === "stuck-chars" && isTranslated && hasStuckChars(translation)) ||
        (filterStatus === "mixed-lang" && isTranslated && isMixedLanguage(translation)) ||
        (filterStatus === "has-tags" && hasTechnicalTags(e.original)) ||
        (filterStatus === "no-tags" && !hasTechnicalTags(e.original)) ||
        (filterStatus === "damaged-tags" && qualityStats.damagedTagKeys.has(key)) ||
        (filterStatus === "missing-tags" && qualityStats.missingTagKeys.has(key)) ||
        (filterStatus === "fuzzy" && !!(state.fuzzyScores?.[key])) ||
        (filterStatus === "byte-overflow" && e.maxBytes > 0 && isTranslated && measureEntryBytes(e.msbtFile, translation) > e.maxBytes) ||
        (filterStatus === "khbbs-unsupported" && khbbsUnsupportedKeys.has(key)) ||
        (filterStatus === "gtaiv-unsupported" && gtaIvUnsupportedKeys.has(key)) ||
        (filterStatus === "plat-unsupported" && platUnsupportedKeys.has(key)) ||
        (filterStatus === "steinsgate-unsupported" && steinsGateUnsupportedFilterKeys.has(key)) ||
        (filterStatus === "inazuma-unsupported" && inazumaUnsupportedFilterKeys.has(key)) ||
        (filterStatus === "goldensun-unsupported" && goldenSunUnsupportedFilterKeys.has(key)) ||
        (filterStatus === "gs2-build-issues" && gs2BuildIssueKeys.has(key)) ||
        (filterStatus === "crashlands-chinese" && crashlandsChineseKeys.has(key)) ||
        // Rows written entirely in capitals — move and ability names, menu
        // labels. Latin letters must be present and none may be lowercase; a
        // technical row is excluded because "{STRVAR_1 8, 0, 0}" has no
        // lowercase either and would otherwise fill the list with tags.
        (filterStatus === "uppercase" && /[A-Z]/.test(e.original)
          && !/[a-z]/.test(e.original) && !isTechnical) ||
        (filterStatus === "gtaiv-needs-mod" && gtaIvNeedsModKeys.has(key)) ||
        (filterStatus === "has-newlines" && e.original.includes('\n')) ||
        // ترجمات تحوي حرف \n (literal newline). يفحص الترجمة فقط،
        // لا يتفاعل مع [XENO:n] (8 أحرف ASCII). يعرض أي ترجمة فيها السهم ↵.
        (filterStatus === "translation-has-newline" && isTranslated && translation.includes('\n')) ||
        (filterStatus === "xeno-n-missing" && matchesDeepDiagFilter("xeno-n-missing", e.original, translation)) ||
        (filterStatus === "excessive-lines" && matchesDeepDiagFilter("excessive-lines", e.original, translation)) ||
        (filterStatus === "byte-budget" && matchesDeepDiagFilter("byte-budget", e.original, translation)) ||
        (filterStatus === "newline-diff" && matchesDeepDiagFilter("newline-diff", e.original, translation)) ||
        (filterStatus === "break-missing" && matchesDeepDiagFilter("break-missing", e.original, translation)) ||
        (filterStatus === "identical-original" && matchesDeepDiagFilter("identical-original", e.original, translation)) ||
        (filterStatus === "long-texts" && isTranslated && getLongestLineLength(translation) >= LONG_TEXT_LINE_THRESHOLD);
      const matchTechnical = 
        filterTechnical === "all" ||
        (filterTechnical === "only" && isTechnical) ||
        (filterTechnical === "exclude" && !isTechnical);
      // BDAT table/column filters
      const labelMatch = e.label.match(/^(.+?)\[(\d+)\]\.(.+)$/);
      const matchTable = filterTable === "all" || (labelMatch && labelMatch[1] === filterTable);
      const matchColumn = filterColumn === "all" || (labelMatch && labelMatch[3] === filterColumn);
      return matchSearch && matchFile && matchCategory && matchStatus && matchTechnical && matchTable && matchColumn && matchRisenOwner && matchRisenItemPrefix && matchRisenSection;
    });
  }, [state, search, filterFile, filterCategory, filterStatus, filterTechnical, filterTable, filterColumn, filterRisenOwner, filterRisenItemPrefix, filterRisenSection, qualityStats.problemKeys, needsImprovement, isTranslationTooShort, isTranslationTooLong, hasStuckChars, isMixedLanguage, pinnedKeys, khbbsUnsupportedKeys, gtaIvUnsupportedKeys, gtaIvNeedsModKeys, platUnsupportedKeys, inazumaUnsupportedFilterKeys, goldenSunUnsupportedFilterKeys, gs2BuildIssueKeys]);

  useEffect(() => { setCurrentPage(0); clearReviewedKeys(); }, [search, filterFile, filterCategory, filterStatus, filterTechnical, filterTable, filterColumn, filterRisenOwner, filterRisenItemPrefix, filterRisenSection]);

  const totalPages = Math.ceil(filteredEntries.length / PAGE_SIZE);
  const paginatedEntries = useMemo(() => {
    const start = currentPage * PAGE_SIZE;
    return filteredEntries.slice(start, start + PAGE_SIZE);
  }, [filteredEntries, currentPage]);


  // === Translation handlers ===
  const lastTagFixToastRef = useRef(0);
  const lastClosingTagToastRef = useRef(0);

  /** Detect closing colon-tags in original that are missing from translation */
  const findMissingClosingTags = (original: string, translation: string): string[] => {
    const closingTagRegex = /\[\s*\/\s*\w+\s*:[^\]]*\]/g;
    const origClosingTags = [...original.matchAll(closingTagRegex)].map(m => m[0]);
    if (origClosingTags.length === 0) return [];
    return origClosingTags.filter(tag => !translation.includes(tag));
  };

  const updateTranslation = (key: string, value: string) => {
    if (!state) return;
    const prev = state.translations[key] || '';
    if (prev !== value) {
      setPreviousTranslations(old => ({ ...old, [key]: prev }));
    }

    // Auto-validate: check for missing/foreign technical tags
    let finalValue = value;
    const entry = state.entries.find(e => `${e.msbtFile}:${e.index}` === key);
    if (entry?.msbtFile.startsWith("crashlands/") && value.trim()) {
      finalValue = repairCrashlandsTags(entry.original, value).text;
      if (!validateCrashlandsTags(entry.original, finalValue).valid) {
        toast({ title: "لم تُحفظ الترجمة: رموز Crashlands مختلفة", description: "أعد الرموز التقنية و# إلى العدد والترتيب الأصليين.", variant: "destructive" });
        return;
      }
    } else if (entry?.msbtFile.startsWith("steinsgate/") && value.trim()) {
      if (!isSteinsGateTranslatable(entry.msbtFile, entry.original)) return;
      finalValue = repairSteinsGateTags(entry.original, value).text;
      if (!validateSteinsGateTags(entry.original, finalValue).valid) {
        toast({ title: "لم تُحفظ الترجمة: وسوم Steins;Gate مختلفة", description: "أعد الوسوم وفواصل الأسطر إلى قيمها وترتيبها الأصلي. لا يمكن تخمين مواضع الوسوم الداخلية.", variant: "destructive" });
        return;
      }
    } else if (entry?.msbtFile.startsWith("ninthdawn/") && value.trim()) {
      finalValue = repairNinthDawnTags(entry.original, value).text;
      if (!validateNinthDawnTags(entry.original, finalValue).valid) {
        toast({ title: "لم تُحفظ الترجمة: رموز 9th Dawn Remake مختلفة", description: "أعد الرموز التقنية ([0]، [c=N]، <b>...) إلى العدد والترتيب الأصليين.", variant: "destructive" });
        return;
      }
    } else if (entry?.msbtFile.startsWith("franbow/") && value.trim()) {
      finalValue = repairFranBowTags(entry.original, value).text;
      if (!validateFranBowTags(entry.original, finalValue).valid) {
        toast({ title: "لم تُحفظ الترجمة: رموز Fran Bow مختلفة", description: "أعد الرموز التقنية إلى العدد والترتيب الأصليين.", variant: "destructive" });
        return;
      }
    } else if (entry?.msbtFile.startsWith("twom/") && value.trim()) {
      finalValue = repairTwomTags(entry.original, value).text;
      const check = validateTwomTags(entry.original, finalValue);
      if (!check.valid) {
        toast({ title: "لم تُحفظ الترجمة: رموز This War of Mine غير سليمة", description: check.reason ?? "أعد الرموز التقنية كما في الأصل.", variant: "destructive" });
        return;
      }
    } else if (entry?.msbtFile.startsWith("gtasa/") && value.trim()) {
      finalValue = repairGtaSaTags(entry.original, value).text;
      if (!validateGtaSaTags(entry.original, finalValue).valid) {
        toast({ title: "لم تُحفظ الترجمة: رموز GTA San Andreas مختلفة", description: "أعد الرموز التقنية (~s~، ~n~، ~1~، ~widget_...~) إلى العدد والترتيب الأصليين.", variant: "destructive" });
        return;
      }
    }
    const isRisenEntry = !!entry && /\.tab$/i.test(entry.msbtFile);
    let risenNeedsReview = false;
    if (isRisenEntry && entry && hasRisenTags(entry.original) && value.trim()) {
      const repaired = restoreRisenTags(entry.original, finalValue);
      finalValue = repaired.text;
      risenNeedsReview = repaired.needsReview;
      if (repaired.changed) {
        const now = Date.now();
        if (now - lastTagFixToastRef.current > 5000) {
          lastTagFixToastRef.current = now;
          toast({
            title: "⚠️ وسم Risen ناقص",
            description: "تم إلحاق الوسم الناقص تلقائياً — راجع الترجمة يدوياً؛ قد يكون الوسم تُرجم بدل الإبقاء عليه.",
            duration: 5000,
          });
        }
      }
    }
    if (entry && !entry.msbtFile.startsWith("steinsgate/") && hasTechnicalTags(entry.original) && value.trim()) {
      // Check for missing closing tags BEFORE auto-fix (to show user what was wrong)
      const missingClosing = findMissingClosingTags(entry.original, value);

      const fixed = restoreTagsLocally(entry.original, value);
      if (fixed !== value) {
        finalValue = fixed;
        // Throttle toast to max once per 5 seconds
        const now = Date.now();

        // Show specific closing-tag warning with fix button
        if (missingClosing.length > 0 && now - lastClosingTagToastRef.current > 5000) {
          lastClosingTagToastRef.current = now;
          toast({
            title: "⚠️ وسوم إغلاق مفقودة",
            description: `تم اكتشاف ${missingClosing.length} وسم إغلاق مفقود (${missingClosing.join('، ')}) وتم إصلاحه تلقائياً`,
            duration: 5000,
          });
        } else if (now - lastTagFixToastRef.current > 5000) {
          lastTagFixToastRef.current = now;
          toast({
            title: "🔧 إصلاح تلقائي للرموز التقنية",
            description: "تم اكتشاف رموز مفقودة أو محرفة وتم إصلاحها تلقائياً",
            duration: 3000,
          });
        }
      }
    }

    // Textareas normalize \r\n to \n on read — restore the entry's original
    // break style so multi-line entries (e.g. Risen documents using \r\n)
    // don't silently drift to \n on manual edits or AI translations.
    if (entry) {
      finalValue = normalizeBreakStyleToSource(entry.original, finalValue);
    }

    if (entry?.msbtFile.startsWith("black2/") && finalValue.trim()) {
      const issue = validateBlack2Translation(entry.original, finalValue);
      if (issue) {
        toast({ title: "رُفض حفظ ترجمة Black 2", description: issue, variant: "destructive" });
        return;
      }
    }
    if (entry?.msbtFile.startsWith("lumentale/") && finalValue.trim()) {
      const validationError = validateLumenTaleTranslation(entry.original, finalValue);
      if (validationError) {
        toast({ title: "⚠️ رُفض حفظ الترجمة", description: `${entry.label}: ${validationError}`, variant: "destructive" });
        setState(prev => {
          if (!prev) return null;
          const lumentaleTokenErrorKeys = new Set(prev.lumentaleTokenErrorKeys);
          lumentaleTokenErrorKeys.add(key);
          return { ...prev, lumentaleTokenErrorKeys };
        });
        return;
      }
    }
    if (entry?.msbtFile.startsWith("gtaiv/") && finalValue.trim()) {
      const dollarRepair = repairGtaIvDollarAmountSequence(entry.original, finalValue);
      if (!dollarRepair.safe) {
        toast({ title: "⚠️ رُفض حفظ الترجمة", description: `${entry.label}: ${dollarRepair.reason || "تغيّر مبلغ دولار محمي"}`, variant: "destructive" });
        return;
      }
      finalValue = dollarRepair.text;
      const tokenCheck = validateGtaIvRuntimeTokenSequence(entry.original, finalValue);
      if (!tokenCheck.valid) {
        toast({ title: "⚠️ رُفض حفظ الترجمة", description: `${entry.label}: ${tokenCheck.reason || "تغيّر رمز GTA IV تقني"}`, variant: "destructive" });
        return;
      }
      const dollarCheck = validateGtaIvDollarAmountSequence(entry.original, finalValue);
      if (!dollarCheck.valid) {
        toast({ title: "⚠️ رُفض حفظ الترجمة", description: `${entry.label}: ${dollarCheck.reason || "تغيّر مبلغ دولار محمي"}`, variant: "destructive" });
        return;
      }
    }

    setState(prev => {
      if (!prev) return null;
      // If the user is re-typing a translation for a previously-cleared row,
      // remove the explicit-clear marker so build emits the new translation.
      const next: EditorState = { ...prev, translations: { ...prev.translations, [key]: finalValue } };
      if (finalValue.trim() && prev.clearedKeys?.has(key)) {
        const newCleared = new Set(prev.clearedKeys);
        newCleared.delete(key);
        next.clearedKeys = newCleared;
      }
      if (isRisenEntry) {
        const reviewKeys = new Set(prev.risenTagReviewKeys);
        if (risenNeedsReview) reviewKeys.add(key); else reviewKeys.delete(key);
        next.risenTagReviewKeys = reviewKeys;
      }
      if (entry?.msbtFile.startsWith("lumentale/")) {
        const lumentaleTokenErrorKeys = new Set(prev.lumentaleTokenErrorKeys);
        lumentaleTokenErrorKeys.delete(key);
        next.lumentaleTokenErrorKeys = lumentaleTokenErrorKeys;
      }
      // Keep build actions in the same event cycle from seeing a stale render
      // after a manual ✓ / Ctrl+Enter commit.
      latestStateRef.current = next;
      return next;
    });

    // Track translation history for versioning
    if (finalValue.trim()) {
      import("@/lib/translation-history").then(m => m.addToHistory(key, finalValue)).catch(() => {});
    }
  };

  const updateTranslationsBatch = useCallback((updates: Record<string, string>) => {
    if (!state) return 0;

    const nextUpdates: Record<string, string> = {};
    const prevTranslationsBatch: Record<string, string> = {};

    for (const [key, value] of Object.entries(updates)) {
      const prev = state.translations[key] || '';
      if (prev === value) continue;
      prevTranslationsBatch[key] = prev;
      nextUpdates[key] = value;
    }

    const changedCount = Object.keys(nextUpdates).length;
    if (changedCount === 0) return 0;

    setPreviousTranslations(old => ({ ...old, ...prevTranslationsBatch }));
    setState(prev => {
      if (!prev) return null;
      const next: EditorState = { ...prev, ...mergeGuardedTranslations(prev, nextUpdates) };
      if (prev.clearedKeys && prev.clearedKeys.size > 0) {
        let mutated = false;
        const newCleared = new Set(prev.clearedKeys);
        for (const [k, v] of Object.entries(nextUpdates)) {
          if (v && v.trim() && newCleared.delete(k)) mutated = true;
        }
        if (mutated) next.clearedKeys = newCleared;
      }
      return next;
    });

    return changedCount;
  }, [state, setState, setPreviousTranslations]);

  /** Applies the preview above in one batch, so one undo puts it all back. */
  const applySteinsGateNormalize = useCallback(() => {
    const { updates } = steinsGateNormalizePreview;
    if (Object.keys(updates).length === 0) return 0;
    return updateTranslationsBatch(updates);
  }, [steinsGateNormalizePreview, updateTranslationsBatch]);

  const handleUndoTranslation = (key: string) => {
    if (previousTranslations[key] !== undefined) {
      setState(prev => prev ? { ...prev, translations: { ...prev.translations, [key]: previousTranslations[key] } } : null);
      setPreviousTranslations(old => { const copy = { ...old }; delete copy[key]; return copy; });
    }
  };

  const translation = useEditorTranslation({
    state, setState, setLastSaved, setTranslateProgress, setPreviousTranslations, updateTranslation,
    filterCategory, activeGlossary, parseGlossaryMap, paginatedEntries, filteredEntries, totalPages, setCurrentPage, userGeminiKey, userDeepSeekKey, userTokenRouterKey, userGmiCloudKey, userCodeCraftKey, userCerebrasKey, translationProvider, myMemoryEmail, addMyMemoryChars, addAiRequest, rebalanceNewlines, npcMaxLines, npcMode, npcSplitCharLimit, aiModel, aiThrottleEnabled, customPromptInstructions, categoryPromptTemplates, aiRoutingMode, aiBatchSize, translationCacheEnabled, legacyCommaSplitEnabled, risenVariant,
  });
  const { translating, translatingSingle, glossarySessionStats, failedEntries, handleTranslateSingle, handleAutoTranslate, handleTranslatePage, handleTranslateAllPages, handleTranslateFromGlossaryOnly, handleStopTranslate, handleRetranslatePage: _handleRetranslatePageRaw, handleRetryFailed, handleFixDamagedTags, pendingPageTranslations, oldPageTranslations, pageTranslationOriginals, showPageCompare, applyPendingTranslations: _applyPendingRaw, discardPendingTranslations, glossaryPreviewEntries, showGlossaryPreview, applyGlossaryPreview, discardGlossaryPreview, lastBatchQuality, cumulativeQuality, resetBatchQuality } = translation;

  const autoPilot = useAutoPilot({
    state, setState, activeGlossary, parseGlossaryMap,
    translationProvider, userGeminiKey, userDeepSeekKey, userTokenRouterKey, userGmiCloudKey, userCodeCraftKey, userCerebrasKey,
    myMemoryEmail, rebalanceNewlines, npcMaxLines, npcMode, aiModel,
    addAiRequest, addMyMemoryChars, qualityStats, filteredEntries,
    customPromptInstructions, aiRoutingMode, risenVariant,
  });

  const handleSmartReviewRef = useRef<(() => void) | null>(null);
  const triggerAutoSmartReview = useCallback(() => {
    if (autoSmartReview) {
      setTimeout(() => {
        handleSmartReviewRef.current?.();
      }, 500);
    }
  }, [autoSmartReview]);

  // Wrap applyPendingTranslations to auto-trigger smart review
  const applyPendingTranslations = useCallback((selectedKeys?: Set<string>) => {
    _applyPendingRaw(selectedKeys);
    triggerAutoSmartReview();
  }, [_applyPendingRaw, triggerAutoSmartReview]);

  // Wrap handleRetranslatePage to auto-trigger smart review after completion
  const handleRetranslatePage = useCallback(async () => {
    await _handleRetranslatePageRaw();
    triggerAutoSmartReview();
  }, [_handleRetranslatePageRaw, triggerAutoSmartReview]);

  /**
   * The repair behind the inline "إصلاح" button under each row.
   *
   * `restoreTagsLocally` reads Xenoblade's bracketed tags. Inazuma Eleven has
   * none: it writes `\n` as two characters and its value slots as `%s`/`%1F`,
   * so that function found nothing to restore and fell back to writing the
   * English original into the row -- which is what this button was reported
   * doing. These rows go to their own repair instead, which either puts the
   * token back where the original kept it or changes nothing.
   */
  const restoreEntryTagsLocally = useCallback((entry: ExtractedEntry, translation: string): string => {
    if (entry.msbtFile.startsWith("inazuma/")) {
      return repairInazumaTags(entry.original, translation).text;
    }
    return restoreTagsLocally(entry.original, translation);
  }, []);

  // === Local (offline) fix for damaged tags — no AI needed ===
  const handleLocalFixDamagedTag = useCallback((entry: ExtractedEntry) => {
    if (!state) return;
    const key = `${entry.msbtFile}:${entry.index}`;
    const translation = state.translations[key] || '';
    if (!translation.trim()) return;
    const fixed = restoreEntryTagsLocally(entry, translation);
    if (fixed !== translation) {
      setPreviousTranslations(old => ({ ...old, [key]: translation }));
      setState(prev => prev ? { ...prev, ...mergeGuardedTranslations(prev, { [key]: fixed }) } : null);
    }
  }, [state, setState, setPreviousTranslations, restoreEntryTagsLocally]);

  const handleLocalFixAllDamagedTags = useCallback((damagedTagKeys: Set<string>) => {
    if (!state || damagedTagKeys.size === 0) return;
    const updates: Record<string, string> = {};
    const prevTrans: Record<string, string> = {};
    for (const entry of state.entries) {
      const key = `${entry.msbtFile}:${entry.index}`;
      if (!damagedTagKeys.has(key)) continue;
      const translation = state.translations[key] || '';
      if (!translation.trim()) continue;
      const fixed = restoreEntryTagsLocally(entry, translation);
      if (fixed !== translation) {
        prevTrans[key] = translation;
        updates[key] = fixed;
      }
    }
    const fixedCount = Object.keys(updates).length;
    if (fixedCount === 0) {
      setLastSaved("لا توجد رموز تالفة يمكن إصلاحها محلياً");
      setTimeout(() => setLastSaved(""), 3000);
      return;
    }
    setPreviousTranslations(old => ({ ...old, ...prevTrans }));
    setState(prev => prev ? { ...prev, ...mergeGuardedTranslations(prev, updates) } : null);
    toast({ title: "✅ تم الإصلاح المحلي", description: `تم استعادة الرموز في ${fixedCount} نص بدون ذكاء اصطناعي` });
    setLastSaved(`✅ تم إصلاح ${fixedCount} نص محلياً`);
    setTimeout(() => setLastSaved(""), 4000);
  }, [state, setState, setPreviousTranslations, setLastSaved, restoreEntryTagsLocally]);

  // Apply tag repairs only for selected keys
  const handleLocalFixSelectedTags = useCallback((selectedKeys: string[]) => {
    if (!state || selectedKeys.length === 0) return;
    const updates: Record<string, string> = {};
    const prevTrans: Record<string, string> = {};
    for (const entry of state.entries) {
      const key = `${entry.msbtFile}:${entry.index}`;
      if (!selectedKeys.includes(key)) continue;
      const translation = state.translations[key] || '';
      if (!translation.trim()) continue;
      const fixed = restoreEntryTagsLocally(entry, translation);
      if (fixed !== translation) {
        prevTrans[key] = translation;
        updates[key] = fixed;
      }
    }
    const fixedCount = Object.keys(updates).length;
    if (fixedCount === 0) return;
    setPreviousTranslations(old => ({ ...old, ...prevTrans }));
    setState(prev => prev ? { ...prev, ...mergeGuardedTranslations(prev, updates) } : null);
    toast({ title: "✅ تم الإصلاح", description: `تم استعادة الرموز في ${fixedCount} نص` });
    setLastSaved(`✅ تم إصلاح ${fixedCount} نص`);
    setTimeout(() => setLastSaved(""), 4000);
  }, [state, setState, setPreviousTranslations, setLastSaved, restoreEntryTagsLocally]);

  // === أداة موحَّدة: إصلاح الرموز التقنية + فواصل الأسطر (محلي، بدون AI) ===
  // منقولة من مشروع Zelda — تستخدم محرّك tag-restore + line-split-quality.
  // 1) فحص أولاً → تقرير قابل للعرض في FixTagsLineBreaksDialog.
  // 2) تطبيق → يحدِّث الترجمات ويسجّل قيم سابقة للتراجع.
  const [restoreReport, setRestoreReport] = useState<RestoreReport | null>(null);

  const handleScanTagsAndLineBreaks = useCallback(() => {
    if (!state) {
      toast({ title: "⚠️ لا توجد بيانات", description: "حمّل ملفاً أولاً", variant: "destructive" });
      return;
    }
    const entriesForScan = state.entries.map(e => ({
      msbtFile: e.msbtFile,
      index: e.index,
      label: e.label,
      original: e.original,
    }));
    const report = scanTranslationsForRestore(entriesForScan, state.translations);
    const gs2Findings = scanGoldenSun2BuildTranslations(state.entries, state.translations);
    if (gs2Findings.length) {
      setSmartReviewFindings(gs2Findings.map(f => ({
        key: f.key, original: f.original, current: f.current,
        type: "inconsistency" as const, issue: f.issue, fix: f.fix,
      })));
      toast({
        title: "⚠️ فحص Golden Sun II وجد " + gs2Findings.length + " مشكلة بناء",
        description: "تظهر النصوص المتأثرة في لوحة المراجعة، ويمكن تطبيق تنظيف الرموز المخفية الزائدة دون تغيير الوسوم الأصلية.",
      });
    }
    setRestoreReport(report.autoFixable === 0 && report.needsReview === 0 && gs2Findings.length ? null : report);
    if (report.autoFixable === 0 && report.needsReview === 0 && gs2Findings.length === 0) {
      toast({
        title: "✅ كلّ الترجمات سليمة",
        description: `تمّ فحص ${report.scanned} ترجمة — لا توجد رموز مفقودة ولا فواصل أسطر ناقصة.`,
      });
    }
  }, [state]);

  const handleApplyTagsAndLineBreaksFix = useCallback(() => {
    if (!state || !restoreReport) return;
    const entriesForFix = state.entries.map(e => ({
      msbtFile: e.msbtFile,
      index: e.index,
      original: e.original,
    }));
    const { updates, previous } = buildRestoreUpdates(entriesForFix, state.translations);
    const count = Object.keys(updates).length;
    if (count === 0) {
      setRestoreReport(null);
      toast({ title: "✅ لا تغييرات", description: "لا توجد ترجمات بحاجة إلى إصلاح." });
      return;
    }
    setPreviousTranslations(old => ({ ...old, ...previous }));
    setState(prev => prev ? { ...prev, ...mergeGuardedTranslations(prev, updates) } : null);
    setRestoreReport(null);
    toast({
      title: "✅ تمّ الإصلاح",
      description: `استُعيدت الرموز/فواصل الأسطر في ${count} ترجمة.`,
    });
    setLastSaved(`✅ تمّ إصلاح ${count} ترجمة`);
    setTimeout(() => setLastSaved(""), 4000);
  }, [state, restoreReport, setState, setPreviousTranslations, setLastSaved]);

  const handleApplySmartTagReorder = useCallback(() => {
    if (!state || !restoreReport) return;
    const entriesForFix = state.entries.map(e => ({
      msbtFile: e.msbtFile,
      index: e.index,
      original: e.original,
    }));
    const { updates, previous } = buildSmartReorderUpdates(entriesForFix, state.translations);
    const count = Object.keys(updates).length;
    if (count === 0) {
      toast({ title: "ℹ️ لا تغييرات", description: "لا توجد ترجمات قابلة لإعادة ترتيب الرموز تلقائياً." });
      return;
    }
    setPreviousTranslations(old => ({ ...old, ...previous }));
    setState(prev => prev ? { ...prev, ...mergeGuardedTranslations(prev, updates) } : null);
    // أعد الفحص ليتحدّث التقرير ويختفي ما تم إصلاحه من «للمراجعة».
    const entriesForScan = state.entries.map(e => ({
      msbtFile: e.msbtFile,
      index: e.index,
      label: e.label,
      original: e.original,
    }));
    const updatedTranslations = { ...state.translations, ...updates };
    const newReport = scanTranslationsForRestore(entriesForScan, updatedTranslations);
    setRestoreReport(newReport);
    toast({
      title: "✅ تمّ الإصلاح الذكيّ",
      description: `أُعيد ترتيب الرموز في ${count} ترجمة.`,
    });
    setLastSaved(`✅ تمّ الإصلاح الذكيّ لـ ${count} ترجمة`);
    setTimeout(() => setLastSaved(""), 4000);
  }, [state, restoreReport, setState, setPreviousTranslations, setLastSaved]);

  const dismissRestoreReport = useCallback(() => setRestoreReport(null), []);

  // === Accept/Reject fuzzy match handlers ===
  const handleAcceptFuzzy = useCallback((key: string) => {
    if (!state?.fuzzyScores?.[key]) return;
    const newScores = { ...state.fuzzyScores };
    delete newScores[key];
    setState(prev => prev ? { ...prev, fuzzyScores: newScores } : null);
    toast({ title: "✅ تم القبول", description: "تم اعتماد الترجمة المستوردة" });
  }, [state, setState]);

  const handleRejectFuzzy = useCallback((key: string) => {
    if (!state?.fuzzyScores?.[key]) return;
    const newScores = { ...state.fuzzyScores };
    delete newScores[key];
    const newTranslations = { ...state.translations };
    setPreviousTranslations(old => ({ ...old, [key]: newTranslations[key] || '' }));
    delete newTranslations[key];
    setState(prev => prev ? { ...prev, fuzzyScores: newScores, translations: newTranslations } : null);
    toast({ title: "❌ تم الرفض", description: "تم حذف الترجمة المستوردة" });
  }, [state, setState, setPreviousTranslations]);

  const handleAcceptAllFuzzy = useCallback(() => {
    if (!state?.fuzzyScores || Object.keys(state.fuzzyScores).length === 0) return;
    const count = Object.keys(state.fuzzyScores).length;
    setState(prev => prev ? { ...prev, fuzzyScores: {} } : null);
    toast({ title: "✅ تم قبول الكل", description: `تم اعتماد ${count} ترجمة مستوردة` });
  }, [state, setState]);

  const handleRejectAllFuzzy = useCallback(() => {
    if (!state?.fuzzyScores || Object.keys(state.fuzzyScores).length === 0) return;
    const keys = Object.keys(state.fuzzyScores);
    const newTranslations = { ...state.translations };
    const prev: Record<string, string> = {};
    for (const key of keys) {
      prev[key] = newTranslations[key] || '';
      delete newTranslations[key];
    }
    setPreviousTranslations(old => ({ ...old, ...prev }));
    setState(s => s ? { ...s, fuzzyScores: {}, translations: newTranslations } : null);
    toast({ title: "❌ تم رفض الكل", description: `تم حذف ${keys.length} ترجمة مستوردة` });
  }, [state, setState, setPreviousTranslations]);

  // === Redistribute tags at word boundaries for already-fixed translations ===
  const handleRedistributeTags = useCallback(() => {
    if (!state) return;
    const charRegexG = /[\uFFF9-\uFFFC\uE000-\uF8FF]/g;
    const updates: Record<string, string> = {};
    const prevTrans: Record<string, string> = {};
    for (const entry of state.entries) {
      if (!hasTechnicalTags(entry.original)) continue;
      const key = `${entry.msbtFile}:${entry.index}`;
      const trans = state.translations[key] || '';
      if (!trans.trim()) continue;
      // Strip ALL tags from translation first, then let restoreTagsLocally
      // reinsert them at correct word boundaries from scratch
      const strippedTrans = trans.replace(charRegexG, '');
      if (!strippedTrans.trim()) continue;
      const fixed = restoreTagsLocally(entry.original, strippedTrans);
      if (fixed !== trans) {
        prevTrans[key] = trans;
        updates[key] = fixed;
      }
    }
    const count = Object.keys(updates).length;
    if (count === 0) {
      toast({ title: "ℹ️ لا تغيير", description: "جميع الرموز موزعة بشكل صحيح بالفعل" });
      return;
    }
    setPreviousTranslations(old => ({ ...old, ...prevTrans }));
    setState(prev => prev ? { ...prev, ...mergeGuardedTranslations(prev, updates) } : null);
    toast({ title: "✅ تم إعادة التوزيع", description: `تم إعادة توزيع الرموز في ${count} نص عند حدود الكلمات` });
    setLastSaved(`✅ إعادة توزيع ${count} نص`);
    setTimeout(() => setLastSaved(""), 4000);
  }, [state, setState, setPreviousTranslations, setLastSaved]);


  // === File IO (extracted to useEditorFileIO) ===
  const filterStatusLabels: Record<string, string> = {
    'translated': 'مترجم', 'untranslated': 'غير مترجم', 'problems': 'مشاكل',
    'needs-improve': 'تحتاج تحسين', 'too-short': 'قصيرة', 'too-long': 'طويلة',
    'stuck-chars': 'أحرف ملتصقة', 'mixed-lang': 'مختلط', 'has-tags': 'أوسمة', 'no-tags': 'بدون أوسمة',
    'damaged-tags': 'أوسمة تالفة', 'fuzzy': 'غامض', 'byte-overflow': 'تجاوز', 'khbbs-unsupported': 'رموز CTD غير مدعومة',
    'plat-unsupported': 'حروف بلا خانة في الخط',
    'steinsgate-unsupported': 'حروف بلا خانة في الخط',
    'inazuma-unsupported': 'حروف بلا خانة في الخط',
    'goldensun-unsupported': 'حروف بلا خانة في الخط',
    'crashlands-chinese': 'نصوص صينية',
    'uppercase': 'أحرف إنجليزية كبيرة',
    'has-newlines': 'أسطر متعددة',
  };
  const filterLabel = filterCategory.length > 0 ? filterCategory.join('+')
    : filterFile !== "all" ? filterFile
    : filterStatus !== "all" ? (filterStatusLabels[filterStatus] || filterStatus)
    : filterTechnical !== "all" ? filterTechnical
    : search.trim().length > 0 ? `بحث: ${search.trim()}`
    : filterTable !== "all" ? filterTable
    : filterColumn !== "all" ? filterColumn
    : pinnedKeys !== null ? "مثبّتة"
    : "";

  // === Clear translations (with undo) ===
  const isFilterActive = hasActiveEditorScope({
    search,
    filterFile,
    filterCategory,
    filterStatus,
    filterTechnical,
    filterTable,
    filterColumn,
    pinnedKeys,
  });
  const [clearUndoBackup, setClearUndoBackup] = useState<Record<string, string> | null>(null);
  const clearUndoTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const handleClearTranslations = useCallback((scope: 'all' | 'filtered') => {
    if (!state) return;
    // Save backup for undo
    const backup = { ...state.translations };
    setClearUndoBackup(backup);
    // Clear previous undo timer
    if (clearUndoTimerRef.current) clearTimeout(clearUndoTimerRef.current);
    clearUndoTimerRef.current = setTimeout(() => setClearUndoBackup(null), 15000);

    // Compute the next state first so we can both apply it AND flush it to
    // IDB synchronously. The standard autosave is debounced 1.5s — if the
    // user refreshes the page faster than that, the clear would be lost and
    // detectPreTranslated would silently re-inject baked-in Arabic from
    // entry.original. Persisting immediately closes that window.
    let nextState: EditorState | null = null;
    let toastMsg = "";
    if (scope === 'all') {
      const allCleared = new Set<string>(state.entries.map(e => `${e.msbtFile}:${e.index}`));
      nextState = { ...state, translations: {}, clearedKeys: allCleared };
      toastMsg = `🗑️ تم مسح جميع الترجمات (${Object.keys(state.translations).length})`;
    } else {
      const keysToRemove = new Set(filteredEntries.map(e => `${e.msbtFile}:${e.index}`));
      const newTranslations = { ...state.translations };
      const newCleared = new Set<string>(state.clearedKeys || []);
      let removed = 0;
      for (const key of keysToRemove) {
        if (newTranslations[key]?.trim()) {
          delete newTranslations[key];
          removed++;
        }
        // Always mark the filtered row as explicitly cleared, even if its
        // translation was already empty in state — the row may still hold
        // baked-in Arabic in the source BDAT that we must NOT keep.
        newCleared.add(key);
      }
      nextState = { ...state, translations: newTranslations, clearedKeys: newCleared };
      toastMsg = `🗑️ تم مسح ${removed} ترجمة (${filterLabel || 'القسم المحدد'})`;
    }
    setState(nextState);
    setLastSaved(toastMsg);
    // Cancel any pending debounced autosave and persist immediately.
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = undefined;
    }
    void saveToIDB(nextState);
    setTimeout(() => setLastSaved(""), 4000);
  }, [state, filteredEntries, filterLabel, saveToIDB]);

  const handleUndoClear = useCallback(() => {
    if (!clearUndoBackup) return;
    // Restoring translations also cancels the "explicit clear" markers for
    // any keys whose translations are back, so the build behaves normally.
    setState(prev => {
      if (!prev) return null;
      const restored = clearUndoBackup;
      const newCleared = new Set<string>(prev.clearedKeys || []);
      for (const [k, v] of Object.entries(restored)) {
        if (v && v.trim()) newCleared.delete(k);
      }
      return { ...prev, translations: restored, clearedKeys: newCleared };
    });
    setClearUndoBackup(null);
    if (clearUndoTimerRef.current) clearTimeout(clearUndoTimerRef.current);
    setLastSaved("↩️ تم التراجع عن المسح واستعادة الترجمات ✅");
    setTimeout(() => setLastSaved(""), 4000);
  }, [clearUndoBackup]);

  const fileIO = useEditorFileIO({ state, setState, setLastSaved, filteredEntries, filterLabel });
  const { normalizeArabicPresentationForms } = fileIO;
  // Wire post-build auto-export
  useEffect(() => { onBuildSuccessRef.current = fileIO.handleExportTranslations; }, [fileIO.handleExportTranslations]);

  // === Review (extracted to useEditorReview) ===
  const review = useEditorReview({
    state, setState, setTranslateProgress, setLastSaved, setPreviousTranslations,
    filteredEntries, activeGlossary, aiModel, translationProvider, userGeminiKey, userDeepSeekKey, userTokenRouterKey, userCodeCraftKey, aiRoutingMode, risenVariant,
    setReviewing, setReviewResults, setSuggestingShort, setShortSuggestions,
    setImprovingTranslations, setImproveResults, setFixingMixed,
    setCheckingConsistency, setConsistencyResults,
    setSmartReviewing, setSmartReviewFindings,
    setEnhancingTranslations, setEnhanceResults,
    setAdvancedAnalyzing, setAdvancedAnalysisTab,
    setLiteralResults, setStyleResults, setConsistencyCheckResult, setAlternativeResults, setFullAnalysisResults,
    advancedAnalysisCancelRef,
    setAutoCorrectResults, setAutoCorrectApplied, setAutoCorrectProgress, autoCorrectAbortRef,
    setWeakTranslations, setDetectingWeak, setDetectWeakProgress, detectWeakAbortRef,
    reviewedKeysRef, addReviewedKeys,
    reviewResults, shortSuggestions, improveResults, consistencyResults, smartReviewFindings,
    enhanceResults, literalResults, styleResults, alternativeResults, fullAnalysisResults, weakTranslations,
    isMixedLanguage,
  });
  const {
    handleReviewTranslations, handleSuggestShorterTranslations, handleApplyShorterTranslation, handleApplyAllShorterTranslations,
    handleFixAllStuckCharacters, handleFixMixedLanguage,
    handleSmartReview, handleApplySmartFix, handleApplyAllSmartFixes, handleDismissSmartFinding,
    handleGrammarCheck, handleContextReview,
    handleAutoCorrect, handleStopAutoCorrect,
    handleDetectWeak, handleStopDetectWeak, handleApplyWeakFix, handleApplyAllWeakFixes,
    handleContextRetranslate,
    handleEnhanceTranslations, handleApplyEnhanceSuggestion, handleApplyAllEnhanceSuggestions, handleCloseEnhanceResults,
    handleAdvancedAnalysis, handleApplyAdvancedSuggestion, handleApplyAllAdvanced, handleStopAdvancedAnalysis, handleCloseAdvancedPanel,
    handleImproveTranslations, handleApplyImprovement, handleApplyAllImprovements, handleImproveSingleTranslation,
    handleCheckConsistency, handleApplyConsistencyFix, handleApplyAllConsistencyFixes,
  } = review;

  // === Cleanup (extracted to useEditorCleanup) ===
  const cleanup = useEditorCleanup({
    state, setState, setLastSaved, setPreviousTranslations,
    filteredEntries, isFilterActive,
    npcSplitCharLimit, npcMode, npcMaxLines, newlineSplitCharLimit,
    setDiacriticsCleanResults, setNewlineCleanResults, setMirrorCharsResults,
    setTagBracketFixResults, setArabicTextFixResults, setNewlineSplitResults,
    setNpcSplitResults, setLineSyncResults, setUnifiedSplitResults,
    diacriticsCleanResults, newlineCleanResults, mirrorCharsResults,
    tagBracketFixResults, arabicTextFixResults, newlineSplitResults,
    npcSplitResults, lineSyncResults, unifiedSplitResults,
  });
  const {
    handleScanDiacritics, handleApplyDiacriticsClean, handleRejectDiacriticsClean, handleApplyAllDiacriticsCleans, handleRemoveAllDiacritics,
    handleScanNewlines, handleApplyNewlineClean, handleRejectNewlineClean, handleApplyAllNewlineCleans,
    handleScanNewlineSplit, handleApplyNewlineSplit, handleRejectNewlineSplit, handleApplyAllNewlineSplits, handleSplitSingleEntry,
    handleScanNpcSplit, handleApplyNpcSplit, handleRejectNpcSplit, handleApplyAllNpcSplits, npcAffectedCount,
    handleScanLineSync, handleApplyLineSync, handleRejectLineSync, handleApplyAllLineSyncs, lineSyncAffectedCount,
    handleScanAllSplits, handleApplyUnifiedSplit, handleRejectUnifiedSplit, handleApplyAllUnifiedSplits,
    handleFontTest, handleFlattenAllNewlines,
    handleScanMirrorChars, handleApplyMirrorCharsClean, handleRejectMirrorCharsClean, handleApplyAllMirrorCharsCleans,
    handleScanTagBrackets, handleApplyTagBracketFix, handleRejectTagBracketFix, handleApplyAllTagBracketFixes,
    handleScanArabicTextFixes, handleApplyArabicTextFix, handleRejectArabicTextFix, handleApplyAllArabicTextFixes, handleScanLonelyLam,
  } = cleanup;






  // === Glossary Compliance Check ===
  const handleGlossaryCompliance = useCallback(() => {
    if (!state || !activeGlossary) {
      toast({ title: "⚠️ لا يوجد قاموس محمّل", description: "حمّل القاموس الشامل أولاً" });
      return;
    }
    setCheckingGlossaryCompliance(true);
    setGlossaryComplianceResults(null);
    setTranslateProgress("جاري فحص التزام القاموس...");

    // Run async to not block UI
    setTimeout(() => {
      try {
        const glossaryMap = parseGlossaryMap(activeGlossary);
        if (glossaryMap.size === 0) {
          setTranslateProgress("⚠️ القاموس فارغ");
          setTimeout(() => setTranslateProgress(""), 3000);
          setCheckingGlossaryCompliance(false);
          return;
        }

        // Sort terms by length (longest first) for greedy matching
        const sortedTerms = Array.from(glossaryMap.entries())
          .filter(([eng]) => eng.length >= 2)
          .sort((a, b) => b[0].length - a[0].length);

        // Pre-compile term regexes once instead of N×M times inside the entry loop
        const sortedTermsWithRe = sortedTerms.map(([engLower, arabic]) => ({
          engLower,
          arabic,
          termRe: new RegExp(`\\b${engLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:'s)?\\b`, 'i'),
        }));

        const violations: import("@/components/editor/GlossaryCompliancePanel").GlossaryViolation[] = [];

        for (const entry of state.entries) {
          const key = `${entry.msbtFile}:${entry.index}`;
          const translation = state.translations[key];
          if (!translation?.trim()) continue;

          const originalLower = entry.original.toLowerCase();
          const entryViolations: { englishTerm: string; expectedArabic: string; foundFragment: string }[] = [];

          for (const { engLower, arabic, termRe } of sortedTermsWithRe) {
            // Check if the English term exists in the original
            if (!termRe.test(originalLower)) continue;

            // Check if the expected Arabic translation exists in the translation
            if (translation.includes(arabic)) continue;

            // Term found in English but correct Arabic not in translation — violation
            entryViolations.push({
              englishTerm: engLower,
              expectedArabic: arabic,
              foundFragment: "", // We'll try to detect wrong translations below
            });
          }

          if (entryViolations.length === 0) continue;

          // Build corrected translation by replacing wrong terms
          let corrected = translation;
          for (const viol of entryViolations) {
            // Try to find other Arabic translations of this term in the text
            // by checking if any other glossary entry's Arabic appears that shouldn't
            // Simple approach: just ensure the expected term is present
            // We can't easily detect the "wrong" fragment without more context,
            // so we'll just flag it
          }

          // Build a corrected version by doing term replacement in original-order
          corrected = translation;
          for (const viol of entryViolations) {
            // If we can find the English term left untranslated in Arabic text
            const engInArabic = new RegExp(`\\b${viol.englishTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
            if (engInArabic.test(corrected)) {
              viol.foundFragment = corrected.match(engInArabic)?.[0] || "";
              corrected = corrected.replace(engInArabic, viol.expectedArabic);
            }
          }

          violations.push({
            key,
            original: entry.original,
            translation,
            violations: entryViolations,
            corrected,
          });
        }

        if (violations.length === 0) {
          setTranslateProgress("✅ جميع الترجمات متوافقة مع القاموس!");
        } else {
          setTranslateProgress(`📖 تم اكتشاف ${violations.length} ترجمة تخالف القاموس`);
          setGlossaryComplianceResults(violations);
        }
        setTimeout(() => setTranslateProgress(""), 4000);
      } catch (err) {
        setTranslateProgress(`❌ خطأ: ${err instanceof Error ? err.message : 'غير معروف'}`);
        setTimeout(() => setTranslateProgress(""), 4000);
      } finally {
        setCheckingGlossaryCompliance(false);
      }
    }, 50);
  }, [state, activeGlossary, parseGlossaryMap, setTranslateProgress]);

  const handleApplyGlossaryFix = useCallback((index: number) => {
    if (!glossaryComplianceResults || !state) return;
    const v = glossaryComplianceResults[index];
    if (!v) return;
    setState(prev => prev ? { ...prev, ...mergeGuardedTranslations(prev, { [v.key]: v.corrected }) } : null);
    setGlossaryComplianceResults(prev => prev ? prev.filter((_, i) => i !== index) : null);
    setLastSaved(`✅ تم تصحيح ترجمة وفق القاموس`);
    setTimeout(() => setLastSaved(""), 3000);
  }, [glossaryComplianceResults, state]);

  const handleApplyAllGlossaryFixes = useCallback(() => {
    if (!glossaryComplianceResults || !state) return;
    const updates: Record<string, string> = {};
    for (const v of glossaryComplianceResults) {
      updates[v.key] = v.corrected;
    }
    setState(prev => prev ? { ...prev, ...mergeGuardedTranslations(prev, updates) } : null);
    setGlossaryComplianceResults(null);
    setLastSaved(`✅ تم تصحيح ${glossaryComplianceResults.length} ترجمة وفق القاموس`);
    setTimeout(() => setLastSaved(""), 3000);
  }, [glossaryComplianceResults, state]);

  // === Cloud save/load ===
  const handleCloudSave = async () => {
    if (!state || !user) return;
    setCloudSyncing(true); setCloudStatus("جاري الحفظ في السحابة...");
    try {
      const translated = Object.values(state.translations).filter(v => v.trim() !== '').length;
      const { data: existing } = await supabase.from('translation_projects').select('id').eq('user_id', user.id).order('updated_at', { ascending: false }).limit(1);
      if (existing && existing.length > 0) {
        await supabase.from('translation_projects').update({ translations: state.translations, entry_count: state.entries.length, translated_count: translated }).eq('id', existing[0].id);
      } else {
        await supabase.from('translation_projects').insert({ user_id: user.id, translations: state.translations, entry_count: state.entries.length, translated_count: translated });
      }
      setCloudStatus("☁️ تم الحفظ في السحابة بنجاح!");
    } catch (err) { setCloudStatus(`❌ ${err instanceof Error ? err.message : 'خطأ في الحفظ'}`); }
    finally { setCloudSyncing(false); setTimeout(() => setCloudStatus(""), 4000); }
  };

  const handleCloudLoad = async () => {
    if (!user) return;
    setCloudSyncing(true); setCloudStatus("جاري التحميل من السحابة...");
    try {
      const { data, error } = await supabase.from('translation_projects').select('translations').eq('user_id', user.id).order('updated_at', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      if (!data) { setCloudStatus("لا توجد ترجمات محفوظة في السحابة"); setTimeout(() => setCloudStatus(""), 3000); return; }
      const cloudTranslations = data.translations as Record<string, string>;
      setState(prev => { if (!prev) return null; return { ...prev, ...mergeGuardedTranslations(prev, cloudTranslations) }; });
      setCloudStatus(`☁️ تم تحميل ${Object.keys(cloudTranslations).length} ترجمة من السحابة`);
    } catch (err) { setCloudStatus(`❌ ${err instanceof Error ? err.message : 'خطأ في التحميل'}`); }
    finally { setCloudSyncing(false); setTimeout(() => setCloudStatus(""), 4000); }
  };

  const loadDemoBdatData = useCallback(() => {
    const tableData: { table: string; cols: string[]; rows: number; texts: Record<string, string[]> }[] = [
      { table: "MNU_Msg", cols: ["Label", "Help"], rows: 12, texts: {
        Label: ["Confirm", "Cancel", "OK", "Back", "Next", "Save", "Load", "Options", "Quit", "Resume", "Retry", "Settings"],
        Help: ["Press A to confirm.", "Press B to cancel.", "Select an option.", "Open the menu.", "Change settings."],
      }},
      { table: "CHR_Dr", cols: ["Name", "Title", "Description"], rows: 10, texts: {
        Name: ["Noah", "Mio", "Eunie", "Taion", "Lanz", "Sena", "Riku", "Manana", "Ashera", "Zeon"],
        Title: ["Off-Seer of Keves", "Off-Seer of Agnus", "Healer of Colony 9", "Tactician of Agnus", "Defender of Colony 9"],
        Description: ["A soldier from Keves who plays the flute.", "A soldier from Agnus who plays the flute.", "Noah's childhood friend."],
      }},
      { table: "BTL_Arts", cols: ["Name", "Description"], rows: 15, texts: {
        Name: ["Sword Strike", "Air Slash", "Edge Thrust", "Shadow Eye", "Starfall", "Ground Beat", "Mega Spinning Edge", "Wide Slash", "Power Smash", "Butterfly Blade"],
        Description: ["A basic attack dealing physical damage.", "A wide-range slash hitting multiple enemies.", "An accurate thrust with high critical rate."],
      }},
      { table: "ENE_Monster", cols: ["Name", "Location"], rows: 8, texts: {
        Name: ["Territorial Rotbart", "Gogol", "Krabble", "Bunnit", "Feris", "Tirkin", "Sauros", "Igna"],
        Location: ["Aetia Region", "Fornis Region", "Pentelas Region", "Cadensia Region"],
      }},
      { table: "ITM_Equipment", cols: ["Name", "Effect"], rows: 10, texts: {
        Name: ["Steel Blade", "Silver Shield", "Power Ring", "Speed Boots", "Guard Crest", "Attack Charm", "HP Bangle", "Evasion Gem", "Critical Scope", "Auto-Heal Ring"],
        Effect: ["Increases attack power by 10%.", "Reduces damage taken by 15%.", "Boosts movement speed.", "Restores HP gradually."],
      }},
      { table: "QST_MainStory", cols: ["Title", "Objective"], rows: 8, texts: {
        Title: ["The Vanishing Flame", "Path to Swordmarch", "Colony 4 Liberation", "The Cloudkeep", "Origin", "The Last Chapter", "Bonds of Friendship", "A New Future"],
        Objective: ["Head to the battlefield.", "Defeat the enemy commander.", "Liberate Colony 4.", "Reach the top of Cloudkeep."],
      }},
      { table: "FLD_MapList", cols: ["Name", "Region"], rows: 8, texts: {
        Name: ["Colony 9", "Millick Meadows", "Alfeto Valley", "Great Cotte Falls", "Maktha Wildwood", "Erythia Sea", "Keves Castle", "Origin"],
        Region: ["Aetia Region", "Fornis Region", "Pentelas Region", "Cadensia Region"],
      }},
      { table: "SKL_Skill", cols: ["Name", "Description"], rows: 8, texts: {
        Name: ["HP Up", "Strength Up", "Agility Up", "Critical Up", "Ether Defense Up", "Arts Heal", "Power Charge", "Quick Step"],
        Description: ["Increases max HP by 10%.", "Increases physical attack.", "Increases agility.", "Increases critical hit rate."],
      }},
      { table: "GEM_Gem", cols: ["Name", "Effect"], rows: 6, texts: {
        Name: ["Steel Protection", "Steady Striker", "Swelling Scourge", "Disperse Bloodlust", "Lifebearer", "Ultimate Counter"],
        Effect: ["Reduces damage taken.", "Increases auto-attack speed.", "Boosts damage over time.", "Distributes aggro."],
      }},
      { table: "JOB_Class", cols: ["Name", "Role", "Description"], rows: 6, texts: {
        Name: ["Swordfighter", "Zephyr", "Medic Gunner", "Tactician", "Heavy Guard", "Martial Artist"],
        Role: ["Attacker", "Defender", "Healer", "Attacker", "Defender", "Attacker"],
        Description: ["A balanced attacker class.", "An agile defender class.", "A healing specialist.", "A tactical support class."],
      }},
      { table: "TIP_Tutorial", cols: ["Title", "Content"], rows: 6, texts: {
        Title: ["Basic Controls", "Combat Basics", "Chain Attacks", "Interlinks", "Gem Crafting", "Class Change"],
        Content: ["Use the left stick to move.", "Press A to auto-attack.", "Fill the chain gauge to unleash.", "Press up on D-pad to interlink."],
      }},
      { table: "MSG_NpcTalk", cols: ["Speaker", "Dialogue"], rows: 10, texts: {
        Speaker: ["Village Elder", "Merchant", "Guard", "Child", "Traveler", "Blacksmith", "Innkeeper", "Scholar", "Farmer", "Soldier"],
        Dialogue: ["Welcome, traveler.", "Care to see my wares?", "Halt! State your business.", "Wanna play?", "The road ahead is dangerous."],
      }},
      // Column-name categorization test entries (generic table prefixes)
      { table: "RSC_Data", cols: ["WindowTitle", "BtnLabel"], rows: 3, texts: {
        WindowTitle: ["Inventory Window", "Status Window", "Map Window"],
        BtnLabel: ["Open", "Close", "Toggle"],
      }},
      { table: "DAT_Info", cols: ["TaskSummary", "QuestPurpose"], rows: 3, texts: {
        TaskSummary: ["Defeat 5 monsters", "Collect 3 herbs", "Escort the NPC"],
        QuestPurpose: ["Help the colony", "Gather supplies", "Defend the camp"],
      }},
      { table: "WLD_Geo", cols: ["LandmarkName", "ColonyArea"], rows: 3, texts: {
        LandmarkName: ["Great Cotte Falls", "Alfeto Valley", "Maktha Wildwood"],
        ColonyArea: ["Colony 9 Area", "Colony 4 Area", "Colony Gamma Area"],
      }},
      { table: "CFG_Option", cols: ["VoiceSetting", "DisplayMode"], rows: 3, texts: {
        VoiceSetting: ["Japanese Voice", "English Voice", "No Voice"],
        DisplayMode: ["Full Screen", "Windowed", "Borderless"],
      }},
    ];
    const entries: ExtractedEntry[] = [];
    let idx = 0;
    for (const { table, cols, rows, texts } of tableData) {
      for (let row = 0; row < rows; row++) {
        for (const col of cols) {
          const t = texts[col] || ["Sample text"];
          entries.push({ msbtFile: "bdat", index: idx++, label: `${table}[${row}].${col}`, original: t[row % t.length], maxBytes: 0 });
        }
      }
    }
    setState({ entries, translations: {}, protectedEntries: new Set(), technicalBypass: new Set() });
    setLastSaved("✅ تم تحميل بيانات BDAT تجريبية");
    setTimeout(() => setLastSaved(""), 3000);
  }, []);

  const handleBulkReplace = useCallback((replacements: Record<string, string>) => {
    if (!state) return;
    const prev: Record<string, string> = {};
    for (const key of Object.keys(replacements)) {
      prev[key] = state.translations[key] || '';
    }
    setPreviousTranslations(p => ({ ...p, ...prev }));
    setState(s => s ? { ...s, ...mergeGuardedTranslations(s, replacements) } : null);
    setLastSaved(`✅ تم استبدال ${Object.keys(replacements).length} نص`);
    setTimeout(() => setLastSaved(""), 3000);
  }, [state]);

  const handleRestoreOriginals = useCallback(async () => {
    if (!state) return;
    const { idbGet } = await import("@/lib/idb-storage");
    const savedOriginals = await idbGet<Record<string, string>>("originalTexts");
    if (!savedOriginals) return;
    setPreviousTranslations({ ...state.translations });
    setState(prev => prev ? { ...prev, ...mergeGuardedTranslations(prev, savedOriginals) } : null);
    setHasStoredOriginals(false);
    toast({ title: "✅ تم استعادة النصوص الأصلية" });
  }, [state]);

  const handleTogglePin = useCallback(() => {
    if (isSearchPinned) {
      setPinnedKeys(null);
      setIsSearchPinned(false);
    } else {
      const keys = new Set(filteredEntries.map(e => `${e.msbtFile}:${e.index}`));
      setPinnedKeys(keys);
      setIsSearchPinned(true);
    }
  }, [isSearchPinned, filteredEntries]);

  return {
    // State
    state, search, filterFile, filterCategory, filterStatus, filterTechnical, filterTable, filterColumn, showFindReplace,
    filterRisenOwner, filterRisenItemPrefix, filterRisenSection, risenVariant,
    pendingRecovery, handleRecoverSession, handleStartFresh,
    hasStoredOriginals, originalsDetectedAsPreviousBuild,
    building, buildProgress, dismissBuildProgress, translating, translateProgress,
    pendingPageTranslations, oldPageTranslations, pageTranslationOriginals, showPageCompare,
    lastSaved, cloudSyncing, cloudStatus,
    reviewing, reviewResults, glossarySessionStats,
    suggestingShort, shortSuggestions,
    quickReviewMode, quickReviewIndex,
    showQualityStats, translatingSingle,
    previousTranslations, currentPage,
    showRetranslateConfirm,
    applyingArabic, improvingTranslations, improveResults,
    fixingMixed, filtersOpen, buildStats, buildPreview, showBuildConfirm, bdatFileStats, safetyRepairs, showSafetyReport, setShowSafetyReport,
    checkingConsistency, consistencyResults,
    scanningSentences, newlineCleanResults, diacriticsCleanResults, mirrorCharsResults, tagBracketFixResults, newlineSplitResults, npcSplitResults, lineSyncResults, unifiedSplitResults, arabicTextFixResults,
    smartReviewing, smartReviewFindings,
    enhanceResults, enhancingTranslations,
    // Advanced Analysis
    advancedAnalysisTab, literalResults, styleResults, consistencyCheckResult, alternativeResults, fullAnalysisResults, advancedAnalyzing,
    glossaryComplianceResults, checkingGlossaryCompliance,
    isSearchPinned, pinnedKeys, setPinnedKeys, setIsSearchPinned,
    categoryProgress, qualityStats, needsImproveCount, translatedCount, tagsCount, fuzzyCount, byteOverflowCount, khbbsUnsupportedCount, khbbsUnsupportedCharacters: khbbsUnsupportedReport.characters, gtaIvUnsupportedCount, gtaIvUnsupportedCharacters: gtaIvUnsupportedReport.characters, gtaIvNeedsModCount,
    platUnsupportedCount, platUnsupportedCharacters: platUnsupportedReport.characters,
    steinsGateUnsupportedCount, steinsGateUnsupportedCharacters: steinsGateUnsupportedReport.characters,
    inazumaUnsupportedCount, inazumaUnsupportedCharacters: inazumaUnsupportedReport.characters,
    goldenSunUnsupportedCount, goldenSunUnsupportedCharacters: goldenSunUnsupportedReport.characters,
    crashlandsChineseCount,
    steinsGateNormalizeReplacements: steinsGateNormalizePreview.replacements,
    steinsGateNormalizeRows: steinsGateNormalizePreview.rows, applySteinsGateNormalize,
    unsupportedCharFilter, setUnsupportedCharFilter, multiLineCount, newlinesCount, npcAffectedCount, lineSyncAffectedCount,
    deepDiagnosticCounts,
    bdatTableNames, bdatColumnNames, bdatTableCounts, bdatColumnCounts,
    ...glossary,
    msbtFiles, filteredEntries, paginatedEntries, totalPages,
    user,

    // Setters
    setSearch, setFilterFile, setFilterCategory, setFilterStatus, setFilterTechnical, setFilterTable, setFilterColumn, resetWorkspace,
    setFilterRisenOwner, setFilterRisenItemPrefix, setFilterRisenSection,
    setFiltersOpen, setShowQualityStats, setQuickReviewMode, setQuickReviewIndex, setShowFindReplace,
    setCurrentPage, setShowRetranslateConfirm,
    ...settings,
    setReviewResults, setShortSuggestions, setImproveResults, setBuildStats, setShowBuildConfirm,
    setConsistencyResults, setNewlineCleanResults, setDiacriticsCleanResults, setMirrorCharsResults, setTagBracketFixResults, setNewlineSplitResults, setNpcSplitResults, setLineSyncResults, setUnifiedSplitResults, setArabicTextFixResults,
    setSmartReviewFindings,
    setGlossaryComplianceResults,
    setAdvancedAnalysisTab,
    autoSmartReview, setAutoSmartReview,
    aiThrottleEnabled, setAiThrottleEnabled,
    customPromptInstructions, setCustomPromptInstructions,
    categoryPromptTemplates, setCategoryPromptTemplate,
    aiRoutingMode, setAiRoutingMode,
    aiBatchSize, setAiBatchSize,
    translationCacheEnabled, setTranslationCacheEnabled,
    lastBatchQuality, cumulativeQuality, resetBatchQuality,

    // Handlers
    toggleProtection, toggleTechnicalBypass,
    handleProtectAllArabic, handleFixReversed, handleFixAllReversed,
    updateTranslation, updateTranslationsBatch, handleUndoTranslation,
    handleTranslateSingle, handleAutoTranslate, handleTranslatePage, handleTranslateAllPages, handleTranslateFromGlossaryOnly, handleStopTranslate,
    glossaryPreviewEntries, showGlossaryPreview, applyGlossaryPreview, discardGlossaryPreview,
    failedEntries, handleRetryFailed,
    handleRetranslatePage, handleFixDamagedTags, handleLocalFixDamagedTag, handleLocalFixAllDamagedTags, handleLocalFixSelectedTags, handleRedistributeTags, handleReviewTranslations,
    // أداة موحَّدة: إصلاح الرموز التقنية + فواصل الأسطر (منقولة من Zelda)
    restoreReport, handleScanTagsAndLineBreaks, handleApplyTagsAndLineBreaksFix, handleApplySmartTagReorder, dismissRestoreReport,
    applyPendingTranslations, discardPendingTranslations,
    handleSuggestShorterTranslations, handleApplyShorterTranslation, handleApplyAllShorterTranslations,
    handleFixAllStuckCharacters, handleFixMixedLanguage,
    ...fileIO,
    handleExportWorkspaceBackup, handleImportWorkspaceBackup, handleRestorePreImportWorkspaceBackup,
    handleImproveTranslations, handleApplyImprovement, handleApplyAllImprovements,
    handleImproveSingleTranslation,
    handleCheckConsistency, handleApplyConsistencyFix, handleApplyAllConsistencyFixes,
    handleSmartReview, handleGrammarCheck, handleContextReview, handleApplySmartFix, handleApplyAllSmartFixes, handleDismissSmartFinding,
    handleAutoCorrect, autoCorrectResults, autoCorrectApplied, autoCorrectProgress, handleStopAutoCorrect,
    handleDetectWeak, weakTranslations, detectingWeak, detectWeakProgress, handleStopDetectWeak, handleApplyWeakFix, handleApplyAllWeakFixes, setWeakTranslations,
    handleContextRetranslate,
    handleEnhanceTranslations, handleApplyEnhanceSuggestion, handleApplyAllEnhanceSuggestions, handleCloseEnhanceResults,
    // Advanced Analysis handlers
    handleAdvancedAnalysis, handleApplyAdvancedSuggestion, handleApplyAllAdvanced, handleCloseAdvancedPanel, saveToEnhancedMemory, handleStopAdvancedAnalysis,
    handleGlossaryCompliance, handleApplyGlossaryFix, handleApplyAllGlossaryFixes,
    handleAcceptFuzzy, handleRejectFuzzy, handleAcceptAllFuzzy, handleRejectAllFuzzy,
    handleCloudSave, handleCloudLoad,
    handleApplyArabicProcessing, handleUndoArabicProcessing, handlePreBuild, handleBuild, handleBulkReplace, loadDemoBdatData, handleCheckIntegrity, handleRestoreOriginals, handleRemoveAllDiacritics,
    forceSave,
    handleScanNewlines, handleApplyNewlineClean, handleRejectNewlineClean, handleApplyAllNewlineCleans,
    handleScanDiacritics, handleApplyDiacriticsClean, handleRejectDiacriticsClean, handleApplyAllDiacriticsCleans,
    
    handleScanMirrorChars, handleApplyMirrorCharsClean, handleRejectMirrorCharsClean, handleApplyAllMirrorCharsCleans,
    handleScanTagBrackets, handleApplyTagBracketFix, handleRejectTagBracketFix, handleApplyAllTagBracketFixes,
    handleScanNewlineSplit, handleApplyNewlineSplit, handleRejectNewlineSplit, handleApplyAllNewlineSplits, handleSplitSingleEntry, handleFlattenAllNewlines, handleFontTest, newlineSplitCharLimit, setNewlineSplitCharLimit,
    handleScanNpcSplit, handleApplyNpcSplit, handleRejectNpcSplit, handleApplyAllNpcSplits,
    handleScanLineSync, handleApplyLineSync, handleRejectLineSync, handleApplyAllLineSyncs,
    handleScanAllSplits, handleApplyUnifiedSplit, handleRejectUnifiedSplit, handleApplyAllUnifiedSplits,
    
    handleScanArabicTextFixes, handleApplyArabicTextFix, handleRejectArabicTextFix, handleApplyAllArabicTextFixes, handleScanLonelyLam,
    handleTogglePin,
    handleClearTranslations, handleUndoClear, clearUndoBackup, isFilterActive,
    integrityResult, showIntegrityDialog, setShowIntegrityDialog, checkingIntegrity,

    // Quality helpers
    isTranslationTooShort, isTranslationTooLong, hasStuckChars, isMixedLanguage, needsImprovement,

    // AutoPilot
    autoPilot,
  };
}
