// @ts-types="npm:@types/web-push@3.6.4"
import webpush from "web-push";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  evaluateNotificationReminders,
  isReminderDeliveryDue,
  localDateKey,
  localHour,
  type NotificationReminder,
} from "../../../src/lib/notification-reminders.ts";
import {
  nextPendingPurchaseReminderAt,
  pendingPurchaseReminderKey,
} from "../../../src/lib/pending-purchases.ts";
import {
  claimNotificationDelivery,
  completeNotificationDelivery,
  deactivatePushSubscription,
  latestSuccessfulDeliveryAt,
  loadActivePushSubscriptions,
  loadEnabledNotificationPreferences,
  loadNotificationDeliveries,
  loadNotificationSnapshot,
  type PushSubscriptionRecord,
} from "../../../src/lib/notification-persistence.ts";
import {
  completePendingPurchaseReminder,
  loadDuePendingPurchases,
  releasePendingPurchaseReminder,
} from "../../../src/lib/pending-purchase-persistence.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Metodo no permitido." }, 405);
  }

  try {
    const supabaseUrl = requiredEnv("SUPABASE_URL");
    const anonKey = requiredEnv("SUPABASE_ANON_KEY");
    const serviceRoleKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
    const vapidPublicKey = requiredEnv("VAPID_PUBLIC_KEY");
    const vapidPrivateKey = requiredEnv("VAPID_PRIVATE_KEY");
    const vapidSubject = requiredEnv("VAPID_SUBJECT");
    const cronSecret = requiredEnv("PUSH_CRON_SECRET");
    const body = await readJsonBody(request);
    const mode = body.mode === "scheduled" ? "scheduled" : "test";
    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

    if (mode === "scheduled") {
      const providedSecret = request.headers.get("x-cron-secret") ?? "";
      if (!constantTimeEqual(providedSecret, cronSecret)) {
        return jsonResponse({ error: "Invocacion de Cron no autorizada." }, 401);
      }

      return jsonResponse(await sendScheduledReminders(serviceClient));
    }

    const authorization = request.headers.get("Authorization") ?? "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const {
      data: { user },
      error: userError,
    } = await authClient.auth.getUser(token);

    if (userError || !user) {
      return jsonResponse({ error: "Usuario no autorizado." }, 401);
    }

    return jsonResponse(await sendTestNotification(serviceClient, user.id));
  } catch (error) {
    console.error("push-reminders", safeErrorCode(error));
    return jsonResponse({ error: "No se pudieron enviar las notificaciones." }, 500);
  }
});

async function sendScheduledReminders(supabase: SupabaseClient) {
  const now = new Date();
  const preferenceRows = await loadEnabledNotificationPreferences(supabase);
  let usersProcessed = 0;
  let subscriptionsSent = 0;
  let subscriptionsFailed = 0;

  for (const entry of preferenceRows) {
    if (
      !entry.userId ||
      localHour(now, entry.preferences.timezone) !==
        entry.preferences.notificationHour
    ) {
      continue;
    }

    usersProcessed += 1;
    const [snapshot, subscriptions, deliveries] = await Promise.all([
      loadNotificationSnapshot(supabase, entry.userId),
      loadActivePushSubscriptions(supabase, entry.userId),
      loadNotificationDeliveries(
        supabase,
        entry.userId,
        new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000).toISOString(),
      ),
    ]);
    const reminders = evaluateNotificationReminders({
      now,
      preferences: entry.preferences,
      snapshot,
    });

    for (const subscription of subscriptions) {
      const dueReminders = reminders.filter((reminder) =>
        isReminderDeliveryDue(
          latestSuccessfulDeliveryAt(
            deliveries,
            subscription.id,
            reminder.key,
          ),
          now,
        ),
      );

      if (dueReminders.length === 0) continue;

      const deliveryDate = localDateKey(now, entry.preferences.timezone);
      const claims = await Promise.all(
        dueReminders.map(async (reminder) => ({
          deliveryId: await claimNotificationDelivery(supabase, {
            userId: entry.userId,
            subscriptionId: subscription.id,
            reminderKey: reminder.key,
            deliveryDate,
          }),
        })),
      );
      const result = await deliverPush(subscription, groupedPayload(dueReminders));

      await Promise.all(
        claims.map(({ deliveryId }) =>
          completeNotificationDelivery(supabase, deliveryId, result),
        ),
      );

      if (result.status === "sent") {
        subscriptionsSent += 1;
      } else {
        subscriptionsFailed += 1;
        const statusCode = result.httpStatus;
        if (statusCode === 404 || statusCode === 410) {
          await deactivatePushSubscription(supabase, subscription.id);
        }
      }
    }
  }

  const pendingPurchases = await sendPendingPurchaseReminders(supabase, now);

  return {
    ok: true,
    usersProcessed,
    subscriptionsSent,
    subscriptionsFailed,
    pendingPurchases,
  };
}

