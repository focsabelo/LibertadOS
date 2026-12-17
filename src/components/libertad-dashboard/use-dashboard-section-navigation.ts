"use client";

import { useEffect, useState } from "react";
import {
  modules,
  type AppSection,
} from "@/components/libertad-dashboard/types";

const legacySectionAliases: Partial<Record<string, string>> = {
  semana: "revision",
  "revision-semana": "revision",
  margen: "revision",
  "revision-margen": "revision",
  aumentos: "politica",
  "politica-aumentos": "politica",
  estilo: "revision",
  hijo: "vida-hijo",
};

function normalizedSectionFromHash(hashSection: string) {
  if (!hashSection) return "dashboard";

  const aliasedSection = legacySectionAliases[hashSection] ?? hashSection;
  const matchingSection = modules.find(
    (module) =>
      module.id === aliasedSection ||
      aliasedSection.startsWith(`${module.id}-`),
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
        window.history.replaceState(
          null,
          "",
          `#${legacySectionAliases[hashSection]}`,
        );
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
