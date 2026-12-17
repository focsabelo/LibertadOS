import type { SupabaseClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import {
  applyWealthMilestoneUpdate,
  DEFAULT_BOT_OPERA24HS_INVESTMENT,
  DEFAULT_TARGET_PORTFOLIO_SETTINGS,
  DEFAULT_WEALTH_MILESTONES,
  type FreedomInputs,
  type WeeklyExecutionReview,
} from "../src/lib/finance";
import {
  createDashboardSettingsPayload,
  createDefaultDashboardData,
  confirmFinancialNoteWithTransactions,
  loadFinancialNotes,
  normalizeSupabasePersistenceError,
  normalizeDashboardData,
  normalizePersistedFinancialNoteAnalysis,
  saveFinancialNoteDraft,
  weeklyExecutionReviewFromRow,
  weeklyExecutionReviewToRow,
} from "../src/lib/supabase-persistence";
import type {
  ConfirmedFinancialTransaction,
  FinancialNote,
} from "../src/lib/financial-notes";
import { createMoney } from "../src/lib/money";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const userId = "00000000-0000-4000-8000-000000000001";

const legacyAnalysis = normalizePersistedFinancialNoteAnalysis([
  {
    id: "legacy-expense",
    type: "gasto",
    amount: 1000,
    currency: "UYU",
    category: "comida",
    date: "2026-07-01",
    recurring: false,
    impulse: false,
    coreExpense: true,
    intent: "real",
    confidence: "alta",
    freedomImpact: 25000,
    sourceText: "Gaste 1000 pesos en comida",
  },
]);

assertEqual(
  legacyAnalysis[0]?.money.conversionStatus,
  "fallback",
  "legacy persisted analysis restores missing money metadata",
);
assertEqual(
  legacyAnalysis[0]?.freedomImpact,
  25000,
  "legacy persisted analysis preserves the original interpreted result",
);
const inputs: FreedomInputs = {
  netWorth: 123,
  investedCapital: 45,
  estimatedMonthlyIncome: 3000,
  desiredMonthlySpend: 67,
  monthlyContribution: 89,
  expectedAnnualReturn: 5,
};

const payload = createDashboardSettingsPayload({
  userId,
  data: {
    inputs,
    wealthAssets: [
      {
        id: "asset-home",
        name: "Casa",
        category: "vivienda",
        estimatedValue: 100000,
        debtBalance: 20000,
        countsAsInvestmentCapital: false,
      },
    ],
    ownedBusinesses: [
      {
        id: "biz-main",
        name: "Agencia",
        status: "activo",
        monthlyRevenue: 3000,
        monthlyCosts: 800,
        cashBalance: 1200,
        capitalContributed: 5000,
        ownerWithdrawals: 600,
        reinvestedAmount: 400,
        debtBalance: 1000,
        estimatedValue: 15000,
        valuationConfidence: "media",
        monthlyHours: 35,
        notes: "Retiro prudente",
      },
    ],
    roadmapSimulatedContribution: 999,
    onboardingSeen: true,
  },
});

assertEqual(payload.user_id, userId, "dashboard payload carries user_id");
assertEqual(payload.inputs.netWorth, 123, "dashboard payload carries inputs");
assertEqual(
  payload.inputs.wealthAssets[0]?.estimatedValue,
  100000,
  "dashboard payload carries wealth assets",
);
assertEqual(
  payload.inputs.ownedBusinesses[0]?.monthlyRevenue,
  3000,
  "dashboard payload carries owned businesses",
);
assertEqual(
  payload.inputs.estimatedMonthlyIncome,
  3000,
  "dashboard payload carries estimated income assumption",
);
assertEqual(
  payload.roadmap_simulated_contribution,
  999,
  "dashboard payload carries roadmap simulation",
);
assertEqual(payload.onboarding_seen, true, "dashboard payload carries onboarding");

const defaults = createDefaultDashboardData();

assertEqual(
  defaults.portfolioSettings.targets.etf_usa,
  DEFAULT_TARGET_PORTFOLIO_SETTINGS.targets.etf_usa,
  "default portfolio settings are preserved",
);
assertEqual(
  defaults.botOperaInvestment.botNumber,
  DEFAULT_BOT_OPERA24HS_INVESTMENT.botNumber,
  "default bot settings are preserved",
);
assertEqual(
  defaults.botOperaInvestment.initialCapital,
  0,
  "default bot initial capital starts empty",
);
assertEqual(
  defaults.botOperaInvestment.monthlyContribution,
  0,
  "default bot monthly contribution starts empty",
);
assertEqual(
  defaults.botOperaInvestment.monthlyResults.length,
  0,
  "default bot monthly results start empty",
);
assertEqual(defaults.inputs.netWorth, 0, "default net worth starts empty");
assertEqual(defaults.wealthAssets.length, 0, "default wealth assets start empty");
assertEqual(
  defaults.ownedBusinesses.length,
  0,
  "default owned businesses start empty",
);
assertEqual(
  defaults.inputs.investedCapital,
  0,
  "default invested capital starts empty",
);
assertEqual(
  defaults.inputs.desiredMonthlySpend,
  0,
  "default monthly spend starts empty",
);
assertEqual(
  defaults.inputs.estimatedMonthlyIncome,
  0,
  "default estimated monthly income starts empty",
);
assertEqual(
  defaults.inputs.monthlyContribution,
  0,
  "default monthly contribution starts empty",
);

const normalized = normalizeDashboardData({
  settings: {
    inputs: {
      netWorth: 10,
      estimatedMonthlyIncome: 2400,
      wealthAssets: [
        {
          id: "asset-car",
          name: "Auto",
          category: "vehiculo",
          estimatedValue: 20000,
          debtBalance: 5000,
          countsAsInvestmentCapital: false,
        },
      ],
      ownedBusinesses: [
        {
          id: "biz-side",
          name: "Producto digital",
          status: "validando",
          monthlyRevenue: 1000,
          monthlyCosts: 150,
          cashBalance: 700,
          capitalContributed: 2000,
          ownerWithdrawals: 100,
          reinvestedAmount: 250,
          debtBalance: 0,
          estimatedValue: 6000,
          valuationConfidence: "baja",
          monthlyHours: 20,
          notes: "Todavia experimental",
        },
      ],
    },
  },
  portfolio: {
    targets: {
      etf_usa: 60,
    },
  },
  bot: {
    monthlyResults: [{ month: "2026-05", contribution: 250, amount: 12 }],
  },
});

assertEqual(normalized.inputs.netWorth, 10, "partial settings override defaults");
assertEqual(
  normalized.wealthAssets[0]?.debtBalance,
  5000,
  "partial settings normalize wealth assets",
);
assertEqual(
  normalized.ownedBusinesses[0]?.estimatedValue,
  6000,
  "partial settings normalize owned businesses",
);
assertEqual(
  normalized.inputs.estimatedMonthlyIncome,
  2400,
  "partial settings preserve estimated monthly income",
);
assertEqual(
  normalized.portfolioSettings.targets.etf_usa,
  60,
  "partial portfolio overrides defaults",
);
assertEqual(
  normalized.portfolioSettings.targets.oro,
  DEFAULT_TARGET_PORTFOLIO_SETTINGS.targets.oro,
  "missing portfolio fields fall back to defaults",
);
assertEqual(
  normalized.botOperaInvestment.monthlyResults[0]?.amount,
  12,
  "partial bot rows normalize monthly results",
);
assertEqual(
  normalized.botOperaInvestment.monthlyResults[0]?.contribution,
  250,
  "partial bot rows preserve monthly contribution",
);
assert(
  normalized.roadmapSimulatedContribution === 0,
  "missing roadmap simulation starts empty",
);
assertEqual(
  normalized.roadmapMilestones,
  undefined,
  "missing roadmap milestones stay undefined to use defaults",
);

const customMilestones = applyWealthMilestoneUpdate(
  DEFAULT_WEALTH_MILESTONES,
  "bot_10k",
  {
    label: "Bot 5K",
    basis: "bot_operational_capital",
    targetAmount: 5000,
  },
);
const payloadWithMilestones = createDashboardSettingsPayload({
  userId,
  data: {
    inputs,
    wealthAssets: [],
    ownedBusinesses: [],
    roadmapMilestones: customMilestones,
    roadmapSimulatedContribution: 0,
    onboardingSeen: true,
  },
});
assertEqual(
  payloadWithMilestones.inputs.roadmapMilestones?.[0]?.label,
  "Bot 5K",
  "dashboard payload carries customized roadmap milestones",
);
assertEqual(
  payloadWithMilestones.inputs.roadmapMilestones?.[0]?.targetAmount,
  5000,
  "dashboard payload carries customized roadmap milestone target",
);
const restoredDashboardWithMilestones = normalizeDashboardData({
  settings: {
    inputs: {
      roadmapMilestones: payloadWithMilestones.inputs.roadmapMilestones,
    },
  },
});
assertEqual(
  restoredDashboardWithMilestones.roadmapMilestones?.[0]?.label,
  "Bot 5K",
  "normalizeDashboardData restores customized roadmap milestones",
);
assertEqual(
  normalizeDashboardData({
    settings: { inputs: { roadmapMilestones: [] } },
  }).roadmapMilestones,
  undefined,
  "empty persisted roadmap milestones fall back to defaults",
);

const legacyBitcoinTargets = {
  etf_usa: 40,
  etf_europa: 20,
  emergentes: 15,
  oro: 10,
  bitcoin: 5,
  bienes_raices: 5,
  bot_especulacion: 5,
};

const migratedLegacyEtfTargets = normalizeDashboardData({
  portfolio: {
    targets: legacyBitcoinTargets,
  },
});

assertEqual(
  migratedLegacyEtfTargets.portfolioSettings.targets.etf_usa,
  25,
  "legacy default portfolio migrates ETF USA to equal allocation",
);
assertEqual(
  migratedLegacyEtfTargets.portfolioSettings.targets.etf_europa,
  25,
  "legacy default portfolio migrates ETF Europa to equal allocation",
);
assertEqual(
  migratedLegacyEtfTargets.portfolioSettings.targets.emergentes,
  25,
  "legacy default portfolio migrates emerging markets to equal allocation",
);
assertEqual(
  migratedLegacyEtfTargets.portfolioSettings.targets.cripto,
  5,
  "legacy bitcoin target migrates to the cripto asset class",
);

const normalizedCustomPortfolio = normalizeDashboardData({
  portfolio: {
    targets: {
      hiddenAssetClasses: ["oro", "custom-ignorada"],
      customAssets: [
        {
          id: "custom-letras",
          label: "Letras Uruguay",
          targetPercent: 8,
          currentAmount: 2500,
        },
      ],
    } as never,
  },
});

assertEqual(
  normalizedCustomPortfolio.portfolioSettings.customAssets[0]?.label,
  "Letras Uruguay",
  "portfolio custom assets are restored from targets metadata",
);
assertEqual(
  normalizedCustomPortfolio.portfolioSettings.customAssets[0]?.currentAmount,
  2500,
  "portfolio custom assets preserve current amount",
);
assertEqual(
  normalizedCustomPortfolio.portfolioSettings.hiddenAssetClasses.includes("oro"),
  true,
  "portfolio hidden base assets are restored from targets metadata",
);
assertEqual(
  (normalizedCustomPortfolio.portfolioSettings.hiddenAssetClasses as string[]).includes(
    "custom-ignorada",
  ),
  false,
  "portfolio hidden base assets ignore unknown ids",
);

const normalizedLegacyNetWorth = normalizeDashboardData({
  settings: {
    inputs: {
      netWorth: 1991,
      investedCapital: 0,
    },
  },
});

assertEqual(
  normalizedLegacyNetWorth.inputs.netWorth,
  0,
  "legacy manual net worth is removed from hidden inputs",
);
assertEqual(
  normalizedLegacyNetWorth.wealthAssets[0]?.name,
  "Patrimonio manual heredado",
  "legacy manual net worth becomes a visible wealth asset",
);
assertEqual(
  normalizedLegacyNetWorth.wealthAssets[0]?.estimatedValue,
  1991,
  "legacy manual net worth keeps its amount as a visible asset",
);

const missingTableError = normalizeSupabasePersistenceError({
  code: "PGRST205",
  message:
    "Could not find the table 'public.dashboard_settings' in the schema cache",
});
assert(
  missingTableError.message.includes("Falta aplicar una migracion"),
  "missing table error explains migration action",
);
assert(
  missingTableError.message.includes("public.dashboard_settings"),
  "missing table error names table when available",
);

const missingFunctionError = normalizeSupabasePersistenceError({
  code: "PGRST202",
  message: "Could not find the function public.confirm_financial_note",
});
assert(
  missingFunctionError.message.includes(
    "20260705130000_add_financial_note_movement_date.sql",
  ),
  "missing note RPC error points to its latest migration",
);

const missingMovementDateColumnError = normalizeSupabasePersistenceError({
  code: "PGRST204",
  message:
    "Could not find the 'movement_date' column of 'financial_notes' in the schema cache",
});
assert(
  missingMovementDateColumnError.message.includes(
    "20260705130000_add_financial_note_movement_date.sql",
  ),
  "missing movement date column points to its migration",
);

const missingMonthlyClosureFunctionError = normalizeSupabasePersistenceError({
  code: "PGRST202",
  message:
    "Could not find the function public.close_monthly_financial_closure",
});
assert(
  missingMonthlyClosureFunctionError.message.includes(
    "20260705120000_create_monthly_financial_closures.sql",
  ),
  "missing monthly closure RPC points to its migration",
);

const weeklyReview: WeeklyExecutionReview = {
  weekKey: "2026-W25",
  completedItemIds: ["review_income", "define_weekly_action"],
};
const weeklyReviewRow = weeklyExecutionReviewToRow(userId, weeklyReview);

assertEqual(
  weeklyReviewRow.user_id,
  userId,
  "weekly review row carries user_id",
);
assertEqual(
  weeklyReviewRow.week_key,
  "2026-W25",
  "weekly review row carries week key",
);
assertEqual(
  weeklyReviewRow.completed_item_ids.length,
  2,
  "weekly review row carries completed ids",
);

const mappedWeeklyReview = weeklyExecutionReviewFromRow({
  week_key: weeklyReviewRow.week_key,
  completed_item_ids: weeklyReviewRow.completed_item_ids,
});

assertEqual(
  mappedWeeklyReview.weekKey,
  "2026-W25",
  "mapped weekly review restores week key",
);
assertEqual(
  mappedWeeklyReview.completedItemIds[1],
  "define_weekly_action",
  "mapped weekly review restores completed ids",
);

const note: FinancialNote = {
  id: "00000000-0000-4000-8000-000000000201",
  folder: "Captura rapida",
  currency: "UYU",
  title: "Gaste 100 en comida",
  body: "Gaste 100 en comida",
  movementDate: "2026-06-19",
  createdAt: "2026-06-20T12:00:00.000Z",
  updatedAt: "2026-06-20T12:01:00.000Z",
  analysis: [],
  confirmedTransactionIds: ["00000000-0000-4000-8000-000000000301"],
  pendingReconfirmation: false,
};

const transaction: ConfirmedFinancialTransaction = {
  id: "00000000-0000-4000-8000-000000000301",
  noteId: note.id,
  noteTitle: note.title,
  type: "gasto",
  amount: 100,
  currency: "USD",
  money: createMoney({
    amount: 100,
    currency: "USD",
  }),
  category: "comida",
  date: "2026-06-20",
  recurring: false,
  impulse: false,
  coreExpense: true,
  intent: "real",
  confidence: "alta",
  freedomImpact: 2500,
  sourceText: "Gaste 100 en comida",
  ignored: false,
  usdConversion: {
    originalAmount: 100,
    originalCurrency: "UYU",
    convertedAmount: 2.5,
    convertedCurrency: "USD",
    rate: 40,
    date: "2026-06-20",
    source: "DolarAPI Uruguay",
  },
  confirmedAt: "2026-06-20T12:02:00.000Z",
};

type RpcCall = {
  name: string;
  args: Record<string, unknown>;
};

function createRpcOnlySupabase(error?: Error) {
  const calls: RpcCall[] = [];

  return {
    calls,
    client: {
      rpc(name: string, args: Record<string, unknown>) {
        calls.push({ name, args });
        return Promise.resolve({ error: error ?? null });
      },
      from(table: string) {
        throw new Error(`Unexpected table write to ${table}`);
      },
    } as unknown as SupabaseClient,
  };
}

async function assertRejects(
  action: () => Promise<unknown>,
  expectedMessage: string,
) {
  try {
    await action();
  } catch (error) {
    assert(
      error instanceof Error && error.message.includes(expectedMessage),
      `expected error to include "${expectedMessage}", received "${
        error instanceof Error ? error.message : String(error)
      }"`,
    );
    return;
  }

  throw new Error(`expected action to reject with "${expectedMessage}"`);
}

async function runAsyncCases() {
  const draftClient = {
    from() { return this; },
    select() { return this; },
    eq() { return this; },
    order() {
      return { data: [{
        body: "Gasté 200 en comida", currency: "USD", confirmed_transaction_ids: [],
        updated_at: transaction.confirmedAt, analysis: [{ ...transaction, ignored: true }],
      }] };
    },
  } as unknown as SupabaseClient;
  const [restored] = await loadFinancialNotes(draftClient, userId);
  assert(restored.analysis[0].ignored && restored.analysis[0].amount === 100, "Restore reviewed drafts without overwriting corrections");
  const confirmationSupabase = createRpcOnlySupabase();
  await confirmFinancialNoteWithTransactions(
    confirmationSupabase.client,
    userId,
    note,
    [transaction],
  );

  assertEqual(
    confirmationSupabase.calls.length,
    1,
    "confirm note uses one RPC call",
  );
  assertEqual(
    confirmationSupabase.calls[0].name,
    "confirm_financial_note",
    "confirm note uses atomic RPC",
  );
  assertEqual(
    (confirmationSupabase.calls[0].args.p_transactions as unknown[]).length,
    1,
    "confirm note sends transactions with the note",
  );
  assertEqual(
    (
      confirmationSupabase.calls[0].args.p_transactions as {
        usd_conversion?: unknown;
      }[]
    )[0].usd_conversion instanceof Object,
    true,
    "confirm note sends USD conversion metadata",
  );
  assertEqual(
    confirmationSupabase.calls[0].args.p_currency,
    "UYU",
    "confirm note sends note currency",
  );
  assertEqual(
    confirmationSupabase.calls[0].args.p_movement_date,
    "2026-06-19",
    "confirm note sends the visible movement date",
  );

  const pendingConfirmationSupabase = createRpcOnlySupabase();
  const pendingPurchaseId = "00000000-0000-4000-8000-000000000099";
  await confirmFinancialNoteWithTransactions(
    pendingConfirmationSupabase.client,
    userId,
    note,
    [transaction],
    { pendingPurchaseId },
  );
  assertEqual(
    pendingConfirmationSupabase.calls[0].name,
    "confirm_financial_note_and_resolve_purchase",
    "linked notes use the atomic pending-purchase RPC",
  );
  assertEqual(
    pendingConfirmationSupabase.calls[0].args.p_purchase_id,
    pendingPurchaseId,
    "linked confirmation sends only its pending purchase id",
  );

  const failedConfirmationSupabase = createRpcOnlySupabase(
    new Error("network unavailable"),
  );
  await assertRejects(
    () =>
      confirmFinancialNoteWithTransactions(
        failedConfirmationSupabase.client,
        userId,
        note,
        [transaction],
      ),
    "No se pudo confirmar la nota",
  );

  const draftSupabase = createRpcOnlySupabase();
  await saveFinancialNoteDraft(draftSupabase.client, userId, {
    ...note,
    confirmedTransactionIds: [],
    pendingReconfirmation: true,
  });

  assertEqual(
    draftSupabase.calls[0].name,
    "save_financial_note_draft",
    "confirmed note edits use draft RPC",
  );
  assertEqual(
    draftSupabase.calls[0].args.p_delete_confirmed_transactions,
    true,
    "draft RPC clears persisted transactions when reconfirmation is pending",
  );
  assertEqual(
    draftSupabase.calls[0].args.p_currency,
    "UYU",
    "draft RPC sends note currency",
  );
  assertEqual(
    draftSupabase.calls[0].args.p_movement_date,
    "2026-06-19",
    "draft RPC preserves the visible movement date",
  );
}

const movementDateMigrationPath =
  "supabase/migrations/20260705130000_add_financial_note_movement_date.sql";
const movementDateMigrationSource = existsSync(movementDateMigrationPath)
  ? readFileSync(movementDateMigrationPath, "utf8")
  : "";

assert(
  movementDateMigrationSource.includes(
    "add column if not exists movement_date date",
  ),
  "movement date migration adds the persisted note field",
);
assert(
  movementDateMigrationSource.includes("p_movement_date date") &&
    movementDateMigrationSource.includes("usd_conversion"),
  "movement date RPC migration preserves movement date and USD metadata",
);

runAsyncCases().catch((error) => {
  throw error;
});
