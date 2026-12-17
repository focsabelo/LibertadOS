"use client";

import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SaveStatus } from "@/components/libertad-dashboard/types";
import type {
  BotOpera24hsInvestment,
  FreedomInputs,
  OwnedBusiness,
  TargetPortfolioSettings,
  WealthAsset,
  WealthMilestone,
} from "@/lib/finance";
import type { IncomeDistributionBucket } from "@/lib/income-distribution";
import {
  saveBotOpera24hsInvestment,
  saveDashboardSettings,
  saveIncomeDistribution,
  saveTargetPortfolio,
} from "@/lib/supabase-persistence";

const AUTOSAVE_DEBOUNCE_MS = 450;

type DashboardAutosaveProps = {
  supabase: SupabaseClient | null;
  userId: string | null;
  hasLoaded: boolean;
  inputs: FreedomInputs;
  wealthAssets: WealthAsset[];
  ownedBusinesses: OwnedBusiness[];
  roadmapMilestones?: WealthMilestone[];
  roadmapSimulatedContribution: number;
  onboardingSeen: boolean;
  incomeDistribution: IncomeDistributionBucket[];
  portfolioSettings: TargetPortfolioSettings;
  botOperaInvestment: BotOpera24hsInvestment;
};

export function useDashboardAutosave({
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
}: DashboardAutosaveProps) {
  const [saveError, setSaveError] = useState("");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const skipInitialDashboardSaveRef = useRef(true);
  const skipInitialPortfolioSaveRef = useRef(true);
  const skipInitialBotSaveRef = useRef(true);
  const skipInitialIncomeDistributionSaveRef = useRef(true);
  const roadmapMilestonesRef = useRef(roadmapMilestones);

  useEffect(() => {
    roadmapMilestonesRef.current = roadmapMilestones;
  }, [roadmapMilestones]);

  useEffect(() => {
    if (hasLoaded) {
      return;
    }

    skipInitialDashboardSaveRef.current = true;
    skipInitialPortfolioSaveRef.current = true;
    skipInitialBotSaveRef.current = true;
    skipInitialIncomeDistributionSaveRef.current = true;
  }, [hasLoaded, userId]);

  useEffect(() => {
    if (!hasLoaded || !supabase || !userId) {
      return;
    }

    if (skipInitialDashboardSaveRef.current) {
      skipInitialDashboardSaveRef.current = false;
      return;
    }

    const timeout = window.setTimeout(() => {
      setSaveStatus("saving");
      setSaveError("");
      saveDashboardSettings(supabase, userId, {
        inputs,
        wealthAssets,
        ownedBusinesses,
        roadmapMilestones: roadmapMilestonesRef.current,
        roadmapSimulatedContribution,
        onboardingSeen,
      })
        .then(() => setSaveStatus("saved"))
        .catch((error: Error) => {
          setSaveStatus("error");
          setSaveError(error.message);
        });
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timeout);
  }, [
    hasLoaded,
    inputs,
    onboardingSeen,
    ownedBusinesses,
    roadmapSimulatedContribution,
    supabase,
    wealthAssets,
    userId,
  ]);

  useEffect(() => {
    if (!hasLoaded || !supabase || !userId) {
      return;
    }

    if (skipInitialPortfolioSaveRef.current) {
      skipInitialPortfolioSaveRef.current = false;
      return;
    }

    const timeout = window.setTimeout(() => {
      setSaveStatus("saving");
      setSaveError("");
      saveTargetPortfolio(supabase, userId, portfolioSettings)
        .then(() => setSaveStatus("saved"))
        .catch((error: Error) => {
          setSaveStatus("error");
          setSaveError(error.message);
        });
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timeout);
  }, [hasLoaded, portfolioSettings, supabase, userId]);

  useEffect(() => {
    if (!hasLoaded || !supabase || !userId) {
      return;
    }

    if (skipInitialBotSaveRef.current) {
      skipInitialBotSaveRef.current = false;
      return;
    }

    const timeout = window.setTimeout(() => {
      setSaveStatus("saving");
      setSaveError("");
      saveBotOpera24hsInvestment(supabase, userId, botOperaInvestment)
        .then(() => setSaveStatus("saved"))
        .catch((error: Error) => {
          setSaveStatus("error");
          setSaveError(error.message);
        });
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timeout);
  }, [botOperaInvestment, hasLoaded, supabase, userId]);

  useEffect(() => {
    if (!hasLoaded || !supabase || !userId) {
      return;
    }

    if (skipInitialIncomeDistributionSaveRef.current) {
      skipInitialIncomeDistributionSaveRef.current = false;
      return;
    }

    const timeout = window.setTimeout(() => {
      setSaveStatus("saving");
      setSaveError("");
      saveIncomeDistribution(supabase, userId, incomeDistribution)
        .then(() => setSaveStatus("saved"))
        .catch((error: Error) => {
          setSaveStatus("error");
          setSaveError(error.message);
        });
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timeout);
  }, [hasLoaded, incomeDistribution, supabase, userId]);

  return { saveError, saveStatus, setSaveError, setSaveStatus };
}
