"use client";

import { useState } from "react";

import {
  analyzeInvestmentPolicy,
  type InvestmentPolicyAnalysis,
  type InvestmentPolicyCustomRule,
  type InvestmentPolicyRuleKey,
  type InvestmentPolicyRuleStatus,
  type InvestmentPolicySettings,
  type TargetPortfolioAnalysis,
} from "@/lib/finance";
import {
  inputClass,
  inputShellClass,
} from "@/components/libertad-dashboard/form-styles";
import { MetricCard } from "@/components/libertad-dashboard/shared-components";

type InvestmentPolicyPanelProps = {
  portfolio: TargetPortfolioAnalysis;
  policy: InvestmentPolicySettings;
  onCustomRuleAdd: () => string;
  onCustomRuleChange: (
    id: string,
    key: keyof Pick<InvestmentPolicyCustomRule, "title" | "content">,
    value: string,
  ) => void;
  onCustomRuleRemove: (id: string) => void;
  onMarkReviewed: () => void;
  onPolicyChange: (key: keyof InvestmentPolicySettings, value: string) => void;
  onRuleRemove: (key: InvestmentPolicyRuleKey) => void;
  onRuleTitleChange: (key: InvestmentPolicyRuleKey, value: string) => void;
};

export function InvestmentPolicyPanel({
  portfolio,
  policy,
  onCustomRuleAdd,
  onCustomRuleChange,
  onCustomRuleRemove,
  onMarkReviewed,
  onPolicyChange,
  onRuleRemove,
  onRuleTitleChange,
}: InvestmentPolicyPanelProps) {
  const analysis = analyzeInvestmentPolicy({ portfolio });
  const reviewedLabel = policy.lastReviewedAt
    ? new Intl.DateTimeFormat("es-UY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(policy.lastReviewedAt))
    : "Sin revision marcada";

  return (
    <section className="grid gap-5">
      <div className="libertad-surface rounded-lg p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-emerald-800">
              Politica personal de inversion
            </p>
            <h2 className="mt-1 text-2xl font-semibold text-stone-950">
              Sistema escrito antes del impulso
            </h2>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              Reglas de conducta para invertir automatico, proteger el margen,
              revisar aumentos y evitar cambios de estrategia en caliente.
            </p>
          </div>
          <button
            className="min-h-10 rounded-md bg-stone-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px"
            type="button"
            onClick={onMarkReviewed}
          >
            Marcar revision
          </button>
        </div>

        <div className="libertad-card-grid mt-5 grid gap-3">
          <MetricCard
            label="Alineadas"
            value={String(analysis.alignedRuleCount)}
            tone="green"
          />
          <MetricCard
            label="Advertencias"
            value={String(analysis.warningRuleCount)}
            tone={analysis.warningRuleCount > 0 ? "amber" : "neutral"}
          />
          <MetricCard
            label="Violaciones"
            value={String(analysis.violatedRuleCount)}
            tone={analysis.violatedRuleCount > 0 ? "red" : "neutral"}
          />
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px]">
          <p className="rounded-md border border-stone-200 bg-stone-50 px-4 py-3 text-sm leading-6 text-stone-700">
            {analysis.summary} {analysis.primaryAction}
          </p>
          <p className="rounded-md border border-stone-200 bg-white px-4 py-3 text-sm leading-6 text-stone-600">
            Ultima revision:{" "}
            <span className="font-semibold text-stone-950">
              {reviewedLabel}
            </span>
          </p>
        </div>
      </div>

      <PolicyRules
        analysis={analysis}
        policy={policy}
        onCustomRuleAdd={onCustomRuleAdd}
        onCustomRuleChange={onCustomRuleChange}
        onCustomRuleRemove={onCustomRuleRemove}
        onPolicyChange={onPolicyChange}
        onRuleRemove={onRuleRemove}
        onRuleTitleChange={onRuleTitleChange}
      />
    </section>
  );
}

const analysisRuleKeys: Record<string, InvestmentPolicyRuleKey> = {
  monthly_contribution_target: "monthlyContributionTarget",
  salary_investment_percent: "salaryInvestmentPercent",
  automatic_investment_rule: "automaticInvestmentRule",
  index_core_rule: "indexCoreRule",
  income_increase_rule: "incomeIncreaseRule",
  weekly_review_rule: "weeklyReviewRule",
  drawdown_rule: "drawdownRule",
  strong_rally_rule: "strongRallyRule",
  bitcoin_rule: "bitcoinRule",
  gold_rule: "goldRule",
  individual_stocks_rule: "individualStocksRule",
  real_estate_rule: "realEstateRule",
  no_touch_rule: "noTouchRule",
};

const numericRuleFields: Partial<
  Record<InvestmentPolicyRuleKey, { suffix: string; step: string }>
> = {
  monthlyContributionTarget: { suffix: "USD", step: "100" },
  salaryInvestmentPercent: { suffix: "%", step: "1" },
};

