import type { SupabaseClient } from "@supabase/supabase-js";
import {
  removePushSubscription,
  savePushSubscription,
} from "./notification-persistence";

export type PushCapability = {
  supported: boolean;
  permission: NotificationPermission | "unsupported";
  installed: boolean;
  ios: boolean;
};

export function getPushCapability(): PushCapability {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      supported: false,
      permission: "unsupported",
      installed: false,
      ios: false,
    };
  }

  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

  return {
    supported:
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window,
    permission:
      "Notification" in window ? Notification.permission : "unsupported",
    installed: standalone,
    ios,
  };
}

export async function getCurrentPushSubscription() {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return registration?.pushManager.getSubscription() ?? null;
}

export async function registerPushDevice({
  supabase,
  userId,
  vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
}: {
  supabase: SupabaseClient;
  userId: string;
  vapidPublicKey?: string;
}) {
  const capability = getPushCapability();

  if (!capability.supported) {
    throw new Error("Este navegador no admite notificaciones push.");
  }
  if (capability.ios && !capability.installed) {
    throw new Error(
      "En iPhone, agrega Libertad OS a la pantalla de inicio antes de activar notificaciones.",
    );
  }
  if (!vapidPublicKey.trim()) {
    throw new Error("Falta configurar la clave publica VAPID.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("El permiso de notificaciones no fue concedido.");
  }

  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    }));
  const serialized = subscription.toJSON();
  const p256dh = serialized.keys?.p256dh;
  const auth = serialized.keys?.auth;

  if (!p256dh || !auth) {
    throw new Error("El navegador no devolvio las claves de la suscripcion push.");
  }

  await savePushSubscription(supabase, userId, {
    endpoint: subscription.endpoint,
    p256dh,
    auth,
    userAgent: navigator.userAgent,
    deviceLabel: deviceLabel(navigator.userAgent),
  });

  return subscription;
}

export async function unregisterPushDevice({
  supabase,
  userId,
}: {
  supabase: SupabaseClient;
  userId: string;
}) {
  const subscription = await getCurrentPushSubscription();
  if (!subscription) return false;

  await removePushSubscription(supabase, userId, subscription.endpoint);
  return subscription.unsubscribe();
}

export function urlBase64ToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const decoded = atob(base64);

  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
}

function deviceLabel(userAgent: string) {
  if (/iPad|iPhone|iPod/.test(userAgent)) return "iPhone o iPad";
  if (/Android/.test(userAgent)) return "Android";
  return "Navegador web";
}
