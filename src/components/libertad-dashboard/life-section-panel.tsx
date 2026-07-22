"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { ChildReadinessPanel } from "@/components/libertad-dashboard/child-readiness-panel";
import { LifeWheelPanel } from "@/components/libertad-dashboard/life-wheel-panel";
import { SectionSubnavigation } from "@/components/libertad-dashboard/section-subnavigation";
import { useSectionSubnavigation } from "@/components/libertad-dashboard/use-section-subnavigation";

type LifeView = "wheel" | "child";

type LifeSectionPanelProps = {
  supabase: SupabaseClient;
  userId: string;
};

const lifeViews: { id: LifeView; label: string }[] = [
  {
    id: "wheel",
    label: "Rueda y metas",
  },
  {
    id: "child",
    label: "Hijo",
  },
];

export function LifeSectionPanel({
  supabase,
  userId,
}: LifeSectionPanelProps) {
  const { activeItem: activeView, selectItem: selectView } =
    useSectionSubnavigation<LifeView>({
      defaultItem: "wheel",
      items: LIFE_VIEW_IDS,
      sectionId: "vida",
    });

  return (
    <div className="grid gap-5">
      <SectionSubnavigation
        activeItem={activeView}
        items={lifeViews}
        label="Vida"
        sectionId="vida"
        onSelect={selectView}
      />

      <div id={`vida-${activeView}-view`}>
        {activeView === "wheel" ? (
          <LifeWheelPanel supabase={supabase} userId={userId} />
        ) : (
          <ChildReadinessPanel supabase={supabase} userId={userId} />
        )}
      </div>
    </div>
  );
}

const LIFE_VIEW_IDS = ["wheel", "child"] as const;