function PolicyRules({
  analysis,
  policy,
  onCustomRuleAdd,
  onCustomRuleChange,
  onCustomRuleRemove,
  onPolicyChange,
  onRuleRemove,
  onRuleTitleChange,
}: {
  analysis: InvestmentPolicyAnalysis;
  policy: InvestmentPolicySettings;
  onCustomRuleAdd: () => string;
  onCustomRuleChange: (
    id: string,
    key: keyof Pick<InvestmentPolicyCustomRule, "title" | "content">,
    value: string,
  ) => void;
  onCustomRuleRemove: (id: string) => void;
  onPolicyChange: (key: keyof InvestmentPolicySettings, value: string) => void;
  onRuleRemove: (key: InvestmentPolicyRuleKey) => void;
  onRuleTitleChange: (key: InvestmentPolicyRuleKey, value: string) => void;
}) {
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-xl font-semibold text-stone-950">
            Reglas financieras
          </h3>
          <p className="mt-1 text-sm leading-6 text-stone-600">
            Revisa cada regla y editala directamente en su tarjeta.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="min-h-9 rounded-md border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px"
            type="button"
            onClick={() => setSettingsOpen((current) => !current)}
          >
            Configuracion
          </button>
          <button
            className="min-h-9 rounded-md bg-stone-950 px-3 text-xs font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px"
            type="button"
            onClick={() => {
              const id = onCustomRuleAdd();
              setEditingRuleId(`custom_${id}`);
            }}
          >
            Agregar regla
          </button>
        </div>
      </div>

      {settingsOpen ? (
        <div className="mt-4 grid gap-3 rounded-md border border-stone-200 bg-stone-50 p-3 md:grid-cols-2">
          <label className="grid gap-2">
            <span className="text-xs font-semibold text-stone-600">
              Frecuencia de rebalanceo
            </span>
            <select
              autoComplete="off"
              className="libertad-field h-10 rounded-md bg-white px-3 text-sm font-semibold text-stone-950"
              value={policy.rebalanceFrequency}
              onChange={(event) =>
                onPolicyChange("rebalanceFrequency", event.target.value)
              }
            >
              <option value="mensual">Mensual</option>
              <option value="trimestral">Trimestral</option>
              <option value="semestral">Semestral</option>
              <option value="anual">Anual</option>
            </select>
          </label>
          <label className="grid gap-2">
            <span className="text-xs font-semibold text-stone-600">
              Friccion para cambios
            </span>
            <select
              autoComplete="off"
              className="libertad-field h-10 rounded-md bg-white px-3 text-sm font-semibold text-stone-950"
              value={policy.changeFriction}
              onChange={(event) =>
                onPolicyChange("changeFriction", event.target.value)
              }
            >
              <option value="none">Sin friccion extra</option>
              <option value="review">Revisar antes de guardar</option>
              <option value="wait_48h">Esperar 48 horas</option>
            </select>
          </label>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {analysis.rules.map((rule) => (
          <RuleStatusCard
            key={rule.id}
            editing={editingRuleId === rule.id}
            policy={policy}
            rule={rule}
            onCustomRuleChange={onCustomRuleChange}
            onCustomRuleRemove={(id) => {
              onCustomRuleRemove(id);
              setEditingRuleId(null);
            }}
            onEdit={() => setEditingRuleId(rule.id)}
            onFinish={() => setEditingRuleId(null)}
            onPolicyChange={onPolicyChange}
            onRuleRemove={(key) => {
              onRuleRemove(key);
              setEditingRuleId(null);
            }}
            onRuleTitleChange={onRuleTitleChange}
          />
        ))}
      </div>
    </section>
  );
}

function RuleStatusCard({
  editing,
  policy,
  rule,
  onCustomRuleChange,
  onCustomRuleRemove,
  onEdit,
  onFinish,
  onPolicyChange,
  onRuleRemove,
  onRuleTitleChange,
}: {
  editing: boolean;
  policy: InvestmentPolicySettings;
  rule: InvestmentPolicyRuleStatus;
  onCustomRuleChange: (
    id: string,
    key: keyof Pick<InvestmentPolicyCustomRule, "title" | "content">,
    value: string,
  ) => void;
  onCustomRuleRemove: (id: string) => void;
  onEdit: () => void;
  onFinish: () => void;
  onPolicyChange: (key: keyof InvestmentPolicySettings, value: string) => void;
  onRuleRemove: (key: InvestmentPolicyRuleKey) => void;
  onRuleTitleChange: (key: InvestmentPolicyRuleKey, value: string) => void;
}) {
  const [removeConfirmationOpen, setRemoveConfirmationOpen] = useState(false);
  const fieldKey = analysisRuleKeys[rule.id];
  const customRule = policy.customRules.find(
    (candidate) => `custom_${candidate.id}` === rule.id,
  );
  const numericField = fieldKey ? numericRuleFields[fieldKey] : undefined;
  const editable = Boolean(fieldKey || customRule);

  return (
    <article className={`rounded-md border p-4 ${ruleStatusClass(rule.status)}`}>
      {editing && editable ? (
        <div className="grid gap-3">
          <label className="grid gap-1">
            <span className="text-xs font-semibold opacity-70">Titulo</span>
            <input
              autoComplete="off"
              className="libertad-field h-10 rounded-md bg-white px-3 text-sm font-semibold text-stone-900"
              value={
                fieldKey ? policy.ruleTitles[fieldKey] : (customRule?.title ?? "")
              }
              onChange={(event) => {
                if (fieldKey) {
                  onRuleTitleChange(fieldKey, event.target.value);
                } else if (customRule) {
                  onCustomRuleChange(customRule.id, "title", event.target.value);
                }
              }}
            />
          </label>

          {fieldKey && numericField ? (
            <label className="grid gap-1">
              <span className="text-xs font-semibold opacity-70">Valor</span>
              <div className={inputShellClass}>
                <input
                  autoComplete="off"
                  className={inputClass}
                  inputMode="decimal"
                  min="0"
                  step={numericField.step}
                  type="number"
                  value={Number(policy[fieldKey])}
                  onChange={(event) =>
                    onPolicyChange(fieldKey, event.target.value)
                  }
                />
                <span className="ml-2 text-sm font-semibold text-stone-500">
                  {numericField.suffix}
                </span>
              </div>
            </label>
          ) : (
            <label className="grid gap-1">
              <span className="text-xs font-semibold opacity-70">Regla</span>
              <textarea
                autoComplete="off"
                className="libertad-field min-h-24 resize-y rounded-md bg-white px-3 py-2 text-sm leading-6 text-stone-900"
                placeholder="Escribe el contenido de la regla"
                value={
                  fieldKey
                    ? String(policy[fieldKey])
                    : (customRule?.content ?? "")
                }
                onChange={(event) => {
                  if (fieldKey) {
                    onPolicyChange(fieldKey, event.target.value);
                  } else if (customRule) {
                    onCustomRuleChange(
                      customRule.id,
                      "content",
                      event.target.value,
                    );
                  }
                }}
              />
            </label>
          )}

          {removeConfirmationOpen ? (
            <div className="rounded-md border border-red-200 bg-white/70 p-3">
              <p className="text-sm font-semibold text-red-950">
                ¿Eliminar esta regla?
              </p>
              <p className="mt-1 text-xs leading-5 text-red-800">
                Dejara de formar parte de tu politica de inversion.
              </p>
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  className="min-h-9 rounded-md px-3 text-xs font-semibold text-stone-700 transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
                  type="button"
                  onClick={() => setRemoveConfirmationOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  className="min-h-9 rounded-md bg-red-700 px-3 text-xs font-semibold text-white transition-colors hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 active:translate-y-px"
                  type="button"
                  onClick={() => {
                    if (fieldKey) {
                      onRuleRemove(fieldKey);
                    } else if (customRule) {
                      onCustomRuleRemove(customRule.id);
                    }
                  }}
                >
                  Eliminar regla
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2">
              <button
                className="min-h-9 rounded-md px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 active:translate-y-px"
                type="button"
                onClick={() => setRemoveConfirmationOpen(true)}
              >
                Eliminar
              </button>
              <button
                className="min-h-9 rounded-md bg-stone-950 px-3 text-xs font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px"
                type="button"
                onClick={() => {
                  setRemoveConfirmationOpen(false);
                  onFinish();
                }}
              >
                Guardar
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold">{rule.label}</p>
            <div className="flex shrink-0 items-center gap-3">
              <span className="text-xs font-semibold">
                {ruleStatusLabel(rule.status)}
              </span>
              {editable ? (
                <button
                  className="min-h-8 rounded-md border border-current/20 bg-white/60 px-2.5 text-xs font-semibold transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-px"
                  type="button"
                  onClick={onEdit}
                >
                  Editar
                </button>
              ) : null}
            </div>
          </div>
          <p className="mt-2 text-sm leading-6 opacity-80">{rule.detail}</p>
        </>
      )}
    </article>
  );
}

function ruleStatusClass(status: InvestmentPolicyRuleStatus["status"]) {
  if (status === "violada") {
    return "border-red-200 bg-red-50 text-red-950";
  }

  if (status === "advertencia") {
    return "border-amber-200 bg-amber-50 text-amber-950";
  }

  return "border-emerald-200 bg-emerald-50 text-emerald-950";
}

function ruleStatusLabel(status: InvestmentPolicyRuleStatus["status"]) {
  const labels: Record<InvestmentPolicyRuleStatus["status"], string> = {
    alineada: "Alineada",
    advertencia: "Advertencia",
    violada: "Violada",
  };

  return labels[status];
}
