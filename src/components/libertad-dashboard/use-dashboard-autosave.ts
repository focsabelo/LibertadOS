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
} from "@/lib/finance";
import {
  saveBotOpera24hsInvestment,
  saveDashboardSettings,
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
  roadmapSimulatedContribution: number;
  onboardingSeen: boolean;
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
  roadmapSimulatedContribution,
  onboardingSeen,
  portfolioSettings,
  botOperaInvestment,
}: DashboardAutosaveProps) {
  const [saveError, setSaveError] = useState("");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const skipInitialDashboardSaveRef = useRef(true);
  const skipInitialPortfolioSaveRef = useRef(true);
  const skipInitialBotSaveRef = useRef(true);

  useEffect(() => {
    if (hasLoaded) {
      return;
    }

    skipInitialDashboardSaveRef.current = true;
    skipInitialPortfolioSaveRef.current = true;
    skipInitialBotSaveRef.current = true;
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

  return { saveError, saveStatus, setSaveError, setSaveStatus };
}
