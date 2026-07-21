const DEFAULT_NOTIFICATION_URL = "/#configuracion";
const ALLOWED_HASHES = new Set([
  "",
  "#dashboard",
  "#notas",
  "#vida",
  "#cartera",
  "#configuracion",
]);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

self.addEventListener("push", (event) => {
  const payload = readPushPayload(event.data);
  const url = safeNotificationUrl(payload.url);

  event.waitUntil(
    self.registration.showNotification(payload.title || "Libertad OS", {
      body: payload.body || "Tenés acciones financieras pendientes.",
      icon: "/icon.png",
      badge: "/apple-icon.png",
      tag: payload.tag || "libertad-reminders",
      renotify: false,
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = safeNotificationUrl(event.notification.data?.url);

  event.waitUntil(openOrFocusApp(url));
});

function readPushPayload(data) {
  if (!data) return {};

  try {
    return data.json();
  } catch {
    return {};
  }
}

function safeNotificationUrl(value) {
  try {
    const parsed = new URL(
      typeof value === "string" ? value : DEFAULT_NOTIFICATION_URL,
      self.location.origin,
    );

    if (
      parsed.origin !== self.location.origin ||
      parsed.pathname !== "/" ||
      !ALLOWED_HASHES.has(parsed.hash)
    ) {
      return DEFAULT_NOTIFICATION_URL;
    }

    const queryKeys = Array.from(parsed.searchParams.keys());
    if (queryKeys.length > 0) {
      const pendingPurchase = parsed.searchParams.get("pendingPurchase") ?? "";
      const validPendingPurchaseLink =
        parsed.hash === "#notas" &&
        queryKeys.length === 1 &&
        queryKeys[0] === "pendingPurchase" &&
        UUID_PATTERN.test(pendingPurchase);

      if (!validPendingPurchaseLink) return DEFAULT_NOTIFICATION_URL;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return DEFAULT_NOTIFICATION_URL;
  }
}

async function openOrFocusApp(relativeUrl) {
  const targetUrl = new URL(relativeUrl, self.location.origin).href;
  const windows = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });

  for (const client of windows) {
    if (new URL(client.url).origin !== self.location.origin) continue;
    if ("navigate" in client) await client.navigate(targetUrl);
    return client.focus();
  }

  return self.clients.openWindow(targetUrl);
}
