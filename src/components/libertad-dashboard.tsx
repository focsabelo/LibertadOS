"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { shouldResetPrivateDataForAuthChange } from "@/lib/auth-state";
import {
  AccessState,
  AuthPanel,
  NavigationStatus,
} from "@/components/libertad-dashboard/auth-panel";
import {
  currencyFormatter,
  formatGoalProgress,
  numberFormatter,
} from "@/components/libertad-dashboard/formatting";
import { ConfirmedMovementsPanel } from "@/components/libertad-dashboard/confirmed-movements";
import { DashboardOverview } from "@/components/libertad-dashboard/dashboard-overview";
import {
  inputClass,
  inputShellClass,
} from "@/components/libertad-dashboard/form-styles";
import { MetricCard } from "@/components/libertad-dashboard/shared-components";
import { monthlyReviewMonthLabel } from "@/components/libertad-dashboard/monthly-review-trend-model";
import { SectionSubnavigation } from "@/components/libertad-dashboard/section-subnavigation";
import {
  baseFinancialInputKeys,
  fields,
  primaryModules,
  secondaryModules,
  type SaveStatus,
} from "@/components/libertad-dashboard/types";
import { useDashboardAutosave } from "@/components/libertad-dashboard/use-dashboard-autosave";
import { useDashboardSectionNavigation } from "@/components/libertad-dashboard/use-dashboard-section-navigation";
import { useSectionSubnavigation } from "@/components/libertad-dashboard/use-section-subnavigation";
import type { ConfirmedFinancialTransaction } from "@/lib/financial-notes";
import {
  createFixedMonthlyExpenseDraft,
  type FixedMonthlyExpense,
  type FixedMonthlyExpenseDraft,
} from "@/lib/fixed-monthly-expenses";
import {
  analyzeBotOpera24hs,
  analyzeFinancialMargin,
  analyzeMonthlyReview,
  analyzeOwnedBusinesses,
  analyzeTargetPortfolio,
  analyzeWealthAssets,
  analyzeWealthRoadmap,
  annualSpend,
  applyWealthMilestoneUpdate,
  calculateEffectiveInputs,
  confirmedTransactionsSummary,
  selectUsdDashboardData,
  createOwnedBusiness,
  createWealthAsset,
  DEFAULT_BOT_OPERA24HS_INVESTMENT,
  DEFAULT_FREEDOM_INPUTS,
  DEFAULT_TARGET_PORTFOLIO_SETTINGS,
  DEFAULT_WEALTH_MILESTONES,
  freedomNumber,
  freedomProgressMetrics,
  normalizeBotOpera24hsInvestment,
  normalizeOwnedBusinesses,
  normalizeTargetPortfolioSettings,
  PARTIAL_WITHDRAWAL_POLICY_RULE_ID,
  restoreDefaultWealthMilestone,
  toMonthKey,
  upsertPartialWithdrawalPolicyRule,
  type BotOpera24hsInvestment,
  type FreedomInputs,
  type InvestmentPolicyCustomRule,
  type InvestmentPolicyRuleKey,
  type InvestmentPolicySettings,
  type OwnedBusiness,
  type PortfolioAssetClass,
  type TargetPortfolioCustomAsset,
  type TargetPortfolioSettings,
  type WealthAsset,
  type WealthMilestone,
  type WealthMilestoneDraft,
} from "@/lib/finance";
import {
  getSupabaseClient,
  getSupabaseConfigError,
} from "@/lib/supabase-client";
import {
  buildMonthlyFinancialClosureDraft,
  closureMonthKey,
  isMonthClosable,
  previousMonthKey,
  type MonthlyFinancialClosure,
} from "@/lib/monthly-financial-closures";
import {
  closeMonthlyFinancialClosure,
  reopenMonthlyFinancialClosure,
  saveMonthlyFinancialClosureDraft,
} from "@/lib/monthly-financial-closure-persistence";
import {
  countLateClosureMovements,
  syncAutomaticMonthlyClosures,
  updateAutomaticMonthlyClosure,
} from "@/lib/automatic-monthly-closures";
import {
  createFixedMonthlyExpense,
  deleteFixedMonthlyExpense,
  loadConfirmedTransactions,
  loadDashboardData,
  loadFixedMonthlyExpenses,
  saveDashboardSettings,
  updateFixedMonthlyExpense,
} from "@/lib/supabase-persistence";
import { fetchDailyUsdQuote } from "@/lib/daily-usd-quote";
import {
  createDefaultIncomeDistributionExample,
  createIncomeDistributionBucket,
  type IncomeDistributionBucket,
} from "@/lib/income-distribution";
import {
  ApplePaySettingsPanel,
  FinancialTrajectoriesPanel,
  FinancialNotesModule,
  FireLeversPanel,
  FixedMonthlyExpensesPanel,
  IncomeDistributionPanel,
  InvestmentPolicyPanel,
  LifeSectionPanel,
  MonthlyFinancialClosurePanel,
  MonthlyReviewPanel,
  NotificationSettingsPanel,
  OwnedBusinessesPanel,
  PartialWithdrawalPanel,
  StockPortfolioPanel,
  TargetPortfolioPanel,
  WealthAssetsPanel,
  WealthRoadmapPanel,
} from "@/components/libertad-dashboard/lazy-sections";

const POLICY_SUBSECTION_IDS = ["reglas", "distribucion"] as const;
const POLICY_SUBSECTIONS = [
  { id: "reglas", label: "Reglas" },
  { id: "distribucion", label: "Distribución" },
] as const;

const INVESTMENT_SUBSECTION_IDS = ["objetivo", "bolsa"] as const;
const INVESTMENT_SUBSECTIONS = [
  { id: "objetivo", label: "Cartera objetivo" },
  { id: "bolsa", label: "Bolsa" },
] as const;

const FREEDOM_SUBSECTION_IDS = [
  "objetivo",
  "trayectorias",
  "retiro",
  "palancas",
] as const;
const FREEDOM_SUBSECTIONS = [
  { id: "objetivo", label: "Objetivo" },
  { id: "trayectorias", label: "Trayectorias" },
  { id: "retiro", label: "Retiro parcial" },
  { id: "palancas", label: "Palancas" },
] as const;

const REVIEW_DESTINATION_IDS = ["mes", "movimientos", "cierre"] as const;
const REVIEW_SUBSECTIONS = [
  { id: "mes", label: "Mes" },
  { id: "movimientos", label: "Movimientos" },
] as const;

const SETTINGS_SUBSECTION_IDS = [
  "datos",
  "patrimonio",
  "gastos",
  "notificaciones",
  "apple-pay",
] as const;
const SETTINGS_SUBSECTIONS = [
  { id: "datos", label: "Datos" },
  { id: "patrimonio", label: "Patrimonio" },
  { id: "gastos", label: "Gastos fijos" },
  { id: "notificaciones", label: "Notificaciones" },
  { id: "apple-pay", label: "Apple Pay" },
] as const;


function sortFixedMonthlyExpenses(expenses: FixedMonthlyExpense[]) {
  return [...expenses].sort((a, b) => {
    if (a.active !== b.active) {
      return a.active ? -1 : 1;
    }

    return a.name.localeCompare(b.name, "es");
  });
}

function nextBotOperaMonth(month?: string) {
  if (!month) {
    return new Date().toISOString().slice(0, 7);
  }

  const [year, monthNumber] = month.split("-").map(Number);

  if (!Number.isFinite(year) || !Number.isFinite(monthNumber)) {
    return new Date().toISOString().slice(0, 7);
  }

  const nextMonth = new Date(Date.UTC(year, monthNumber, 1));

  return nextMonth.toISOString().slice(0, 7);
}

