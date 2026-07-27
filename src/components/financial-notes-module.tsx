"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  NOTE_UI_FOLDERS,
  analyzeFinancialNote,
  createEmptyNote,
  deriveNoteTitle,
  financialNoteAnalysisDate,
  financialNoteMonthYearLabel,
  isConfirmable,
  noteMatchesUiFolder,
  recalculateDetectedFinancialItem,
  sortFinancialNotesByRecency,
  type ConfirmedFinancialTransaction,
  type DailyUsdQuote,
  type DetectedFinancialItem,
  type FinancialFolder,
  type FinancialNote,
} from "@/lib/financial-notes";
import {
  confirmFinancialNoteWithTransactions,
  deleteFinancialNote,
  loadFinancialNotes,
  saveFinancialNoteDraft,
  upsertFinancialNote,
} from "@/lib/supabase-persistence";
import {
  createPendingPurchaseNote,
  loadPendingPurchases,
} from "@/lib/pending-purchase-persistence";
import {
  pendingPurchaseNoteDraft,
  type PendingPurchase,
} from "@/lib/pending-purchases";
import { listenForPendingPurchaseRefresh } from "@/lib/pending-purchase-refresh";
import { fetchDailyUsdQuote } from "@/lib/daily-usd-quote";
import type { InvestmentDestinationOption } from "@/lib/investment-destinations";
import {
  DetectedDataPanel,
  EmptyState,
  StatusPill,
  summarizeDetectedItems,
} from "@/components/financial-notes/detected-data-panel";
import {
  currencyFormatter,
  NOTE_CURRENCIES,
} from "@/components/financial-notes/presentation";
import { PendingPurchasesPanel } from "@/components/financial-notes/pending-purchases-panel";

const CONFIRMED_NOTE_DELETE_WARNING =
  "Esta nota ya generó movimientos en el dashboard. Si la borrás, también se eliminarán esos movimientos.";

const quickCaptureActions = [
  { label: "Comida", text: "Gaste 0 en comida." },
  { label: "Transporte", text: "Gaste 0 en transporte." },
  { label: "Vivienda", text: "Pague 0 de vivienda mensual." },
  { label: "Ingreso extra", text: "Cobre 0 de ingreso extra." },
  { label: "Compra grande", text: "Compre 0 en una compra grande." },
];

const NOTE_SAVE_DEBOUNCE_MS = 450;
const NOTE_ANALYSIS_DEBOUNCE_MS = 140;

type FinancialNotesModuleProps = {
  supabase: SupabaseClient;
  userId: string;
  investmentDestinations: InvestmentDestinationOption[];
  transactions: ConfirmedFinancialTransaction[];
  onTransactionsChange: Dispatch<
    SetStateAction<ConfirmedFinancialTransaction[]>
  >;
};

type PendingNoteSave = {
  note: FinancialNote;
  mode: "draft" | "upsert";
  clearTransactionsAfterSave?: boolean;
};

type PendingNoteAnalysis = PendingNoteSave;

type NotesMobileView = "notes" | "editor" | "detected";

function usdQuoteStatusLabel(
  status: "idle" | "loading" | "ready" | "error",
  quote?: DailyUsdQuote,
) {
  if (status === "ready" && quote) {
    return `USD ${quote.uyuPerUsd.toLocaleString("es-UY", {
      maximumFractionDigits: 2,
    })} UYU`;
  }

  if (status === "loading") {
    return "Cotizacion USD...";
  }

  if (status === "error") {
    return "Sin cotizacion USD";
  }

  return "Cotizacion USD";
}

function reanalyzeDraftNotesWithQuote(
  notes: FinancialNote[],
  quote?: DailyUsdQuote,
) {
  if (!quote) {
    return notes;
  }

  return notes.map((note) =>
    note.confirmedTransactionIds.length > 0
      ? note
      : {
          ...note,
          analysis: analyzeFinancialNote(note.body, financialNoteAnalysisDate(note), {
            defaultCurrency: note.currency,
            dailyUsdQuote: quote,
          }),
        },
  );
}

