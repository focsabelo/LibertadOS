"use client";

import { useEffect, useState } from "react";
import {
  modules,
  type AppSection,
} from "@/components/libertad-dashboard/types";

const legacySectionAliases: Partial<Record<string, AppSection>> = {
  semana: "revision",
  aumentos: "politica",
  estilo: "revision",
};

function normalizedSectionFromHash(hashSection: string) {
  const normalizedSection = legacySectionAliases[hashSection] ?? hashSection;
  const matchingSection = modules.find(
    (module) => module.id === normalizedSection,
  );

  return matchingSection?.id ?? null;
}

export function useDashboardSectionNavigation() {
  const [activeSection, setActiveSection] =
    useState<AppSection>("dashboard");

  useEffect(() => {
    function syncSectionFromHash() {
      const hashSection = window.location.hash.slice(1);
      const normalizedSection = normalizedSectionFromHash(hashSection);

      if (!normalizedSection) {
        return;
      }

      if (legacySectionAliases[hashSection]) {
        window.history.replaceState(null, "", `#${normalizedSection}`);
      }

      setActiveSection(normalizedSection);
    }

    window.addEventListener("hashchange", syncSectionFromHash);
    window.addEventListener("popstate", syncSectionFromHash);
    queueMicrotask(syncSectionFromHash);

    return () => {
      window.removeEventListener("hashchange", syncSectionFromHash);
      window.removeEventListener("popstate", syncSectionFromHash);
    };
  }, []);

  function selectSection(section: AppSection) {
    setActiveSection(section);
    window.history.pushState(null, "", `#${section}`);
  }

  return { activeSection, selectSection };
}
