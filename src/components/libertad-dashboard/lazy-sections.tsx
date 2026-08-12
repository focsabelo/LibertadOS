"use client";

import dynamic from "next/dynamic";

export const FinancialNotesModule = dynamic(() =>
  import("@/components/financial-notes-module").then(
    (module) => module.FinancialNotesModule,
  ),
  { loading: SectionLoading },
);
export const LifeSectionPanel = dynamic(() =>
  import("@/components/libertad-dashboard/life-section-panel").then(
    (module) => module.LifeSectionPanel,
  ),
  { loading: SectionLoading },
);
export const TargetPortfolioPanel = dynamic(() =>
  import("@/components/libertad-dashboard/portfolio-panel").then(
    (module) => module.TargetPortfolioPanel,
  ),
  { loading: SectionLoading },
);
export const StockPortfolioPanel = dynamic(() =>
  import("@/components/libertad-dashboard/stock-portfolio-panel").then(
    (module) => module.StockPortfolioPanel,
  ),
  { loading: SectionLoading },
);
export const OwnedBusinessesPanel = dynamic(() =>
  import("@/components/libertad-dashboard/owned-businesses-panel").then(
    (module) => module.OwnedBusinessesPanel,
  ),
  { loading: SectionLoading },
);
export const InvestmentPolicyPanel = dynamic(() =>
  import("@/components/libertad-dashboard/investment-policy-panel").then(
    (module) => module.InvestmentPolicyPanel,
  ),
  { loading: SectionLoading },
);
export const IncomeIncreasePanel = dynamic(() =>
  import("@/components/libertad-dashboard/income-increase-panel").then(
    (module) => module.IncomeIncreasePanel,
  ),
  { loading: SectionLoading },
);
export const FireLeversPanel = dynamic(() =>
  import("@/components/libertad-dashboard/fire-levers-panel").then(
    (module) => module.FireLeversPanel,
  ),
  { loading: SectionLoading },
);
export const PartialWithdrawalPanel = dynamic(() =>
  import("@/components/libertad-dashboard/partial-withdrawal-panel").then(
    (module) => module.PartialWithdrawalPanel,
  ),
  { loading: SectionLoading },
);
export const FinancialTrajectoriesPanel = dynamic(() =>
  import("@/components/libertad-dashboard/financial-trajectories-panel").then(
    (module) => module.FinancialTrajectoriesPanel,
  ),
  { loading: SectionLoading },
);
export const MonthlyReviewPanel = dynamic(() =>
  import("@/components/libertad-dashboard/monthly-review-panel").then(
    (module) => module.MonthlyReviewPanel,
  ),
  { loading: SectionLoading },
);
export const MonthlyFinancialClosurePanel = dynamic(() =>
  import("@/components/libertad-dashboard/monthly-financial-closure-panel").then(
    (module) => module.MonthlyFinancialClosurePanel,
  ),
  { loading: SectionLoading },
);
export const WeeklyExecutionPanel = dynamic(() =>
  import("@/components/libertad-dashboard/weekly-roadmap-panel").then(
    (module) => module.WeeklyExecutionPanel,
  ),
  { loading: SectionLoading },
);
export const FinancialMarginPanel = dynamic(() =>
  import("@/components/libertad-dashboard/financial-health-panels").then(
    (module) => module.FinancialMarginPanel,
  ),
  { loading: SectionLoading },
);
export const WealthAssetsPanel = dynamic(() =>
  import("@/components/libertad-dashboard/wealth-assets-panel").then(
    (module) => module.WealthAssetsPanel,
  ),
  { loading: SectionLoading },
);
export const FixedMonthlyExpensesPanel = dynamic(() =>
  import("@/components/libertad-dashboard/fixed-monthly-expenses-panel").then(
    (module) => module.FixedMonthlyExpensesPanel,
  ),
  { loading: SectionLoading },
);
export const NotificationSettingsPanel = dynamic(() =>
  import("@/components/libertad-dashboard/notification-settings-panel").then(
    (module) => module.NotificationSettingsPanel,
  ),
  { loading: SectionLoading },
);
export const ApplePaySettingsPanel = dynamic(() =>
  import("@/components/libertad-dashboard/apple-pay-settings-panel").then(
    (module) => module.ApplePaySettingsPanel,
  ),
  { loading: SectionLoading },
);
export const WealthRoadmapPanel = dynamic(() =>
  import("@/components/libertad-dashboard/weekly-roadmap-panel").then(
    (module) => module.WealthRoadmapPanel,
  ),
  { loading: SectionLoading },
);

function SectionLoading() {
  return (
    <section
      aria-live="polite"
      className="libertad-surface rounded-lg p-5 text-sm text-stone-600 sm:p-6"
      role="status"
    >
      Cargando modulo...
    </section>
  );
}