async function sendPendingPurchaseReminders(
  supabase: SupabaseClient,
  now: Date,
) {
  const purchases = await loadDuePendingPurchases(supabase, now.toISOString());
  let purchasesSent = 0;
  let purchasesReleased = 0;
  let subscriptionsSent = 0;
  let subscriptionsFailed = 0;

  for (const purchase of purchases) {
    const claimedAt = purchase.reminderClaimedAt;
    if (!claimedAt) continue;

    const subscriptions = await loadActivePushSubscriptions(
      supabase,
      purchase.userId,
    );
    if (subscriptions.length === 0) {
      await releasePendingPurchaseReminder(supabase, purchase.id, claimedAt);
      purchasesReleased += 1;
      continue;
    }

    const reminderKey = pendingPurchaseReminderKey(purchase);
    const deliveryDate = localDateKey(now, "America/Montevideo");
    let delivered = false;

    for (const subscription of subscriptions) {
      const deliveryId = await claimNotificationDelivery(supabase, {
        userId: purchase.userId,
        subscriptionId: subscription.id,
        reminderKey,
        deliveryDate,
      });
      const result = await deliverPush(subscription, {
        title: "Tenes una compra pendiente de registrar",
        body: "Abri Libertad OS para completar el gasto en Notas.",
        url: `/?pendingPurchase=${purchase.id}#notas`,
        tag: reminderKey,
      });
      await completeNotificationDelivery(supabase, deliveryId, result);

      if (result.status === "sent") {
        delivered = true;
        subscriptionsSent += 1;
      } else {
        subscriptionsFailed += 1;
        if (result.httpStatus === 404 || result.httpStatus === 410) {
          await deactivatePushSubscription(supabase, subscription.id);
        }
      }
    }

    if (delivered) {
      const sentAt = new Date();
      await completePendingPurchaseReminder(supabase, {
        purchaseId: purchase.id,
        claimedAt,
        sentAt: sentAt.toISOString(),
        nextReminderAt: nextPendingPurchaseReminderAt(sentAt).toISOString(),
      });
      purchasesSent += 1;
    } else {
      await releasePendingPurchaseReminder(supabase, purchase.id, claimedAt);
      purchasesReleased += 1;
    }
  }

  return {
    claimed: purchases.length,
    purchasesSent,
    purchasesReleased,
    subscriptionsSent,
    subscriptionsFailed,
  };
}

async function sendTestNotification(
  supabase: SupabaseClient,
  userId: string,
) {
  const subscriptions = await loadActivePushSubscriptions(supabase, userId);
  let sent = 0;
  let failed = 0;

  for (const subscription of subscriptions) {
    const result = await deliverPush(subscription, {
      title: "Libertad OS",
      body: "Las notificaciones estan activas.",
      url: "/#configuracion",
      tag: "libertad-push-test",
    });

    if (result.status === "sent") {
      sent += 1;
    } else {
      failed += 1;
      const statusCode = result.httpStatus;
      if (statusCode === 404 || statusCode === 410) {
        await deactivatePushSubscription(supabase, subscription.id);
      }
    }
  }

  return { ok: failed === 0, sent, failed };
}

function groupedPayload(reminders: NotificationReminder[]) {
  return {
    title: `Tenes ${reminders.length} acciones financieras pendientes`,
    body: "Abri Libertad OS para revisarlas.",
    url: "/#configuracion",
    tag: "libertad-reminders",
  };
}

async function deliverPush(
  subscription: PushSubscriptionRecord,
  payload: { title: string; body: string; url: string; tag: string },
) {
  try {
    const response = await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload),
      { TTL: 12 * 60 * 60, urgency: "normal" },
    );

    return {
      status: "sent" as const,
      httpStatus: response.statusCode,
    };
  } catch (error) {
    return {
      status: "failed" as const,
      httpStatus: webPushStatusCode(error),
      errorCode: safeErrorCode(error),
    };
  }
}

function webPushStatusCode(error: unknown) {
  if (error && typeof error === "object" && "statusCode" in error) {
    const statusCode = Number((error as { statusCode?: unknown }).statusCode);
    return Number.isInteger(statusCode) ? statusCode : undefined;
  }

  return undefined;
}

function safeErrorCode(error: unknown) {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code.slice(0, 80);
  }

  return error instanceof Error ? error.name : "unknown_error";
}

function constantTimeEqual(left: string, right: string) {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;

  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }

  return difference === 0;
}

async function readJsonBody(request: Request) {
  try {
    return (await request.json()) as { mode?: unknown };
  } catch {
    return {};
  }
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