function createInvestmentPolicyRuleId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `regla-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const headerButtonClass =
  "inline-flex h-11 w-[4.75rem] items-center justify-center rounded-md border text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 sm:w-[5.25rem]";
const headerButtonDefaultClass =
  "border-white/15 bg-[white]/[0.06] text-stone-200 hover:border-white/30 hover:bg-[white]/10";

const mainNavigationModules = primaryModules.filter(
  (module) => module.id !== "configuracion",
);
const advancedNavigationModules = [
  ...primaryModules.filter((module) => module.id === "configuracion"),
  ...secondaryModules,
];

export function LibertadDashboard() {
  const supabase = useMemo(() => getSupabaseClient(), []);
  const supabaseConfigError = useMemo(() => getSupabaseConfigError(), []);
  const [inputs, setInputs] = useState<FreedomInputs>(DEFAULT_FREEDOM_INPUTS);
  const [portfolioSettings, setPortfolioSettings] =
    useState<TargetPortfolioSettings>(DEFAULT_TARGET_PORTFOLIO_SETTINGS);
  const [botOperaInvestment, setBotOperaInvestment] =
    useState<BotOpera24hsInvestment>(DEFAULT_BOT_OPERA24HS_INVESTMENT);
  const [wealthAssets, setWealthAssets] = useState<WealthAsset[]>([]);
  const [ownedBusinesses, setOwnedBusinesses] = useState<OwnedBusiness[]>([]);
  const [roadmapMilestones, setRoadmapMilestones] = useState<
    WealthMilestone[] | undefined
  >(undefined);
  const [incomeDistribution, setIncomeDistribution] = useState<
    IncomeDistributionBucket[]
  >([]);
  const [roadmapSimulatedContribution, setRoadmapSimulatedContribution] =
    useState(0);
  const [allConfirmedTransactions, setConfirmedTransactions] = useState<
    ConfirmedFinancialTransaction[]
  >([]);
  const [allFixedMonthlyExpenses, setFixedMonthlyExpenses] = useState<
    FixedMonthlyExpense[]
  >([]);
  const { confirmedTransactions, fixedMonthlyExpenses, missingCurrencies } = useMemo(
    () => selectUsdDashboardData(allConfirmedTransactions, allFixedMonthlyExpenses),
    [allConfirmedTransactions, allFixedMonthlyExpenses],
  );
  const [monthlyClosures, setMonthlyClosures] = useState<
    MonthlyFinancialClosure[]
  >([]);
  const [activeMonth, setActiveMonth] = useState(() => closureMonthKey());
  const accountingMonthDate = useMemo(
    () => new Date(`${activeMonth}-15T12:00:00`),
    [activeMonth],
  );
  const [inspectedClosureMonth, setSelectedClosureMonth] = useState<string>();
  const selectedClosureMonth = inspectedClosureMonth ?? previousMonthKey(accountingMonthDate);
  const [automaticClosureSources, setAutomaticClosureSources] = useState<
    Awaited<ReturnType<typeof syncAutomaticMonthlyClosures>>["sources"]
  >([]);
  const [monthlyClosureStatus, setMonthlyClosureStatus] =
    useState<SaveStatus>("idle");
  const [monthlyClosureError, setMonthlyClosureError] = useState("");
  const [uyuPerUsdRate, setUyuPerUsdRate] = useState<number | undefined>(
    undefined,
  );
  const [fixedExpenseDraftText, setFixedExpenseDraftText] = useState("");
  const [editingFixedExpenseId, setEditingFixedExpenseId] = useState("");
  const [fixedExpenseEditDraft, setFixedExpenseEditDraft] =
    useState<FixedMonthlyExpenseDraft>(() => createFixedMonthlyExpenseDraft(""));
  const [fixedExpenseStatus, setFixedExpenseStatus] =
    useState<SaveStatus>("idle");
  const [fixedExpenseError, setFixedExpenseError] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [dataLoading, setDataLoading] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [loadError, setLoadError] = useState("");
  const [onboardingSeen, setOnboardingSeen] = useState(false);
  const currentUserIdRef = useRef<string | null>(null);
  const userId = session?.user.id ?? null;
  const { activeSection, selectSection } = useDashboardSectionNavigation();
  const sectionViewRef = useRef<HTMLDivElement>(null);
  const focusAfterOverviewLink = useRef(false);

  useEffect(() => {
    if (activeSection === "dashboard" || !focusAfterOverviewLink.current) return;

    focusAfterOverviewLink.current = false;
    sectionViewRef.current?.focus();
  }, [activeSection]);

  function handleOverviewLink(event: MouseEvent<HTMLAnchorElement>) {
    if (!event.defaultPrevented && event.button === 0 &&
      !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      focusAfterOverviewLink.current = true;
    }
  }
  const { activeItem: policySubsection, selectItem: selectPolicySubsection } =
    useSectionSubnavigation({
      defaultItem: "reglas",
      items: POLICY_SUBSECTION_IDS,
      sectionId: "politica",
    });
  const {
    activeItem: investmentSubsection,
    selectItem: selectInvestmentSubsection,
  } = useSectionSubnavigation({
    defaultItem: "objetivo",
    items: INVESTMENT_SUBSECTION_IDS,
    sectionId: "cartera",
  });
  const {
    activeItem: freedomSubsection,
    selectItem: selectFreedomSubsection,
  } = useSectionSubnavigation({
    defaultItem: "objetivo",
    items: FREEDOM_SUBSECTION_IDS,
    sectionId: "palancas",
  });
  const { activeItem: reviewSubsection, selectItem: selectReviewSubsection } =
    useSectionSubnavigation({
      defaultItem: "mes",
      items: REVIEW_DESTINATION_IDS,
      sectionId: "revision",
    });
  const viewingClosure = activeSection === "revision" && reviewSubsection === "cierre";
  const closureHistoryRef = useRef<HTMLDivElement>(null);
  const [hasOpenedClosureHistory, setHasOpenedClosureHistory] = useState(false);

  useEffect(() => {
    if (!viewingClosure || !userId || !hasLoaded) return;
    const frame = window.requestAnimationFrame(() => {
      setHasOpenedClosureHistory(true);
      closureHistoryRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hasLoaded, userId, viewingClosure]);

  function openClosureForMonth(monthKey: string) {
    setSelectedClosureMonth(monthKey);
    if (viewingClosure) {
      closureHistoryRef.current?.focus();
      return;
    }
    selectReviewSubsection("cierre");
  }

  const {
    activeItem: settingsSubsection,
    selectItem: selectSettingsSubsection,
  } = useSectionSubnavigation({
    defaultItem: "datos",
    items: SETTINGS_SUBSECTION_IDS,
    sectionId: "configuracion",
  });
  const [advancedMenuOpen, setAdvancedMenuOpen] = useState(false);
  const advancedMenuRef = useRef<HTMLDivElement>(null);
  const advancedMenuButtonRef = useRef<HTMLButtonElement>(null);
  const isAdvancedSection = advancedNavigationModules.some(
    (module) => module.id === activeSection,
  );
  const { saveError, saveStatus, setSaveError, setSaveStatus } =
    useDashboardAutosave({
      supabase,
      userId,
      hasLoaded,
      inputs,
      wealthAssets,
      ownedBusinesses,
      roadmapMilestones,
      roadmapSimulatedContribution,
      onboardingSeen,
      incomeDistribution,
      portfolioSettings,
      botOperaInvestment,
    });

  useEffect(() => {
    if (!advancedMenuOpen) {
      return;
    }

    function closeOnOutsidePointer(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !advancedMenuRef.current?.contains(event.target)
      ) {
        setAdvancedMenuOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAdvancedMenuOpen(false);
        advancedMenuButtonRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [advancedMenuOpen]);

  const hasUyuFixedExpense = useMemo(
    () =>
      fixedMonthlyExpenses.some(
        (expense) =>
          expense.active &&
          (expense.currency ?? "").trim().toUpperCase() === "UYU",
      ),
    [fixedMonthlyExpenses],
  );

  useEffect(() => {
    if (!hasUyuFixedExpense) {
      return;
    }

    let isMounted = true;

    fetchDailyUsdQuote()
      .then((quote) => {
        if (isMounted) {
          setUyuPerUsdRate(quote.uyuPerUsd);
        }
      })
      .catch(() => {
        if (isMounted) {
          setUyuPerUsdRate(undefined);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [hasUyuFixedExpense]);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) {
          return;
        }

        if (error) {
          setLoadError(error.message);
        }

        currentUserIdRef.current = data.session?.user.id ?? null;
        setSession(data.session);
      })
      .finally(() => {
        if (isMounted) {
          setAuthLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const previousUserId = currentUserIdRef.current;
      const nextUserId = session?.user.id ?? null;

      currentUserIdRef.current = nextUserId;
      setSession(session);

      if (!shouldResetPrivateDataForAuthChange(previousUserId, nextUserId)) {
        return;
      }

      setHasLoaded(false);
      setSaveStatus("idle");
      setSaveError("");
      setFixedMonthlyExpenses([]);
      setMonthlyClosures([]);
      setAutomaticClosureSources([]);
      setMonthlyClosureStatus("idle");
      setMonthlyClosureError("");
      setWealthAssets([]);
      setOwnedBusinesses([]);
      setRoadmapMilestones(undefined);
      setIncomeDistribution([]);
      setFixedExpenseDraftText("");
      setEditingFixedExpenseId("");
      setFixedExpenseStatus("idle");
      setFixedExpenseError("");
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [setSaveError, setSaveStatus, supabase]);

  useEffect(() => {
    if (!supabase || !userId) {
      queueMicrotask(() => {
        setHasLoaded(false);
        setConfirmedTransactions([]);
        setFixedMonthlyExpenses([]);
        setMonthlyClosures([]);
        setAutomaticClosureSources([]);
        setMonthlyClosureStatus("idle");
        setMonthlyClosureError("");
        setWealthAssets([]);
        setOwnedBusinesses([]);
        setRoadmapMilestones(undefined);
        setIncomeDistribution([]);
      });
      return;
    }

    let isMounted = true;

    queueMicrotask(() => {
      if (isMounted) {
        setDataLoading(true);
        setLoadError("");
      }
    });

    Promise.all([
      loadDashboardData(supabase, userId),
      loadConfirmedTransactions(supabase, userId),
      loadFixedMonthlyExpenses(supabase, userId),
    ])
      .then(([dashboardData, transactions, fixedExpenses]) => {
        if (!isMounted) {
          return;
        }

        setInputs(dashboardData.inputs);
        setPortfolioSettings(dashboardData.portfolioSettings);
        setBotOperaInvestment(dashboardData.botOperaInvestment);
        setWealthAssets(dashboardData.wealthAssets);
        setOwnedBusinesses(dashboardData.ownedBusinesses);
        setRoadmapMilestones(dashboardData.roadmapMilestones);
        setIncomeDistribution(dashboardData.incomeDistribution);
        setRoadmapSimulatedContribution(
          dashboardData.roadmapSimulatedContribution,
        );
        setConfirmedTransactions(transactions);
        setFixedMonthlyExpenses(fixedExpenses);
        setOnboardingSeen(dashboardData.onboardingSeen);
        setHasLoaded(true);
      })
      .catch((error: Error) => {
        if (isMounted) {
          setLoadError(error.message);
        }
      })
      .finally(() => {
        if (isMounted) {
          setDataLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [supabase, userId]);

  useEffect(() => {
    const checkMonth = () => setActiveMonth(closureMonthKey());
    const timer = window.setInterval(checkMonth, 30_000);
    window.addEventListener("focus", checkMonth);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", checkMonth);
    };
  }, []);

  useEffect(() => {
    if (!supabase || !userId) return;
    let active = true;
    let loading = false;

    async function loadClosures() {
      if (!active || loading || !supabase || !userId) return;
      loading = true;
      setMonthlyClosureStatus("saving");
      setMonthlyClosureError("");
      try {
        const { closures, sources } = await syncAutomaticMonthlyClosures(supabase, userId);
        if (!active) return;
        setMonthlyClosures(closures);
        setAutomaticClosureSources(sources);
        setMonthlyClosureStatus("saved");
      } catch (error) {
        if (!active) return;
        setMonthlyClosureStatus("error");
        setMonthlyClosureError((error as Error).message);
      } finally {
        loading = false;
      }
    }

    queueMicrotask(() => void loadClosures());
    // The cron capture can become visible shortly after a tab crosses midnight.
    const retry = window.setTimeout(() => {
      if (!viewingClosure && new Date().getUTCDate() === 1 && new Date().getUTCHours() < 7) {
        void loadClosures();
      }
    }, 45_000);
    return () => {
      active = false;
      window.clearTimeout(retry);
    };
  }, [supabase, userId, activeMonth, viewingClosure]);

  const transactionSummary = useMemo(
    () =>
      confirmedTransactionsSummary(confirmedTransactions, {
        fixedMonthlyExpenses,
        uyuPerUsdRate: hasUyuFixedExpense ? uyuPerUsdRate : undefined,
        today: accountingMonthDate,
      }),
    [
      confirmedTransactions,
      fixedMonthlyExpenses,
      hasUyuFixedExpense,
      uyuPerUsdRate,
      accountingMonthDate,
    ],
  );
  const financialMargin = useMemo(
    () =>
      analyzeFinancialMargin({
        transactions: confirmedTransactions,
        fixedExpenses: fixedMonthlyExpenses,
        estimatedMonthlyIncome: inputs.estimatedMonthlyIncome,
        uyuPerUsdRate: hasUyuFixedExpense ? uyuPerUsdRate : undefined,
        today: accountingMonthDate,
      }),
    [
      confirmedTransactions,
      fixedMonthlyExpenses,
      hasUyuFixedExpense,
      inputs.estimatedMonthlyIncome,
      uyuPerUsdRate,
      accountingMonthDate,
    ],
  );
  const monthlyReview = useMemo(
    () =>
      analyzeMonthlyReview({
        transactions: confirmedTransactions,
        confirmedMonthlyIncome: inputs.estimatedMonthlyIncome,
        fixedExpenses: fixedMonthlyExpenses,
        uyuPerUsdRate,
        today: accountingMonthDate,
      }),
    [confirmedTransactions, fixedMonthlyExpenses, inputs.estimatedMonthlyIncome, uyuPerUsdRate, accountingMonthDate],
  );
  const targetPortfolio = useMemo(
    () =>
      analyzeTargetPortfolio(
        portfolioSettings,
        confirmedTransactions,
        botOperaInvestment,
      ),
    [portfolioSettings, confirmedTransactions, botOperaInvestment],
  );
  const noteInvestmentDestinations = useMemo(
    () =>
      targetPortfolio.assets
        .filter((asset) => asset.assetClass !== "bot_especulacion")
        .map((asset) => ({
          value: asset.assetClass,
          label: asset.label,
        })),
    [targetPortfolio.assets],
  );
  const botOperaAnalysis = useMemo(
    () => analyzeBotOpera24hs(botOperaInvestment),
    [botOperaInvestment],
  );
  const wealthAssetsSummary = useMemo(
    () => analyzeWealthAssets(wealthAssets),
    [wealthAssets],
  );
  const ownedBusinessesSummary = useMemo(
    () => analyzeOwnedBusinesses(ownedBusinesses),
    [ownedBusinesses],
  );

  const effectiveInputs = useMemo(
    () =>
      calculateEffectiveInputs(inputs, transactionSummary, {
        investmentCapitalAmount: targetPortfolio.totalCurrentAmount,
        wealthAssets,
      }),
    [inputs, targetPortfolio.totalCurrentAmount, transactionSummary, wealthAssets],
  );

  const selectedMonthlyClosure = useMemo(
    () =>
      monthlyClosures.find(
        (closure) => closure.monthKey === selectedClosureMonth,
      ),
    [monthlyClosures, selectedClosureMonth],
  );
  const selectedAutomaticSource = automaticClosureSources.find(
    (source) => source.month_key === selectedClosureMonth,
  );
  const closureUpdates = useMemo(
    () => monthlyClosures.flatMap((closure) => {
      const count = countLateClosureMovements(closure, confirmedTransactions);
      return count > 0 ? [{ monthKey: closure.monthKey, count }] : [];
    }),
    [monthlyClosures, confirmedTransactions],
  );
  const previousMonthlyClosure = useMemo(
    () =>
      monthlyClosures
        .filter(
          (closure) =>
            closure.status === "closed" &&
            closure.monthKey < selectedClosureMonth,
        )
        .sort((left, right) => right.monthKey.localeCompare(left.monthKey))[0],
    [monthlyClosures, selectedClosureMonth],
  );
  const selectedClosureHasConfirmedActivity = useMemo(
    () =>
      confirmedTransactions.some(
        (transaction) =>
          toMonthKey(transaction.date) === selectedClosureMonth,
      ),
    [confirmedTransactions, selectedClosureMonth],
  );
  const generatedMonthlyClosure = useMemo(
    () =>
      buildMonthlyFinancialClosureDraft({
        monthKey: selectedClosureMonth,
        transactions: confirmedTransactions,
        fixedExpenses: fixedMonthlyExpenses,
        uyuPerUsdRate,
        financialInputs: effectiveInputs,
        wealthAssets,
        portfolioAssets: targetPortfolio.assets,
        ownedBusinesses,
        existingVersion: selectedMonthlyClosure?.version ?? 1,
        note: selectedMonthlyClosure?.note ?? "",
      }),
    [
      confirmedTransactions,
      effectiveInputs,
      fixedMonthlyExpenses,
      ownedBusinesses,
      selectedClosureMonth,
      selectedMonthlyClosure?.note,
      selectedMonthlyClosure?.version,
      targetPortfolio.assets,
      uyuPerUsdRate,
      wealthAssets,
    ],
  );

  const metrics = useMemo(() => {
    const target = freedomNumber(effectiveInputs.desiredMonthlySpend);
    const annual = annualSpend(effectiveInputs.desiredMonthlySpend);
    const freedomProgress = freedomProgressMetrics({
      investedCapital: effectiveInputs.investedCapital,
      targetAmount: target,
      monthlyContribution: effectiveInputs.monthlyContribution,
      annualReturnPercent: effectiveInputs.expectedAnnualReturn,
    });

    return {
      annual,
      target,
      completed: freedomProgress.completed,
      years: freedomProgress.years,
      currentFreedomCapital: freedomProgress.currentAmount,
      remaining: freedomProgress.remaining,
    };
  }, [effectiveInputs]);

  const wealthRoadmap = useMemo(
    () =>
      analyzeWealthRoadmap({
        netWorth: effectiveInputs.netWorth,
        investedCapital: effectiveInputs.investedCapital,
        botOperationalCapital: botOperaAnalysis.currentOperationalCapital,
        monthlyContribution: inputs.monthlyContribution,
        annualReturnPercent: inputs.expectedAnnualReturn,
        simulatedMonthlyContribution: roadmapSimulatedContribution,
        milestones: roadmapMilestones,
      }),
    [
      effectiveInputs.investedCapital,
      effectiveInputs.netWorth,
      botOperaAnalysis.currentOperationalCapital,
      inputs.expectedAnnualReturn,
      inputs.monthlyContribution,
      roadmapMilestones,
      roadmapSimulatedContribution,
    ],
  );

  const yearsLabel = Number.isFinite(metrics.years)
    ? `${numberFormatter.format(metrics.years)} anos`
    : "Sin fecha estimada";
  const hasBaseFinancialInputs = baseFinancialInputKeys.some(
    (key) => inputs[key] > 0,
  );
  const hasFreedomTarget = effectiveInputs.desiredMonthlySpend > 0;
  const hasProgressCalculation = hasFreedomTarget;
  const hasRecordedBalances =
    wealthAssets.length > 0 || inputs.netWorth > 0 || effectiveInputs.investedCapital > 0 ||
    (transactionSummary.debtDelta ?? 0) < 0;
  const isGuidedEmptyState =
    !hasRecordedBalances && !hasBaseFinancialInputs && confirmedTransactions.length === 0;

  function updateInput(key: keyof FreedomInputs, value: string) {
    const parsedValue = Number(value);

    setInputs((current) => ({
      ...current,
      [key]: Number.isFinite(parsedValue) ? parsedValue : 0,
    }));
  }

  function addIncomeDistributionBucket() {
    setIncomeDistribution((current) => [
      ...current,
      createIncomeDistributionBucket(),
    ]);
  }

  function applyIncomeDistributionExample() {
    setIncomeDistribution(createDefaultIncomeDistributionExample());
  }

  function updateIncomeDistributionBucket(
    id: string,
    key: "label" | "percent" | "isInvestment",
    value: string | boolean,
  ) {
    setIncomeDistribution((current) =>
      current.map((bucket) => {
        if (bucket.id !== id) {
          return bucket;
        }

        if (key === "percent") {
          const parsed = Number(value);
          return {
            ...bucket,
            percent: Number.isFinite(parsed)
              ? Math.min(100, Math.max(0, parsed))
              : 0,
          };
        }

        if (key === "isInvestment") {
          return { ...bucket, isInvestment: Boolean(value) };
        }

        return { ...bucket, label: String(value) };
      }),
    );
  }

  function removeIncomeDistributionBucket(id: string) {
    setIncomeDistribution((current) =>
      current.filter((bucket) => bucket.id !== id),
    );
  }

  function updatePortfolioTarget(assetClass: PortfolioAssetClass, value: string) {
    const parsedValue = Number(value);

    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        targets: {
          ...current.targets,
          [assetClass]: Number.isFinite(parsedValue) ? parsedValue : 0,
        },
      }),
    );
  }

  function updatePortfolioManualAmount(
    assetClass: PortfolioAssetClass,
    value: string,
  ) {
    const parsedValue = Number(value);

    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        manualAmounts: {
          ...current.manualAmounts,
          [assetClass]: Number.isFinite(parsedValue) ? parsedValue : 0,
        },
      }),
    );
  }

  function addPortfolioCustomAsset() {
    const timestamp = Date.now().toString(36);

    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        customAssets: [
          ...(current.customAssets ?? []),
          {
            id: `custom-${timestamp}`,
            label: "Nueva inversion",
            targetPercent: 0,
            currentAmount: 0,
          },
        ],
      }),
    );
  }

  function updatePortfolioCustomAsset(
    id: string,
    key: keyof Omit<TargetPortfolioCustomAsset, "id">,
    value: string,
  ) {
    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        customAssets: (current.customAssets ?? []).map((asset) => {
          if (asset.id !== id) {
            return asset;
          }

          if (key === "label") {
            return {
              ...asset,
              label: value,
            };
          }

          const parsedValue = Number(value);

          return {
            ...asset,
            [key]: Number.isFinite(parsedValue) ? parsedValue : 0,
          };
        }),
      }),
    );
  }

  function removePortfolioCustomAsset(id: string) {
    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        customAssets: (current.customAssets ?? []).filter(
          (asset) => asset.id !== id,
        ),
      }),
    );
  }

  function removePortfolioBaseAsset(assetClass: PortfolioAssetClass) {
    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        hiddenAssetClasses: [
          ...(current.hiddenAssetClasses ?? []),
          assetClass,
        ],
      }),
    );
  }

  function restorePortfolioBaseAsset(assetClass: PortfolioAssetClass) {
    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        hiddenAssetClasses: (current.hiddenAssetClasses ?? []).filter(
          (hiddenAssetClass) => hiddenAssetClass !== assetClass,
        ),
      }),
    );
  }

  function updateInvestmentPolicy(
    key: keyof InvestmentPolicySettings,
    value: string,
  ) {
    const numericFields: (keyof InvestmentPolicySettings)[] = [
      "monthlyContributionTarget",
      "salaryInvestmentPercent",
    ];
    const nextValue = numericFields.includes(key)
      ? Number.isFinite(Number(value))
        ? Number(value)
        : 0
      : value;

    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        policy: {
          ...current.policy,
          [key]: nextValue,
        },
      }),
    );
  }

  function markInvestmentPolicyReviewed() {
    updateInvestmentPolicy("lastReviewedAt", new Date().toISOString());
  }

  function updateInvestmentPolicyRuleTitle(
    key: InvestmentPolicyRuleKey,
    value: string,
  ) {
    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        policy: {
          ...current.policy,
          ruleTitles: {
            ...current.policy.ruleTitles,
            [key]: value,
          },
        },
      }),
    );
  }

  function addInvestmentPolicyCustomRule() {
    const id = createInvestmentPolicyRuleId();

    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        policy: {
          ...current.policy,
          customRules: [
            ...current.policy.customRules,
            {
              id,
              title: "Nueva regla",
              content: "",
            },
          ],
        },
      }),
    );

    return id;
  }

  function updateInvestmentPolicyCustomRule(
    id: string,
    key: keyof Pick<InvestmentPolicyCustomRule, "title" | "content">,
    value: string,
  ) {
    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        policy: {
          ...current.policy,
          customRules: current.policy.customRules.map((rule) =>
            rule.id === id ? { ...rule, [key]: value } : rule,
          ),
        },
      }),
    );
  }

  function removeInvestmentPolicyCustomRule(id: string) {
    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        policy: {
          ...current.policy,
          customRules: current.policy.customRules.filter(
            (rule) => rule.id !== id,
          ),
        },
      }),
    );
  }

  function removeInvestmentPolicyRule(key: InvestmentPolicyRuleKey) {
    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        policy: {
          ...current.policy,
          deletedRuleKeys: Array.from(
            new Set([...current.policy.deletedRuleKeys, key]),
          ),
        },
      }),
    );
  }

  function activatePartialWithdrawalPolicy(
    annualWithdrawalPercent: number,
    workReinvestmentPercent: number,
  ) {
    setPortfolioSettings((current) =>
      normalizeTargetPortfolioSettings({
        ...current,
        policy: {
          ...current.policy,
          customRules: upsertPartialWithdrawalPolicyRule(
            current.policy.customRules,
            { annualWithdrawalPercent, workReinvestmentPercent },
          ),
        },
      }),
    );
  }

  function updateBotOperaField(
    key: keyof Omit<BotOpera24hsInvestment, "name" | "monthlyResults">,
    value: string,
  ) {
    const numericFields: (keyof BotOpera24hsInvestment)[] = [
      "initialCapital",
      "monthlyContribution",
      "reinvestmentMinimum",
    ];
    const nextValue = numericFields.includes(key)
      ? Number.isFinite(Number(value))
        ? Number(value)
        : 0
      : value;

    setBotOperaInvestment((current) =>
      normalizeBotOpera24hsInvestment({
        ...current,
        [key]: nextValue,
      }),
    );
  }

  function updateBotOperaMonthlyResult(
    index: number,
    key: "month" | "contribution" | "amount",
    value: string,
  ) {
    setBotOperaInvestment((current) =>
      normalizeBotOpera24hsInvestment({
        ...current,
        monthlyResults: current.monthlyResults.map((result, resultIndex) =>
          resultIndex === index
            ? {
                ...result,
                [key]:
                  key === "amount" || key === "contribution"
                    ? Number.isFinite(Number(value))
                      ? Number(value)
                      : 0
                    : value,
              }
            : result,
        ),
      }),
    );
  }

  function addBotOperaMonth() {
    setBotOperaInvestment((current) =>
      normalizeBotOpera24hsInvestment({
        ...current,
        monthlyResults: [
          ...current.monthlyResults,
          {
            month: nextBotOperaMonth(
              current.monthlyResults[current.monthlyResults.length - 1]?.month,
            ),
            contribution: current.monthlyContribution,
            amount: 0,
          },
        ],
      }),
    );
  }

  function removeBotOperaMonth(month: string) {
    setBotOperaInvestment((current) =>
      normalizeBotOpera24hsInvestment({
        ...current,
        monthlyResults: current.monthlyResults.filter(
          (result) => result.month !== month,
        ),
      }),
    );
  }

  function updateRoadmapSimulatedContribution(value: string) {
    const parsedValue = Number(value);

    setRoadmapSimulatedContribution(
      Number.isFinite(parsedValue) ? Math.max(0, parsedValue) : 0,
    );
  }

  async function persistRoadmapMilestones(
    nextMilestones: WealthMilestone[] | undefined,
  ) {
    if (!supabase || !userId) {
      throw new Error("Iniciá sesión para guardar los cambios del hito.");
    }

    setSaveStatus("saving");
    setSaveError("");

    try {
      await saveDashboardSettings(supabase, userId, {
        inputs,
        wealthAssets,
        ownedBusinesses,
        roadmapMilestones: nextMilestones,
        roadmapSimulatedContribution,
        onboardingSeen,
      });
      setRoadmapMilestones(nextMilestones);
      setSaveStatus("saved");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "No se pudo guardar el hito.";
      setSaveStatus("error");
      setSaveError(message);
      throw new Error(message);
    }
  }

  async function handleSaveRoadmapMilestone(
    milestoneId: string,
    draft: WealthMilestoneDraft,
  ) {
    const nextMilestones = applyWealthMilestoneUpdate(
      roadmapMilestones ?? DEFAULT_WEALTH_MILESTONES,
      milestoneId,
      draft,
    );
    await persistRoadmapMilestones(nextMilestones);
  }

  async function handleRestoreRoadmapMilestone(milestoneId: string) {
    const nextMilestones = restoreDefaultWealthMilestone(
      roadmapMilestones ?? DEFAULT_WEALTH_MILESTONES,
      milestoneId,
    );
    await persistRoadmapMilestones(nextMilestones);
  }

  function addWealthAsset() {
    setWealthAssets((current) => [...current, createWealthAsset()]);
  }

  function updateWealthAsset(
    id: string,
    key: keyof WealthAsset,
    value: string | boolean,
  ) {
    setWealthAssets((current) =>
      current.map((asset) => {
        if (asset.id !== id) {
          return asset;
        }

        if (key === "estimatedValue" || key === "debtBalance") {
          const parsedValue = Number(value);

          return {
            ...asset,
            [key]: Number.isFinite(parsedValue) ? Math.max(0, parsedValue) : 0,
          };
        }

        if (key === "countsAsInvestmentCapital") {
          return {
            ...asset,
            countsAsInvestmentCapital: Boolean(value),
          };
        }

        return {
          ...asset,
          [key]: value,
        };
      }),
    );
  }

  function removeWealthAsset(id: string) {
    setWealthAssets((current) => current.filter((asset) => asset.id !== id));
  }

  function addOwnedBusiness() {
    const business = createOwnedBusiness();
    setOwnedBusinesses((current) => [...current, business]);
    return business.id;
  }

  function updateOwnedBusiness(
    id: string,
    key: keyof OwnedBusiness,
    value: string,
  ) {
    const numericKeys: (keyof OwnedBusiness)[] = [
      "monthlyRevenue",
      "monthlyCosts",
      "cashBalance",
      "capitalContributed",
      "ownerWithdrawals",
      "reinvestedAmount",
      "debtBalance",
      "estimatedValue",
      "monthlyHours",
    ];

    setOwnedBusinesses((current) =>
      normalizeOwnedBusinesses(
        current.map((business) => {
          if (business.id !== id) {
            return business;
          }

          if (numericKeys.includes(key)) {
            const parsedValue = Number(value);

            return {
              ...business,
              [key]: Number.isFinite(parsedValue) ? Math.max(0, parsedValue) : 0,
            };
          }

          return {
            ...business,
            [key]: value,
          };
        }),
      ),
    );
  }

  function removeOwnedBusiness(id: string) {
    setOwnedBusinesses((current) =>
      current.filter((business) => business.id !== id),
    );
  }

  async function handleCreateFixedExpense() {
    if (!supabase || !userId || !fixedExpenseDraftText.trim()) {
      return;
    }

    setFixedExpenseStatus("saving");
    setFixedExpenseError("");

    try {
      const createdExpense = await createFixedMonthlyExpense(
        supabase,
        userId,
        createFixedMonthlyExpenseDraft(fixedExpenseDraftText),
      );

      setFixedMonthlyExpenses((current) =>
        sortFixedMonthlyExpenses([createdExpense, ...current]),
      );
      setFixedExpenseDraftText("");
      setFixedExpenseStatus("saved");
    } catch (error) {
      setFixedExpenseStatus("error");
      setFixedExpenseError((error as Error).message);
    }
  }

  function startEditingFixedExpense(expense: FixedMonthlyExpense) {
    setEditingFixedExpenseId(expense.id);
    setFixedExpenseEditDraft({
      name: expense.name,
      category: expense.category,
      monthlyAmount: expense.monthlyAmount,
      currency: expense.currency,
      active: expense.active,
      dueDay: expense.dueDay,
      note: expense.note,
    });
    setFixedExpenseError("");
  }

  async function saveEditedFixedExpense(expense: FixedMonthlyExpense) {
    if (!supabase || !userId) {
      return;
    }

    setFixedExpenseStatus("saving");
    setFixedExpenseError("");

    try {
      const updatedExpense = await updateFixedMonthlyExpense(supabase, userId, {
        ...expense,
        ...fixedExpenseEditDraft,
      });

      setFixedMonthlyExpenses((current) =>
        sortFixedMonthlyExpenses(
          current.map((item) =>
            item.id === updatedExpense.id ? updatedExpense : item,
          ),
        ),
      );
      setEditingFixedExpenseId("");
      setFixedExpenseStatus("saved");
    } catch (error) {
      setFixedExpenseStatus("error");
      setFixedExpenseError((error as Error).message);
    }
  }

  async function toggleFixedExpense(expense: FixedMonthlyExpense) {
    if (!supabase || !userId) {
      return;
    }

    setFixedExpenseStatus("saving");
    setFixedExpenseError("");

    try {
      const updatedExpense = await updateFixedMonthlyExpense(supabase, userId, {
        ...expense,
        active: !expense.active,
      });

      setFixedMonthlyExpenses((current) =>
        sortFixedMonthlyExpenses(
          current.map((item) =>
            item.id === updatedExpense.id ? updatedExpense : item,
          ),
        ),
      );
      setFixedExpenseStatus("saved");
    } catch (error) {
      setFixedExpenseStatus("error");
      setFixedExpenseError((error as Error).message);
    }
  }

  async function removeFixedExpense(expense: FixedMonthlyExpense) {
    if (!supabase || !userId) {
      return;
    }

    const confirmed = window.confirm(`Eliminar "${expense.name}"?`);

    if (!confirmed) {
      return;
    }

    setFixedExpenseStatus("saving");
    setFixedExpenseError("");

    try {
      await deleteFixedMonthlyExpense(supabase, userId, expense.id);
      setFixedMonthlyExpenses((current) =>
        current.filter((item) => item.id !== expense.id),
      );
      setEditingFixedExpenseId("");
      setFixedExpenseStatus("saved");
    } catch (error) {
      setFixedExpenseStatus("error");
      setFixedExpenseError((error as Error).message);
    }
  }

  function replaceMonthlyClosure(nextClosure: MonthlyFinancialClosure) {
    setMonthlyClosures((current) =>
      [
        nextClosure,
        ...current.filter(
          (closure) => closure.monthKey !== nextClosure.monthKey,
        ),
      ].sort((left, right) => right.monthKey.localeCompare(left.monthKey)),
    );
  }

  async function handleSaveMonthlyClosureDraft(
    closure: MonthlyFinancialClosure,
  ) {
    if (!supabase || !userId) {
      return;
    }

    setMonthlyClosureStatus("saving");
    setMonthlyClosureError("");

    try {
      const saved = await saveMonthlyFinancialClosureDraft(
        supabase,
        userId,
        closure,
      );
      replaceMonthlyClosure(saved);
      setMonthlyClosureStatus("saved");
    } catch (error) {
      setMonthlyClosureStatus("error");
      setMonthlyClosureError((error as Error).message);
      throw error;
    }
  }

  async function handleCloseMonthlyClosure(
    closure: MonthlyFinancialClosure,
  ) {
    if (!supabase || !userId) {
      return;
    }

    if (!isMonthClosable(closure.monthKey)) {
      setMonthlyClosureStatus("error");
      setMonthlyClosureError("Solo se pueden cerrar meses terminados.");
      return;
    }

    setMonthlyClosureStatus("saving");
    setMonthlyClosureError("");

    try {
      const saved = await closeMonthlyFinancialClosure(
        supabase,
        userId,
        closure,
      );
      replaceMonthlyClosure(saved);
      setMonthlyClosureStatus("saved");
    } catch (error) {
      setMonthlyClosureStatus("error");
      setMonthlyClosureError((error as Error).message);
      throw error;
    }
  }

  async function handleReopenMonthlyClosure(monthKey: string) {
    if (!supabase || !userId) {
      return;
    }

    setMonthlyClosureStatus("saving");
    setMonthlyClosureError("");

    try {
      const reopened = await reopenMonthlyFinancialClosure(
        supabase,
        userId,
        monthKey,
      );
      replaceMonthlyClosure(reopened);
      setMonthlyClosureStatus("saved");
    } catch (error) {
      setMonthlyClosureStatus("error");
      setMonthlyClosureError((error as Error).message);
      throw error;
    }
  }

  async function handleUpdateAutomaticClosure(closure: MonthlyFinancialClosure) {
    if (!supabase || !userId) return;
    setMonthlyClosureStatus("saving");
    setMonthlyClosureError("");
    try {
      const updated = await updateAutomaticMonthlyClosure(supabase, userId, closure);
      replaceMonthlyClosure(updated);
      setMonthlyClosureStatus("saved");
    } catch (error) {
      setMonthlyClosureStatus("error");
      setMonthlyClosureError((error as Error).message);
      throw error;
    }
  }

  async function handleSignOut() {
    if (!supabase) {
      return;
    }

    await supabase.auth.signOut();
    setSession(null);
    setConfirmedTransactions([]);
  }

  if (supabaseConfigError) {
    return (
      <AccessState
        title="Configura Supabase"
        body={`${supabaseConfigError} Agrega los valores en .env y reinicia el servidor.`}
      />
    );
  }

  if (!supabase) {
    return (
      <AccessState
        title="Supabase no disponible"
        body="No se puede iniciar la sesion ni cargar datos privados hasta configurar el cliente."
      />
    );
  }

  if (authLoading) {
    return <AccessState title="Cargando sesion" body="Preparando acceso seguro..." />;
  }

  if (!userId) {
    return <AuthPanel supabase={supabase} />;
  }

  if (dataLoading && !hasLoaded) {
    return (
      <AccessState
        title="Cargando tus datos"
        body="Leyendo settings, inversiones, bot y transacciones confirmadas."
      />
    );
  }

  return (
    <main
      id="dashboard"
      className="min-h-screen overflow-x-hidden bg-[var(--background)] text-stone-950"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3.5 px-4 py-3 sm:px-8 sm:py-4 lg:px-10">
        <header className="relative max-w-[calc(100vw-2rem)] rounded-lg border border-[var(--navigation-border)] bg-[var(--navigation)] px-4 py-2.5 text-white shadow-sm sm:max-w-none sm:px-5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 lg:grid-cols-[auto_minmax(0,1fr)_auto_auto] lg:gap-x-5">
            <h1 className="text-base font-semibold tracking-tight text-white">
              Libertad OS
            </h1>

            <div className="col-span-2 row-start-3 mt-1.5 flex min-w-0 items-center lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:mt-0">
              <nav
                className="libertad-scroll flex min-w-0 flex-1 gap-3 overflow-x-auto"
                aria-label="Secciones principales"
              >
                {mainNavigationModules.map((module) => (
                  <button
                    key={module.id}
                    aria-pressed={activeSection === module.id}
                    className={`shrink-0 border-b-2 px-0.5 py-2 text-sm font-semibold transition-colors focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 ${
                      activeSection === module.id
                        ? "border-emerald-300 text-white"
                        : "border-transparent text-stone-300 hover:text-white"
                    }`}
                    type="button"
                    onClick={() => selectSection(module.id)}
                  >
                    {module.label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="col-start-1 row-start-2 lg:col-start-3 lg:row-start-1">
              <NavigationStatus loading={dataLoading} status={saveStatus} />
            </div>

            <div className="col-start-2 row-start-1 row-span-2 flex items-center gap-2 lg:col-start-4 lg:row-span-1">
              <div ref={advancedMenuRef}>
                <button
                  ref={advancedMenuButtonRef}
                  aria-controls="advanced-navigation-menu"
                  aria-expanded={advancedMenuOpen}
                  aria-pressed={isAdvancedSection}
                  className={`${headerButtonClass} ${
                    isAdvancedSection
                      ? "border-emerald-300/60 bg-emerald-300/10 text-emerald-100"
                      : headerButtonDefaultClass
                  }`}
                  type="button"
                  onClick={() => setAdvancedMenuOpen((open) => !open)}
                >
                  Avanzado
                </button>

                {advancedMenuOpen ? (
                  <div
                    className="absolute right-4 top-full z-20 mt-2 max-h-[65dvh] w-60 overflow-y-auto rounded-md border border-stone-700 bg-stone-900 p-1.5 shadow-lg sm:right-5"
                    id="advanced-navigation-menu"
                  >
                    <label className="mb-1 flex items-center justify-between gap-2 border-b border-white/15 px-3 pb-2 pt-1 text-sm font-semibold">
                      Apariencia
                      <select
                        className="min-h-10 rounded-md border border-white/20 bg-stone-900 px-1 text-sm text-white [color-scheme:dark] focus-visible:outline-2 focus-visible:outline-emerald-300"
                        defaultValue={document.documentElement.dataset.theme ?? "dark"}
                        onChange={(event) => {
                          const theme = event.currentTarget.value;
                          document.documentElement.dataset.theme = theme;
                          try {
                            localStorage.setItem("libertad.appearance", theme);
                          } catch {
                            // Keep the selection for this page if storage is blocked.
                          }
                        }}
                      >
                        <option value="dark">Oscuro</option>
                        <option value="light">Claro</option>
                        <option value="system">Automático</option>
                      </select>
                    </label>
                    {advancedNavigationModules.map((module) => (
                      <button
                        key={module.id}
                        aria-pressed={activeSection === module.id}
                        className={`grid min-h-11 w-full rounded-sm px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-emerald-300 ${
                          activeSection === module.id
                            ? "bg-[white]/10 text-white"
                            : "text-stone-200 hover:bg-[white]/[0.06]"
                        }`}
                        type="button"
                        onClick={() => {
                          selectSection(module.id);
                          setAdvancedMenuOpen(false);
                        }}
                      >
                        <span className="text-sm font-semibold">
                          {module.label}
                        </span>
                        <span className="text-xs leading-5 text-stone-400">
                          {module.description}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <button
                className={`${headerButtonClass} ${headerButtonDefaultClass}`}
                type="button"
                onClick={handleSignOut}
              >
                Salir
              </button>
            </div>
          </div>

          {loadError || saveError ? (
            <p
              aria-live="polite"
              className="mt-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-950"
            >
              {loadError || saveError}
            </p>
          ) : null}
        </header>

        {missingCurrencies.length > 0 ? (
          <p role="status" className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            Los totales en USD excluyen registros sin cotización en {missingCurrencies.join(", ")}.
            Revisá la moneda en Notas o Gastos fijos.
          </p>
        ) : null}
        <div
          id={`${activeSection}-view`}
          ref={sectionViewRef}
          tabIndex={-1}
          className="grid gap-5 scroll-mt-6 focus:outline-none"
          aria-live="polite"
        >
          {activeSection === "dashboard" ? (
            <DashboardOverview
              showGettingStarted={isGuidedEmptyState}
              netWorth={hasRecordedBalances ? effectiveInputs.netWorth : null}
              investedCapital={hasRecordedBalances ? effectiveInputs.investedCapital : null}
              margin={financialMargin}
              progress={{
                freedomNumber: metrics.target,
                freedomProgressPercent: metrics.completed,
              }}
              roadmap={wealthRoadmap}
              transactions={allConfirmedTransactions}
              onNavigate={handleOverviewLink}
              onRestoreMilestone={handleRestoreRoadmapMilestone}
              onSaveMilestone={handleSaveRoadmapMilestone}
            />
          ) : null}

          {activeSection === "notas" ? (
            <FinancialNotesModule
              investmentDestinations={noteInvestmentDestinations}
              supabase={supabase}
              userId={userId}
              transactions={allConfirmedTransactions}
              onTransactionsChange={setConfirmedTransactions}
            />
          ) : null}

          {activeSection === "vida" ? (
            <LifeSectionPanel supabase={supabase} userId={userId} />
          ) : null}

          {activeSection === "cartera" ? (
            <section className="grid gap-5">
              <SectionSubnavigation
                activeItem={investmentSubsection}
                items={INVESTMENT_SUBSECTIONS}
                label="Inversiones"
                sectionId="cartera"
                onSelect={selectInvestmentSubsection}
              />
              <div id={`cartera-${investmentSubsection}-view`}>
                {investmentSubsection === "objetivo" ? (
                  <>
                  <div className="libertad-surface rounded-lg p-5 sm:p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-emerald-800">
                          Numero de libertad financiera
                        </p>
                        <p className="libertad-number mt-2 break-words text-4xl font-semibold leading-tight text-stone-950 sm:text-5xl">
                          {hasFreedomTarget ? currencyFormatter.format(metrics.target) : "Sin gasto mensual"}
                        </p>
                        <p className="mt-2 max-w-xl text-sm leading-6 text-stone-600">
                          Gasto mensual deseado &times; 12 &times; 25.
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-medium text-stone-600">Progreso hacia la libertad</p>
                        <p className="libertad-number mt-1 text-2xl font-semibold text-stone-950">
                          {formatGoalProgress(metrics.completed, metrics.target)}
                        </p>
                        <p className="mt-1 text-xs text-stone-500">
                          {hasProgressCalculation
                            ? `${currencyFormatter.format(metrics.currentFreedomCapital)} / ${currencyFormatter.format(metrics.target)}`
                            : "Capital invertido"}
                        </p>
                      </div>
                    </div>
                  </div>
                  <TargetPortfolioPanel
                    analysis={targetPortfolio}
                    botAnalysis={botOperaAnalysis}
                    botInvestment={botOperaInvestment}
                    hiddenAssetClasses={portfolioSettings.hiddenAssetClasses}
                    manualAmounts={portfolioSettings.manualAmounts}
                    onBotFieldChange={updateBotOperaField}
                    onBotMonthlyResultChange={updateBotOperaMonthlyResult}
                    onBotMonthAdd={addBotOperaMonth}
                    onBotMonthRemove={removeBotOperaMonth}
                    onCustomAssetAdd={addPortfolioCustomAsset}
                    onCustomAssetChange={updatePortfolioCustomAsset}
                    onCustomAssetRemove={removePortfolioCustomAsset}
                    onBaseAssetRemove={removePortfolioBaseAsset}
                    onBaseAssetRestore={restorePortfolioBaseAsset}
                    onManualAmountChange={updatePortfolioManualAmount}
                    onTargetChange={updatePortfolioTarget}
                  />
                  </>
                ) : (
                  <StockPortfolioPanel supabase={supabase} userId={userId} />
                )}
              </div>
            </section>
          ) : null}

          {activeSection === "negocios" ? (
            <OwnedBusinessesPanel
              businesses={ownedBusinesses}
              summary={ownedBusinessesSummary}
              onAdd={addOwnedBusiness}
              onChange={updateOwnedBusiness}
              onRemove={removeOwnedBusiness}
            />
          ) : null}

          {activeSection === "politica" ? (
            <section className="grid gap-5">
              <SectionSubnavigation
                activeItem={policySubsection}
                items={POLICY_SUBSECTIONS}
                label="Política"
                sectionId="politica"
                onSelect={selectPolicySubsection}
              />
              <div id={`politica-${policySubsection}-view`}>
                {policySubsection === "reglas" ? (
                  <InvestmentPolicyPanel
                    portfolio={targetPortfolio}
                    policy={targetPortfolio.policy}
                    onCustomRuleAdd={addInvestmentPolicyCustomRule}
                    onCustomRuleChange={updateInvestmentPolicyCustomRule}
                    onCustomRuleRemove={removeInvestmentPolicyCustomRule}
                    onMarkReviewed={markInvestmentPolicyReviewed}
                    onPolicyChange={updateInvestmentPolicy}
                    onRuleRemove={removeInvestmentPolicyRule}
                    onRuleTitleChange={updateInvestmentPolicyRuleTitle}
                  />
                ) : null}
                {policySubsection === "distribucion" ? (
                  <IncomeDistributionPanel
                    actualInvestment={monthlyReview.investmentAmount}
                    buckets={incomeDistribution}
                    incomeSource={financialMargin.marginIncomeSource}
                    monthlyIncome={monthlyReview.monthlyIncome}
                    onAdd={addIncomeDistributionBucket}
                    onApplyExample={applyIncomeDistributionExample}
                    onChange={updateIncomeDistributionBucket}
                    onRemove={removeIncomeDistributionBucket}
                  />
                ) : null}
              </div>
            </section>
          ) : null}

          {activeSection === "palancas" ? (
            <section className="grid gap-5">
              <SectionSubnavigation
                activeItem={freedomSubsection}
                items={FREEDOM_SUBSECTIONS}
                label="Libertad"
                sectionId="palancas"
                onSelect={selectFreedomSubsection}
              />
              {freedomSubsection === "objetivo" ? (
              <section
                className="libertad-surface rounded-lg p-5 sm:p-6"
                id="palancas-objetivo-view"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-emerald-800">
                      Numero de libertad financiera
                    </p>
                    <p className="libertad-number mt-2 break-words text-4xl font-semibold leading-tight text-stone-950 sm:text-5xl">
                      {hasFreedomTarget
                        ? currencyFormatter.format(metrics.target)
                        : "Sin gasto mensual"}
                    </p>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-stone-600">
                      Capital de inversiones necesario para sostener tu gasto
                      mensual: gasto mensual deseado x 12 x 25.
                    </p>
                  </div>
                  <div className="shrink-0 rounded-md border border-stone-200 bg-stone-950 px-4 py-3 text-left text-white">
                    <p className="text-sm font-medium text-stone-300">
                      Falta para la meta
                    </p>
                    <p className="libertad-number mt-1 text-2xl font-semibold text-white">
                      {hasProgressCalculation
                        ? currencyFormatter.format(metrics.remaining)
                        : "Sin calcular"}
                    </p>
                  </div>
                </div>

                <div className="mt-8 rounded-lg border border-stone-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-4 text-sm font-medium">
                    <span className="text-stone-600">Progreso hacia la libertad</span>
                    <span className="libertad-number text-lg font-semibold text-stone-950">
                      {formatGoalProgress(metrics.completed, metrics.target)}
                    </span>
                  </div>
                  <div
                    aria-label="Progreso hacia la libertad"
                    aria-valuetext={formatGoalProgress(metrics.completed, metrics.target)}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={
                      hasProgressCalculation
                        ? Math.min(100, Math.max(0, metrics.completed))
                        : 0
                    }
                    className="libertad-meter mt-4 h-5"
                    role="progressbar"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--positive)]"
                      style={{
                        width: `${
                          hasProgressCalculation
                            ? Math.min(100, Math.max(0, metrics.completed))
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <div className="mt-3 flex justify-between text-xs font-medium text-stone-500">
                    <span>Hoy</span>
                    <span>50%</span>
                    <span>Libertad</span>
                  </div>
                </div>

                <div className="libertad-card-grid mt-7 grid gap-3">
                  <MetricCard
                    label="Gasto anual"
                    value={
                      hasFreedomTarget
                        ? currencyFormatter.format(metrics.annual)
                        : "Sin cargar"
                    }
                  />
                  <MetricCard
                    label="Tiempo estimado"
                    value={hasProgressCalculation ? yearsLabel : "Sin calcular"}
                    tone="blue"
                  />
                  <MetricCard
                    label="Capital hacia libertad"
                    value={currencyFormatter.format(
                      metrics.currentFreedomCapital,
                    )}
                    detail="Capital invertido y productivo usado para calcular la libertad financiera."
                    tone="blue"
                  />
                </div>
              </section>
              ) : null}

              {freedomSubsection === "trayectorias" ? (
                <div id="palancas-trayectorias-view">
                  <FinancialTrajectoriesPanel
                    investedCapital={effectiveInputs.investedCapital}
                  />
                </div>
              ) : null}

              {freedomSubsection === "retiro" ? (
                <div id="palancas-retiro-view">
                  <PartialWithdrawalPanel
                    investedCapital={effectiveInputs.investedCapital}
                    monthlyWorkIncome={effectiveInputs.estimatedMonthlyIncome}
                    netWorth={effectiveInputs.netWorth}
                    policyActive={targetPortfolio.policy.customRules.some(
                      (rule) => rule.id === PARTIAL_WITHDRAWAL_POLICY_RULE_ID,
                    )}
                    onActivatePolicy={activatePartialWithdrawalPolicy}
                  />
                </div>
              ) : null}

              {freedomSubsection === "palancas" ? (
                <div id="palancas-palancas-view">
                  <FireLeversPanel summary={transactionSummary} />
                </div>
              ) : null}
            </section>
          ) : null}

          {activeSection === "revision" ? (
            <section className="grid gap-5">
              <SectionSubnavigation
                activeItem={reviewSubsection === "movimientos" ? "movimientos" : "mes"}
                items={REVIEW_SUBSECTIONS}
                label="Revisión"
                sectionId="revision"
                onSelect={selectReviewSubsection}
              />
              {reviewSubsection !== "movimientos" ? (
                <div className="grid gap-3" id="revision-mes-view">
                  {closureUpdates.map(({ monthKey, count }) => (
                    <div
                      className="libertad-surface flex flex-wrap items-center justify-between gap-x-4 rounded-lg px-4 py-1.5 text-sm"
                      key={monthKey}
                    >
                      <p className="first-letter:uppercase">
                        {monthlyReviewMonthLabel(monthKey)} tiene {count} {count === 1 ? "movimiento nuevo" : "movimientos nuevos"}.
                      </p>
                      <button
                        aria-label={`Revisar cierre de ${monthlyReviewMonthLabel(monthKey)}`}
                        className="min-h-11 text-sm font-semibold text-emerald-800 underline"
                        type="button"
                        onClick={() => openClosureForMonth(monthKey)}
                      >
                        Revisar cierre
                      </button>
                    </div>
                  ))}
                  <MonthlyReviewPanel
                    analysis={monthlyReview}
                    incomeDistribution={incomeDistribution}
                    margin={financialMargin}
                    transactions={confirmedTransactions}
                    onNavigate={handleOverviewLink}
                  />
                  <button
                    aria-controls="revision-cierre-view"
                    aria-expanded={viewingClosure}
                    className="libertad-surface flex min-h-11 items-center justify-between gap-3 rounded-lg px-4 py-2.5 text-left text-sm font-semibold text-stone-950 hover:bg-stone-50"
                    type="button"
                    onClick={() => selectReviewSubsection(viewingClosure ? "mes" : "cierre")}
                  >
                    <span id="revision-cierre-label">Historial mensual</span>
                    <svg
                      aria-hidden="true"
                      className={`shrink-0 text-stone-500 ${viewingClosure ? "rotate-180" : ""}`}
                      fill="none"
                      height="16"
                      viewBox="0 0 16 16"
                      width="16"
                    >
                      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                  </button>
                  <div
                    aria-labelledby="revision-cierre-label"
                    hidden={!viewingClosure}
                    id="revision-cierre-view"
                    ref={closureHistoryRef}
                    role="region"
                    tabIndex={-1}
                  >
                    {viewingClosure || hasOpenedClosureHistory ? (
                      <MonthlyFinancialClosurePanel
                        key={`${selectedClosureMonth}-${selectedMonthlyClosure?.updatedAt ?? "draft"}`}
                        busy={monthlyClosureStatus === "saving"}
                        error={monthlyClosureError}
                        generatedDraft={generatedMonthlyClosure}
                        hasMonthData={
                          Boolean(selectedMonthlyClosure) ||
                          selectedClosureHasConfirmedActivity ||
                          (generatedMonthlyClosure.summary.priorDebtPayments ?? 0) > 0 ||
                          (generatedMonthlyClosure.summary.fixedExpensesOutsideNotes ?? 0) > 0
                        }
                        previousClosure={previousMonthlyClosure}
                        savedClosure={selectedMonthlyClosure}
                        pendingAtCapture={selectedAutomaticSource?.pending_count}
                        estimatedFixedConversion={selectedAutomaticSource?.estimated_fixed_conversion}
                        hasLateMovements={closureUpdates.some(
                          (update) => update.monthKey === selectedClosureMonth,
                        )}
                        selectedMonthKey={selectedClosureMonth}
                        transactions={confirmedTransactions}
                        onClose={handleCloseMonthlyClosure}
                        onMonthChange={(monthKey) => {
                          if (/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) {
                            setSelectedClosureMonth(monthKey);
                            setMonthlyClosureError("");
                          }
                        }}
                        onReopen={handleReopenMonthlyClosure}
                        onRefresh={handleUpdateAutomaticClosure}
                        onSaveDraft={handleSaveMonthlyClosureDraft}
                      />
                    ) : null}
                  </div>
                </div>
              ) : null}
              {reviewSubsection === "movimientos" ? (
                <div id="revision-movimientos-view">
                  <ConfirmedMovementsPanel
                    transactions={allConfirmedTransactions}
                    onNavigate={handleOverviewLink}
                  />
                </div>
              ) : null}
            </section>
          ) : null}

          {activeSection === "configuracion" ? (
            <section className="grid gap-5">
              <SectionSubnavigation
                activeItem={settingsSubsection}
                items={SETTINGS_SUBSECTIONS}
                label="Configuración"
                sectionId="configuracion"
                onSelect={selectSettingsSubsection}
              />
              {settingsSubsection === "notificaciones" ? (
                <div id="configuracion-notificaciones-view">
                  <NotificationSettingsPanel
                    supabase={supabase}
                    userId={userId}
                  />
                </div>
              ) : null}
              {settingsSubsection === "apple-pay" ? (
                <div id="configuracion-apple-pay-view">
                  <ApplePaySettingsPanel supabase={supabase} />
                </div>
              ) : null}
              {settingsSubsection === "datos" ? (
              <section
                className="libertad-surface rounded-lg p-5 sm:p-6"
                id="configuracion-datos-view"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="max-w-3xl">
                    <h2 className="text-xl font-semibold text-stone-950">
                      Datos base
                    </h2>
                  </div>
                  <p className="text-sm font-medium text-stone-500">
                    Guardado automatico
                  </p>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <div className="grid gap-2">
                    <span className="text-sm font-medium text-stone-700">
                      Patrimonio actual
                    </span>
                    <div className="rounded-md border border-stone-200 bg-stone-50 px-3 py-3">
                      <p className="libertad-number text-sm font-semibold text-stone-950">
                        {currencyFormatter.format(effectiveInputs.netWorth)}
                      </p>
                    </div>
                    <span className="text-xs leading-5 text-stone-500">
                      Activos e inversiones menos deudas. Actualizá el efectivo
                      y las cuentas bancarias en Patrimonio.
                    </span>
                  </div>

                  <div className="grid gap-2">
                    <span className="text-sm font-medium text-stone-700">
                      Capital de inversiones
                    </span>
                    <div className="rounded-md border border-stone-200 bg-stone-50 px-3 py-3">
                      <p className="libertad-number text-sm font-semibold text-stone-950">
                        {currencyFormatter.format(
                          effectiveInputs.investedCapital,
                        )}
                      </p>
                    </div>
                    <span className="text-xs leading-5 text-stone-500">
                      Incluye la cartera y el valor neto de los activos productivos.
                      Si la cartera está vacía, se usa el capital base guardado.
                    </span>
                  </div>

                  {fields
                    .filter((field) => field.id !== "investedCapital")
                    .map((field) => (
                      <label key={field.id} className="grid gap-2">
                        <span className="text-sm font-medium text-stone-700">
                          {field.label}
                        </span>
                        <div className={inputShellClass}>
                          {field.prefix ? (
                            <span className="mr-2 text-sm font-semibold text-stone-500">
                              {field.prefix}
                            </span>
                          ) : null}
                          <input
                            autoComplete="off"
                            className={inputClass}
                            inputMode="decimal"
                            min="0"
                            name={field.id}
                            placeholder={field.placeholder}
                            step={field.step}
                            type="number"
                            value={
                              baseFinancialInputKeys.includes(
                                field.id as (typeof baseFinancialInputKeys)[number],
                              ) && inputs[field.id] === 0
                                ? ""
                                : inputs[field.id]
                            }
                            onChange={(event) =>
                              updateInput(field.id, event.target.value)
                            }
                          />
                          {field.suffix ? (
                            <span className="ml-2 text-sm font-semibold text-stone-500">
                              {field.suffix}
                            </span>
                          ) : null}
                        </div>
                        {field.description ? (
                          <span className="text-xs leading-5 text-stone-500">
                            {field.description}
                          </span>
                        ) : null}
                      </label>
                    ))}
                </div>
              </section>
              ) : null}

              {settingsSubsection === "patrimonio" ? (
                <div id="configuracion-patrimonio-view">
                  <WealthAssetsPanel
                    assets={wealthAssets}
                    summary={wealthAssetsSummary}
                    onAdd={addWealthAsset}
                    onChange={updateWealthAsset}
                    onRemove={removeWealthAsset}
                  />
                </div>
              ) : null}

              {settingsSubsection === "gastos" ? (
                <div id="configuracion-gastos-view">
                  <FixedMonthlyExpensesPanel
                    actionStatus={fixedExpenseStatus}
                    draftText={fixedExpenseDraftText}
                    editingExpenseId={editingFixedExpenseId}
                    editDraft={fixedExpenseEditDraft}
                    error={fixedExpenseError}
                    expenses={allFixedMonthlyExpenses}
                    loading={dataLoading && !hasLoaded}
                    uyuPerUsdRate={uyuPerUsdRate}
                    onCancelEdit={() => setEditingFixedExpenseId("")}
                    onCreate={handleCreateFixedExpense}
                    onDelete={removeFixedExpense}
                    onDraftTextChange={setFixedExpenseDraftText}
                    onEditDraftChange={setFixedExpenseEditDraft}
                    onSaveEdit={saveEditedFixedExpense}
                    onStartEdit={startEditingFixedExpense}
                    onToggle={toggleFixedExpense}
                  />
                </div>
              ) : null}
            </section>
          ) : null}

          {activeSection === "roadmap" ? (
            <WealthRoadmapPanel
              analysis={wealthRoadmap}
              confirmedExpenseImpact={transactionSummary.confirmedExpenses}
              monthlyContribution={inputs.monthlyContribution}
              simulatedContribution={roadmapSimulatedContribution}
              onSimulatedContributionChange={updateRoadmapSimulatedContribution}
            />
          ) : null}

        </div>
      </div>
    </main>
  );
}
