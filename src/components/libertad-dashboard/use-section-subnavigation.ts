"use client";

import { useEffect, useState } from "react";

export function useSectionSubnavigation<T extends string>({
  defaultItem,
  items,
  sectionId,
}: {
  defaultItem: T;
  items: readonly T[];
  sectionId: string;
}) {
  const [activeItem, setActiveItem] = useState<T>(defaultItem);

  useEffect(() => {
    function syncItemFromHash() {
      const hash = window.location.hash.slice(1);

      if (hash === sectionId) {
        setActiveItem(defaultItem);
        return;
      }

      const prefix = `${sectionId}-`;
      if (!hash.startsWith(prefix)) return;

      const candidate = hash.slice(prefix.length) as T;
      if (items.includes(candidate)) setActiveItem(candidate);
    }

    window.addEventListener("hashchange", syncItemFromHash);
    window.addEventListener("popstate", syncItemFromHash);
    queueMicrotask(syncItemFromHash);

    return () => {
      window.removeEventListener("hashchange", syncItemFromHash);
      window.removeEventListener("popstate", syncItemFromHash);
    };
  }, [defaultItem, items, sectionId]);

  function selectItem(item: T) {
    setActiveItem(item);
    window.history.pushState(null, "", `#${sectionId}-${item}`);
    window.dispatchEvent(new Event("hashchange"));
  }

  return { activeItem, selectItem };
}
