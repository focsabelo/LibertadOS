export function listenForPendingPurchaseRefresh({
  windowTarget,
  documentTarget,
  onRefresh,
}: {
  windowTarget: EventTarget;
  documentTarget: EventTarget & {
    visibilityState: DocumentVisibilityState;
  };
  onRefresh: () => void;
}) {
  const refreshWhenVisible = () => {
    if (documentTarget.visibilityState === "visible") {
      onRefresh();
    }
  };

  windowTarget.addEventListener("focus", onRefresh);
  documentTarget.addEventListener("visibilitychange", refreshWhenVisible);

  return () => {
    windowTarget.removeEventListener("focus", onRefresh);
    documentTarget.removeEventListener("visibilitychange", refreshWhenVisible);
  };
}