export function FinancialNotesModule({
  supabase,
  userId,
  investmentDestinations,
  transactions,
  onTransactionsChange,
}: FinancialNotesModuleProps) {
  const [notes, setNotes] = useState<FinancialNote[]>([]);
  const [pendingPurchases, setPendingPurchases] = useState<PendingPurchase[]>([]);
  const [selectedPendingPurchaseId, setSelectedPendingPurchaseId] = useState("");
  const [busyPendingPurchaseId, setBusyPendingPurchaseId] = useState("");
  const [selectedFolder, setSelectedFolder] =
    useState<FinancialFolder>("Captura rapida");
  const [selectedNoteId, setSelectedNoteId] = useState("");
  const [mobileNotesView, setMobileNotesView] =
    useState<NotesMobileView>("editor");
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    noteId: string;
    title: string;
  } | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [syncStatus, setSyncStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [dailyUsdQuote, setDailyUsdQuote] = useState<DailyUsdQuote>();
  const [usdQuoteStatus, setUsdQuoteStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("loading");
  const dailyUsdQuoteRef = useRef<DailyUsdQuote | undefined>(undefined);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingSaveCountRef = useRef(0);
  const noteSaveTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const pendingNoteSavesRef = useRef<Map<string, PendingNoteSave>>(new Map());
  const noteAnalysisTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const pendingNoteAnalysesRef = useRef<Map<string, PendingNoteAnalysis>>(
    new Map(),
  );
  const [pendingAnalysisIds, setPendingAnalysisIds] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    const pendingAnalyses = pendingNoteAnalysesRef.current;
    const scheduledSaves = pendingNoteSavesRef.current;

    return () => {
      if (noteAnalysisTimerRef.current) {
        clearTimeout(noteAnalysisTimerRef.current);
      }
      if (noteSaveTimerRef.current) {
        clearTimeout(noteSaveTimerRef.current);
      }

      const pendingSaves = new Map(scheduledSaves);

      pendingAnalyses.forEach((pending) => {
        const note = {
          ...pending.note,
          analysis: analyzeFinancialNote(
            pending.note.body,
            financialNoteAnalysisDate(pending.note),
            {
              defaultCurrency: pending.note.currency,
              dailyUsdQuote: dailyUsdQuoteRef.current,
            },
          ),
        } satisfies FinancialNote;

        pendingSaves.set(note.id, { ...pending, note });
      });

      pendingAnalyses.clear();
      scheduledSaves.clear();

      pendingSaves.forEach((pending) => {
        const request =
          pending.mode === "draft"
            ? saveFinancialNoteDraft(supabase, userId, pending.note)
            : upsertFinancialNote(supabase, userId, pending.note);

        void request
          .then(() => {
            if (pending.clearTransactionsAfterSave) {
              onTransactionsChange((current) =>
                current.filter(
                  (transaction) => transaction.noteId !== pending.note.id,
                ),
              );
            }
          })
          .catch(() => undefined);
      });
    };
  }, [onTransactionsChange, supabase, userId]);

  useEffect(() => {
    let isMounted = true;

    queueMicrotask(() => {
      if (isMounted) {
        setHasLoaded(false);
        setLoadError("");
      }
    });

    Promise.all([
      loadFinancialNotes(supabase, userId),
      loadPendingPurchases(supabase, userId),
    ])
      .then(async ([loadedNotes, loadedPendingPurchases]) => {
        if (!isMounted) {
          return;
        }

        const parsedNotes =
          loadedNotes.length > 0 ? loadedNotes : [createEmptyNote()];
        const quotedNotes = reanalyzeDraftNotesWithQuote(
          parsedNotes,
          dailyUsdQuoteRef.current,
        );

        if (!isMounted) {
          return;
        }

        setNotes(quotedNotes);
        setPendingPurchases(loadedPendingPurchases);
        const requestedPurchaseId = new URL(
          window.location.href,
        ).searchParams.get("pendingPurchase");
        setSelectedPendingPurchaseId(
          loadedPendingPurchases.some(
            (purchase) => purchase.id === requestedPurchaseId,
          )
            ? requestedPurchaseId ?? ""
            : "",
        );
        setSelectedNoteId(quotedNotes[0]?.id ?? "");
        setHasLoaded(true);
      })
      .catch((error: Error) => {
        if (isMounted) {
          setLoadError(error.message);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [supabase, userId]);

  useEffect(() => {
    if (!hasLoaded || !selectedPendingPurchaseId) return;

    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(`pending-purchase-${selectedPendingPurchaseId}`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [hasLoaded, selectedPendingPurchaseId]);

  useEffect(() => {
    if (!hasLoaded) return;

    let isMounted = true;
    let refreshInFlight = false;

    async function refreshPendingPurchases() {
      if (refreshInFlight) return;
      refreshInFlight = true;

      try {
        const loadedPendingPurchases = await loadPendingPurchases(
          supabase,
          userId,
        );
        if (!isMounted) return;

        setPendingPurchases(loadedPendingPurchases);
        const requestedPurchaseId = new URL(
          window.location.href,
        ).searchParams.get("pendingPurchase");
        setSelectedPendingPurchaseId((current) => {
          const preferredId = requestedPurchaseId || current;
          return loadedPendingPurchases.some(
            (purchase) => purchase.id === preferredId,
          )
            ? preferredId
            : "";
        });
        setLoadError("");
      } catch (error) {
        if (isMounted) {
          setLoadError((error as Error).message);
        }
      } finally {
        refreshInFlight = false;
      }
    }

    const stopListening = listenForPendingPurchaseRefresh({
      windowTarget: window,
      documentTarget: document,
      onRefresh: () => void refreshPendingPurchases(),
    });

    return () => {
      isMounted = false;
      stopListening();
    };
  }, [hasLoaded, supabase, userId]);

  useEffect(() => {
    let isMounted = true;

    fetchDailyUsdQuote()
      .then((quote) => {
        if (!isMounted) {
          return;
        }

        dailyUsdQuoteRef.current = quote;
        setDailyUsdQuote(quote);
        setNotes((current) => reanalyzeDraftNotesWithQuote(current, quote));
        setUsdQuoteStatus("ready");
      })
      .catch(() => {
        if (isMounted) {
          setUsdQuoteStatus("error");
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hasLoaded || !selectedNoteId) {
      return;
    }

    const shouldAutoFocus =
      window.matchMedia("(pointer: fine)").matches &&
      window.matchMedia("(min-width: 768px)").matches;

    if (!shouldAutoFocus) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      editorRef.current?.focus({ preventScroll: true });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [hasLoaded, selectedNoteId]);

  const selectedNote = notes.find((note) => note.id === selectedNoteId);
  const linkedPendingPurchase = selectedNote
    ? pendingPurchases.find(
        (purchase) => purchase.linkedNoteId === selectedNote.id,
      )
    : undefined;
  const investmentDestinationIds = useMemo(
    () => investmentDestinations.map((destination) => destination.value),
    [investmentDestinations],
  );
  const filteredNotes = sortFinancialNotesByRecency(
    notes.filter((note) => noteMatchesUiFolder(note, selectedFolder)),
  );
  const selectedSummary = useMemo(
    () =>
      summarizeDetectedItems(
        selectedNote?.analysis ?? [],
        investmentDestinationIds,
      ),
    [investmentDestinationIds, selectedNote],
  );
  const selectedAnalysisPending = selectedNote
    ? pendingAnalysisIds.has(selectedNote.id)
    : false;

  const folderCounts = useMemo(() => {
    return NOTE_UI_FOLDERS.reduce<Record<FinancialFolder, number>>(
      (accumulator, folder) => {
        accumulator[folder] = notes.filter((note) =>
          noteMatchesUiFolder(note, folder),
        ).length;
        return accumulator;
      },
      {} as Record<FinancialFolder, number>,
    );
  }, [notes]);

  const noteAlreadyConfirmed =
    (selectedNote?.confirmedTransactionIds.length ?? 0) > 0;
  const notePendingReconfirmation =
    Boolean(selectedNote?.pendingReconfirmation) && !noteAlreadyConfirmed;
  const confirmableCount = noteAlreadyConfirmed
    ? 0
    : selectedNote?.analysis.filter((item) =>
        isConfirmable(item, { investmentDestinationIds }),
      ).length ?? 0;
  const showUsdQuote = Boolean(
    selectedNote &&
      (selectedNote.currency === "UYU" ||
        selectedNote.analysis.some((item) => item.currency === "UYU")),
  );

  function enqueueSave(action: () => Promise<unknown>) {
    pendingSaveCountRef.current += 1;
    setSyncStatus("saving");
    setSaveError("");

    const run = saveQueueRef.current
      .catch(() => undefined)
      .then(() => action());

    saveQueueRef.current = run
      .then(() => {
        pendingSaveCountRef.current = Math.max(
          0,
          pendingSaveCountRef.current - 1,
        );

        if (
          pendingSaveCountRef.current === 0 &&
          pendingNoteSavesRef.current.size === 0
        ) {
          setSyncStatus("saved");
        }
      })
      .catch((error: Error) => {
        pendingSaveCountRef.current = Math.max(
          0,
          pendingSaveCountRef.current - 1,
        );
        setSyncStatus("error");
        setSaveError(error.message);
      });
  }

  function scheduleNoteSave(
    note: FinancialNote,
    mode: PendingNoteSave["mode"],
    options: Pick<PendingNoteSave, "clearTransactionsAfterSave"> = {},
  ) {
    pendingNoteSavesRef.current.set(note.id, { note, mode, ...options });
    setSyncStatus("saving");
    setSaveError("");

    if (noteSaveTimerRef.current) {
      clearTimeout(noteSaveTimerRef.current);
    }

    noteSaveTimerRef.current = setTimeout(() => {
      flushScheduledNoteSaves();
    }, NOTE_SAVE_DEBOUNCE_MS);
  }

  function flushScheduledNoteSaves() {
    if (noteSaveTimerRef.current) {
      clearTimeout(noteSaveTimerRef.current);
      noteSaveTimerRef.current = undefined;
    }

    const pendingSaves = Array.from(pendingNoteSavesRef.current.values());
    pendingNoteSavesRef.current.clear();

    if (pendingSaves.length === 0) {
      return;
    }

    enqueueSave(async () => {
      for (const pending of pendingSaves) {
        if (pending.mode === "draft") {
          await saveFinancialNoteDraft(supabase, userId, pending.note);
          if (pending.clearTransactionsAfterSave) {
            onTransactionsChange((current) =>
              current.filter(
                (transaction) => transaction.noteId !== pending.note.id,
              ),
            );
          }
        } else {
          await upsertFinancialNote(supabase, userId, pending.note);
        }
      }
    });
  }

  function cancelScheduledNoteSave(noteId: string) {
    pendingNoteSavesRef.current.delete(noteId);
  }

  function scheduleNoteAnalysis(
    note: FinancialNote,
    mode: PendingNoteAnalysis["mode"],
    options: Pick<PendingNoteAnalysis, "clearTransactionsAfterSave"> = {},
  ) {
    pendingNoteAnalysesRef.current.set(note.id, { note, mode, ...options });
    setPendingAnalysisIds((current) => new Set(current).add(note.id));
    setSyncStatus("saving");
    setSaveError("");

    if (noteAnalysisTimerRef.current) {
      clearTimeout(noteAnalysisTimerRef.current);
    }

    noteAnalysisTimerRef.current = setTimeout(() => {
      flushScheduledNoteAnalyses();
    }, NOTE_ANALYSIS_DEBOUNCE_MS);
  }

  function flushScheduledNoteAnalyses() {
    if (noteAnalysisTimerRef.current) {
      clearTimeout(noteAnalysisTimerRef.current);
      noteAnalysisTimerRef.current = undefined;
    }

    const pendingAnalyses = Array.from(
      pendingNoteAnalysesRef.current.values(),
    );
    pendingNoteAnalysesRef.current.clear();

    if (pendingAnalyses.length === 0) {
      return;
    }

    const analyzedNotes = pendingAnalyses.map((pending) => ({
      pending,
      note: {
        ...pending.note,
        analysis: analyzeNoteBody(pending.note.body, pending.note),
      } satisfies FinancialNote,
    }));

    setNotes((current) =>
      current.map((note) => {
        const analyzed = analyzedNotes.find(
          (candidate) => candidate.note.id === note.id,
        );

        return analyzed && analyzed.note.updatedAt === note.updatedAt
          ? analyzed.note
          : note;
      }),
    );
    setPendingAnalysisIds((current) => {
      const next = new Set(current);
      pendingAnalyses.forEach((pending) => next.delete(pending.note.id));
      return next;
    });

    analyzedNotes.forEach(({ note, pending }) => {
      scheduleNoteSave(note, pending.mode, {
        clearTransactionsAfterSave: pending.clearTransactionsAfterSave,
      });
    });
  }

  function cancelScheduledNoteAnalysis(noteId: string) {
    pendingNoteAnalysesRef.current.delete(noteId);
    setPendingAnalysisIds((current) => {
      const next = new Set(current);
      next.delete(noteId);
      return next;
    });
  }

  function analyzeNoteBody(
    body: string,
    note: Pick<
      FinancialNote,
      "currency" | "movementDate" | "createdAt" | "updatedAt"
    >,
    defaultCurrency = note.currency,
  ) {
    return analyzeFinancialNote(body, financialNoteAnalysisDate(note), {
      defaultCurrency,
      dailyUsdQuote: dailyUsdQuoteRef.current,
    });
  }

  async function registerPendingPurchase(purchase: PendingPurchase) {
    if (busyPendingPurchaseId) return;

    setBusyPendingPurchaseId(purchase.id);
    setSelectedPendingPurchaseId(purchase.id);
    setSaveError("");

    try {
      if (purchase.linkedNoteId) {
        const linkedNote = notes.find(
          (note) => note.id === purchase.linkedNoteId,
        );
        if (linkedNote) {
          setSelectedFolder(linkedNote.folder);
          setSelectedNoteId(linkedNote.id);
          setMobileNotesView("editor");
          requestAnimationFrame(() => editorRef.current?.focus());
          return;
        }
      }

      const draft = pendingPurchaseNoteDraft(
        purchase,
        crypto.randomUUID(),
      );
      const analyzedDraft: FinancialNote = {
        ...draft,
        analysis: analyzeNoteBody(draft.body, draft),
      };
      const linkedNoteId = await createPendingPurchaseNote(
        supabase,
        userId,
        purchase.id,
        analyzedDraft,
      );
      const loadedNotes = reanalyzeDraftNotesWithQuote(
        await loadFinancialNotes(supabase, userId),
        dailyUsdQuoteRef.current,
      );
      const linkedNote = loadedNotes.find((note) => note.id === linkedNoteId);

      if (!linkedNote) {
        throw new Error("No se pudo abrir la nota vinculada a la compra.");
      }

      setNotes(loadedNotes);
      setPendingPurchases((current) =>
        current.map((item) =>
          item.id === purchase.id ? { ...item, linkedNoteId } : item,
        ),
      );
      setSelectedFolder(linkedNote.folder);
      setSelectedNoteId(linkedNote.id);
      setMobileNotesView("editor");
      setQuickCaptureOpen(false);
      requestAnimationFrame(() => editorRef.current?.focus());
    } catch (error) {
      setSaveError((error as Error).message);
    } finally {
      setBusyPendingPurchaseId("");
    }
  }

  function createNote(folder = selectedFolder) {
    const note = createEmptyNote(folder);

    setNotes((current) => [note, ...current]);
    setSelectedFolder(folder);
    setSelectedNoteId(note.id);
    setMobileNotesView("editor");
    enqueueSave(() => upsertFinancialNote(supabase, userId, note));
    requestAnimationFrame(() => editorRef.current?.focus());
  }

  function updateSelectedNote(body: string) {
    if (!selectedNote) {
      return;
    }

    const noteWasConfirmed =
      (selectedNote?.confirmedTransactionIds.length ?? 0) > 0;
    const updatedNote: FinancialNote = {
      ...selectedNote,
      body,
      title: deriveNoteTitle(body),
      updatedAt: new Date().toISOString(),
      confirmedTransactionIds:
        selectedNote.confirmedTransactionIds.length > 0
          ? []
          : selectedNote.confirmedTransactionIds,
      pendingReconfirmation:
        selectedNote.confirmedTransactionIds.length > 0
          ? true
          : selectedNote.pendingReconfirmation,
    };

    if (noteWasConfirmed) {
      setNotes((current) =>
        current.map((note) =>
          note.id === selectedNoteId ? updatedNote : note,
        ),
      );
      scheduleNoteAnalysis(updatedNote, "draft", {
        clearTransactionsAfterSave: true,
      });
      return;
    }

    setNotes((current) =>
      current.map((note) =>
        note.id === selectedNoteId ? updatedNote : note,
      ),
    );
    scheduleNoteAnalysis(updatedNote, "upsert");
  }

  function appendQuickCapture(text: string) {
    if (!selectedNote) {
      const note = createEmptyNote("Captura rapida");
      const analysis = analyzeNoteBody(text, note);
      const quickNote: FinancialNote = {
        ...note,
        body: text,
        title: deriveNoteTitle(text),
        analysis,
        pendingReconfirmation: false,
      };

      setNotes((current) => [quickNote, ...current]);
      setSelectedNoteId(note.id);
      setMobileNotesView("editor");
      setQuickCaptureOpen(false);
      enqueueSave(() => upsertFinancialNote(supabase, userId, quickNote));
      return;
    }

    const separator = selectedNote.body.trim().length > 0 ? "\n" : "";
    updateSelectedNote(`${selectedNote.body}${separator}${text}`);
    setQuickCaptureOpen(false);
    requestAnimationFrame(() => editorRef.current?.focus());
  }

  function updateSelectedNoteCurrency(currency: string) {
    if (!selectedNote) {
      return;
    }

    cancelScheduledNoteAnalysis(selectedNote.id);
    const noteWasConfirmed =
      (selectedNote?.confirmedTransactionIds.length ?? 0) > 0;
    const updatedNote: FinancialNote = {
      ...selectedNote,
      currency,
      analysis: analyzeNoteBody(selectedNote.body, selectedNote, currency),
      confirmedTransactionIds: [],
      pendingReconfirmation:
        selectedNote.confirmedTransactionIds.length > 0
          ? true
          : selectedNote.pendingReconfirmation,
      updatedAt: new Date().toISOString(),
    };

    if (noteWasConfirmed) {
      setNotes((current) =>
        current.map((note) =>
          note.id === selectedNoteId ? updatedNote : note,
        ),
      );
      scheduleNoteSave(updatedNote, "draft", {
        clearTransactionsAfterSave: true,
      });
      return;
    }

    setNotes((current) =>
      current.map((note) =>
        note.id === selectedNoteId ? updatedNote : note,
      ),
    );
    scheduleNoteSave(updatedNote, "upsert");
  }

  function updateSelectedNoteMovementDate(movementDate: string) {
    if (!selectedNote || !/^\d{4}-\d{2}-\d{2}$/.test(movementDate)) {
      return;
    }

    cancelScheduledNoteAnalysis(selectedNote.id);
    const noteWasConfirmed = selectedNote.confirmedTransactionIds.length > 0;
    const datedNote: FinancialNote = {
      ...selectedNote,
      movementDate,
      updatedAt: new Date().toISOString(),
    };
    const updatedNote: FinancialNote = {
      ...datedNote,
      analysis: analyzeNoteBody(datedNote.body, datedNote),
      confirmedTransactionIds: [],
      pendingReconfirmation: noteWasConfirmed
        ? true
        : selectedNote.pendingReconfirmation,
    };

    setNotes((current) =>
      current.map((note) =>
        note.id === selectedNoteId ? updatedNote : note,
      ),
    );
    scheduleNoteSave(updatedNote, noteWasConfirmed ? "draft" : "upsert", {
      clearTransactionsAfterSave: noteWasConfirmed,
    });
  }

  function updateDetectedItem(
    itemId: string,
    patch: Partial<DetectedFinancialItem>,
  ) {
    if (!selectedNote || pendingAnalysisIds.has(selectedNote.id)) {
      return;
    }

    const noteWasConfirmed =
      (selectedNote?.confirmedTransactionIds.length ?? 0) > 0;
    const updatedNote: FinancialNote = {
      ...selectedNote,
      analysis: selectedNote.analysis.map((item) =>
        item.id === itemId
          ? recalculateDetectedFinancialItem({ ...item, ...patch }, { dailyUsdQuote })
          : item,
      ),
      confirmedTransactionIds: [],
      pendingReconfirmation:
        selectedNote.confirmedTransactionIds.length > 0
          ? true
          : selectedNote.pendingReconfirmation,
      updatedAt: new Date().toISOString(),
    };

    if (noteWasConfirmed) {
      setNotes((current) =>
        current.map((note) =>
          note.id === selectedNoteId ? updatedNote : note,
        ),
      );
      scheduleNoteSave(updatedNote, "draft", {
        clearTransactionsAfterSave: true,
      });
      return;
    }

    setNotes((current) =>
      current.map((note) =>
        note.id === selectedNoteId ? updatedNote : note,
      ),
    );
    scheduleNoteSave(updatedNote, "upsert");
  }

  async function confirmDetectedItems() {
    if (!selectedNote || noteAlreadyConfirmed || syncStatus === "saving") {
      return;
    }

    const confirmedItems = selectedNote.analysis.filter((item) =>
      isConfirmable(item, { investmentDestinationIds }),
    );

    if (confirmedItems.length === 0) {
      return;
    }
    if (
      linkedPendingPurchase &&
      !confirmedItems.some((item) => item.type === "gasto")
    ) {
      setSaveError(
        "Completa un gasto real en esta nota para resolver la compra pendiente.",
      );
      return;
    }

    const now = new Date().toISOString();
    const newTransactions = confirmedItems.map((item) => ({
      ...item,
      id: crypto.randomUUID(),
      noteId: selectedNote.id,
      noteTitle: selectedNote.title,
      confirmedAt: now,
    }));
    const updatedNote: FinancialNote = {
      ...selectedNote,
      confirmedTransactionIds: newTransactions.map(
        (transaction) => transaction.id,
      ),
      pendingReconfirmation: false,
    };

    setSyncStatus("saving");
    setSaveError("");

    try {
      await confirmFinancialNoteWithTransactions(
        supabase,
        userId,
        updatedNote,
        newTransactions,
        linkedPendingPurchase
          ? { pendingPurchaseId: linkedPendingPurchase.id }
          : {},
      );
      if (linkedPendingPurchase) {
        setPendingPurchases((current) =>
          current.filter((purchase) => purchase.id !== linkedPendingPurchase.id),
        );
        setSelectedPendingPurchaseId("");
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.delete("pendingPurchase");
        window.history.replaceState({}, "", currentUrl);
      }
      onTransactionsChange((current) => [...newTransactions, ...current]);
      const nextNote = createEmptyNote(selectedFolder);
      setNotes((current) => [
        nextNote,
        ...current.map((note) =>
          note.id === selectedNote.id ? updatedNote : note,
        ),
      ]);
      setSelectedNoteId(nextNote.id);
      setMobileNotesView("editor");
      setQuickCaptureOpen(false);
      setSyncStatus("saved");
      requestAnimationFrame(() => editorRef.current?.focus());
    } catch (error) {
      setSyncStatus("error");
      setSaveError((error as Error).message);
    }
  }

  function removeNote(selectedId: string) {
    cancelScheduledNoteAnalysis(selectedId);
    cancelScheduledNoteSave(selectedId);

    const remainingNotes = notes.filter((note) => note.id !== selectedId);
    const nextNote = remainingNotes.find(
      (note) => noteMatchesUiFolder(note, selectedFolder),
    );

    onTransactionsChange((current) =>
      current.filter((transaction) => transaction.noteId !== selectedId),
    );
    setNotes(remainingNotes);
    setSelectedNoteId(nextNote?.id ?? "");
    setDeleteConfirmation(null);
    enqueueSave(() => deleteFinancialNote(supabase, userId, selectedId));
  }

  function deleteSelectedNote() {
    if (!selectedNote) {
      return;
    }

    const selectedId = selectedNote.id;
    const hasDashboardMovements =
      selectedNote.confirmedTransactionIds.length > 0 ||
      transactions.some((transaction) => transaction.noteId === selectedId);

    if (hasDashboardMovements) {
      setDeleteConfirmation({
        noteId: selectedId,
        title: selectedNote.title,
      });
      return;
    }

    removeNote(selectedId);
  }

  return (
    <section
      id="notas"
      className="overflow-hidden rounded-lg border border-stone-900 bg-white shadow-sm"
    >
      <div className="border-b border-stone-900 bg-[#14231d] px-4 py-3 text-white sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-white">
            Notas
          </h2>
          <div className="flex min-w-0 items-center justify-end gap-2">
            {syncStatus === "saving" ? (
              <StatusPill label="Guardando" tone="neutral" />
            ) : null}
            {showUsdQuote ? (
              <StatusPill
                label={usdQuoteStatusLabel(usdQuoteStatus, dailyUsdQuote)}
                tone={usdQuoteStatus === "error" ? "amber" : "neutral"}
              />
            ) : null}
            <button
              className="h-10 shrink-0 rounded-md bg-white px-3 text-sm font-semibold text-stone-950 transition-colors hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              type="button"
              onClick={() => createNote("Captura rapida")}
            >
              Nueva nota
            </button>
          </div>
        </div>
        {loadError || saveError ? (
          <p
            aria-live="polite"
            className="mt-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-950"
          >
            {loadError || saveError}
          </p>
        ) : null}
      </div>

      <PendingPurchasesPanel
        busyPurchaseId={busyPendingPurchaseId}
        purchases={pendingPurchases}
        selectedPurchaseId={selectedPendingPurchaseId}
        onRegister={(purchase) => void registerPendingPurchase(purchase)}
      />

      <nav
        aria-label="Vista de Notas"
        className="grid grid-cols-3 border-b border-stone-200 bg-white lg:hidden"
      >
        {(
          [
            { id: "notes", label: "Notas" },
            { id: "editor", label: "Editor" },
            {
              id: "detected",
              label: `Detectados ${selectedSummary.total}`,
            },
          ] satisfies { id: NotesMobileView; label: string }[]
        ).map((view) => (
          <button
            key={view.id}
            aria-pressed={mobileNotesView === view.id}
            className={`min-h-11 border-b-2 px-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-emerald-700 ${
              mobileNotesView === view.id
                ? "border-emerald-700 text-stone-950"
                : "border-transparent text-stone-500"
            }`}
            type="button"
            onClick={() => setMobileNotesView(view.id)}
          >
            {view.label}
          </button>
        ))}
      </nav>

      <div className="grid min-h-[620px] grid-cols-1 lg:grid-cols-[168px_248px_minmax(0,1fr)]">
        <div
          className={`${
            mobileNotesView === "notes" ? "block" : "hidden"
          } order-2 border-b border-stone-200 bg-[var(--surface-muted)] p-3 lg:hidden`}
        >
          <label className="grid gap-1.5">
            <span className="text-xs font-semibold text-stone-600">
              Categoria
            </span>
            <select
              autoComplete="off"
              className="libertad-field h-11 rounded-md bg-white px-3 text-sm font-medium text-stone-800"
              name="notes-folder"
              value={selectedFolder}
              onChange={(event) => {
                const folder = event.target.value as FinancialFolder;

                setSelectedFolder(folder);
                setSelectedNoteId(
                  notes.find((note) => noteMatchesUiFolder(note, folder))?.id ??
                    "",
                );
              }}
            >
              {NOTE_UI_FOLDERS.map((folder) => (
                <option key={folder} value={folder}>
                  {folder} ({folderCounts[folder] ?? 0})
                </option>
              ))}
            </select>
          </label>
        </div>

        <aside className="hidden border-b border-stone-200 bg-[var(--surface-quiet)] p-2 lg:block lg:border-b-0 lg:border-r">
          <div className="grid gap-1">
            {NOTE_UI_FOLDERS.map((folder) => (
              <button
                key={folder}
                className={`flex min-h-9 items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                  selectedFolder === folder
                    ? "bg-white text-stone-900 ring-1 ring-stone-200"
                    : "text-stone-600 hover:bg-white/70"
                }`}
                type="button"
                onClick={() => {
                  setSelectedFolder(folder);
                  setSelectedNoteId(
                    notes.find((note) =>
                      noteMatchesUiFolder(note, folder),
                    )?.id ?? "",
                  );
                }}
              >
                <span className="leading-5">{folder}</span>
                <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[0.68rem] text-stone-500">
                  {folderCounts[folder] ?? 0}
                </span>
              </button>
            ))}
          </div>
        </aside>

        <div
          className={`${
            mobileNotesView === "notes" ? "block" : "hidden"
          } order-3 border-b border-stone-200 bg-[var(--surface-muted)] lg:order-none lg:block lg:border-b-0 lg:border-r`}
        >
          <div className="flex min-h-14 items-center justify-between border-b border-stone-200 px-4">
            <div>
              <p className="text-sm font-semibold text-stone-800">
                {selectedFolder}
              </p>
              <p className="text-xs text-stone-500">
                {filteredNotes.length} nota(s)
              </p>
            </div>
            <button
              className="h-11 rounded-md border border-stone-300 bg-white px-3 text-sm font-medium text-stone-700 transition-colors hover:border-stone-400 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              type="button"
              onClick={() => createNote(selectedFolder)}
            >
              Crear
            </button>
          </div>
          <div className="libertad-scroll max-h-[766px] overflow-auto">
            {filteredNotes.length === 0 ? (
              <EmptyState
                title="Sin notas todavia"
                body="Crea una captura o usa los accesos rapidos del editor."
              />
            ) : (
              filteredNotes.map((note) => (
                <button
                  key={note.id}
                  className={`block w-full border-b border-stone-200 px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-emerald-700 ${
                    note.id === selectedNoteId
                      ? "bg-white shadow-[inset_3px_0_0_#047857]"
                      : "hover:bg-white/70"
                  }`}
                  type="button"
                  onClick={() => {
                    setSelectedNoteId(note.id);
                    setMobileNotesView("editor");
                  }}
                >
                  <p className="truncate text-sm font-semibold text-stone-950">
                    {note.title}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-stone-500">
                    {financialNoteMonthYearLabel(note)}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        <div
          className={`${
            mobileNotesView === "notes" ? "hidden" : "grid"
          } order-1 min-h-0 grid-rows-[1fr_auto] lg:order-none lg:grid`}
        >
          {selectedNote ? (
            <>
              <div className="grid min-h-0 xl:grid-cols-[minmax(0,1fr)_340px]">
                <div
                  className={`${
                    mobileNotesView === "editor" ? "block" : "hidden"
                  } min-h-[360px] bg-white lg:block`}
                >
                  <div className="grid gap-3 p-4 sm:gap-4 sm:p-6">
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="grid gap-1.5 text-sm font-medium text-stone-700">
                        <span>Fecha de los movimientos</span>
                        <input
                          autoComplete="off"
                          className="libertad-field h-10 rounded-md bg-white px-3 text-sm font-semibold text-stone-900"
                          name="note-movement-date"
                          type="date"
                          value={selectedNote.movementDate ?? ""}
                          onChange={(event) =>
                            updateSelectedNoteMovementDate(event.target.value)
                          }
                        />
                      </label>
                      <label className="flex items-center gap-2 text-sm font-medium text-stone-700">
                        <span>Moneda de la nota</span>
                        <select
                          autoComplete="off"
                          className="libertad-field h-10 rounded-md bg-white px-3 text-sm font-semibold text-stone-900"
                          name="note-currency"
                          value={selectedNote.currency}
                          onChange={(event) =>
                            updateSelectedNoteCurrency(event.target.value)
                          }
                        >
                          {NOTE_CURRENCIES.map((currency) => (
                            <option key={currency} value={currency}>
                              {currency}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <textarea
                      ref={editorRef}
                      aria-label="Nota financiera"
                      className="libertad-field libertad-ledger h-full min-h-[360px] w-full resize-none rounded-md bg-white px-4 py-3 text-lg leading-8 text-stone-950 placeholder:text-stone-500 sm:min-h-[430px] xl:min-h-[520px]"
                      name="financial-note"
                      placeholder="Ej: Hoy gaste 350 en comida, 90 en transporte y 1200 en ropa. Tambien cobre 500 de ingreso extra..."
                      value={selectedNote.body}
                      onChange={(event) => updateSelectedNote(event.target.value)}
                    />

                    <div>
                      <button
                        aria-controls="quick-capture-actions"
                        aria-expanded={quickCaptureOpen}
                        className="min-h-10 rounded-md border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 transition-colors hover:border-emerald-300 hover:bg-white hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                        type="button"
                        onClick={() => setQuickCaptureOpen((open) => !open)}
                      >
                        + Carga rapida
                      </button>
                      {quickCaptureOpen ? (
                        <div
                          className="mt-2 flex flex-wrap gap-2"
                          id="quick-capture-actions"
                        >
                          {quickCaptureActions.map((action) => (
                            <button
                              key={action.label}
                              className="min-h-10 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-emerald-300 hover:text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                              type="button"
                              onClick={() => appendQuickCapture(action.text)}
                            >
                              {action.label}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>

                <DetectedDataPanel
                  busy={selectedAnalysisPending}
                  className={`${
                    mobileNotesView === "detected" ? "block" : "hidden"
                  } lg:block`}
                  investmentDestinations={investmentDestinations}
                  items={selectedNote.analysis}
                  summary={selectedSummary}
                  onUpdateItem={updateDetectedItem}
                />
              </div>

              <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-stone-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgb(28_25_23_/_0.05)] backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div aria-live="polite" className="text-sm leading-6 text-stone-600">
                  {noteAlreadyConfirmed
                    ? "Esta nota ya fue confirmada. Si la editas, podras volver a confirmar la nueva version."
                    : notePendingReconfirmation
                      ? "Nota editada pendiente de reconfirmación. Sus movimientos anteriores ya no cuentan en el dashboard."
                      : (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="font-semibold text-stone-900">
                            {confirmableCount} listos
                          </span>
                          {selectedSummary.antiError > 0 ? (
                            <span className="font-medium text-amber-800">
                              {selectedSummary.antiError} requiere revision
                            </span>
                          ) : null}
                          <span>
                            Impacto {currencyFormatter.format(selectedSummary.freedomImpact)}
                          </span>
                        </div>
                      )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <button
                    className="h-11 rounded-md border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                    type="button"
                    onClick={deleteSelectedNote}
                  >
                    Borrar nota
                  </button>
                  <button
                    className={`h-11 rounded-md px-4 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                      confirmableCount > 0 && syncStatus !== "saving"
                        ? "bg-emerald-700 text-white hover:bg-emerald-800"
                        : "bg-stone-200 text-stone-600"
                    }`}
                    disabled={confirmableCount === 0 || syncStatus === "saving"}
                    type="button"
                    onClick={confirmDetectedItems}
                  >
                    {syncStatus === "saving"
                      ? "Confirmando..."
                      : confirmableCount > 0
                      ? `Confirmar ${confirmableCount}`
                      : "Confirmar"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center p-8">
              {notes.length === 0 ? (
                <EmptyState
                  title="Sin notas todavia"
                  body="Crea una nota para empezar a capturar movimientos financieros."
                />
              ) : (
                <EmptyState
                  title="Elegi una nota"
                  body="Tambien podes crear una nueva captura desde esta carpeta."
                />
              )}
            </div>
          )}
        </div>
      </div>
      {deleteConfirmation ? (
        <ConfirmationModal
          body={CONFIRMED_NOTE_DELETE_WARNING}
          confirmLabel="Borrar nota"
          title={`Borrar "${deleteConfirmation.title}"`}
          onCancel={() => setDeleteConfirmation(null)}
          onConfirm={() => removeNote(deleteConfirmation.noteId)}
        />
      ) : null}
    </section>
  );
}

function ConfirmationModal({
  title,
  body,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      aria-labelledby="confirmation-modal-title"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/40 p-4 sm:items-center"
      role="dialog"
    >
      <div className="w-full max-w-md rounded-lg border border-stone-200 bg-white p-5 shadow-lg">
        <h3
          className="text-lg font-semibold text-stone-950 text-balance"
          id="confirmation-modal-title"
        >
          {title}
        </h3>
        <p className="mt-3 text-sm leading-6 text-stone-600">{body}</p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            className="h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            type="button"
            onClick={onCancel}
          >
            Cancelar
          </button>
          <button
            className="h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
            type="button"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
