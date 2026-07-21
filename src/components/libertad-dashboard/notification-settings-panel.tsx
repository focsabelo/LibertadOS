"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  evaluateNotificationReminders,
  type NotificationPreferences,
  type NotificationReminder,
} from "@/lib/notification-reminders";
import {
  loadNotificationPreferences,
  loadNotificationSnapshot,
  resolveNotificationReminder,
  saveNotificationPreferences,
} from "@/lib/notification-persistence";
import {
  getCurrentPushSubscription,
  getPushCapability,
  registerPushDevice,
  unregisterPushDevice,
  type PushCapability,
} from "@/lib/web-push-client";

type ToggleKey =
  | "uncategorizedMovementsEnabled"
  | "fixedExpenseDueEnabled"
  | "investmentContributionEnabled"
  | "savingsGoalsEnabled"
  | "staleDataEnabled"
  | "portfolioReviewEnabled";

const notificationCategories: { key: ToggleKey; label: string }[] = [
  {
    key: "uncategorizedMovementsEnabled",
    label: "Movimientos sin categorizar",
  },
  {
    key: "fixedExpenseDueEnabled",
    label: "Vencimientos de gastos fijos",
  },
  {
    key: "investmentContributionEnabled",
    label: "Aporte mensual de inversion",
  },
  { key: "savingsGoalsEnabled", label: "Metas de ahorro" },
  { key: "staleDataEnabled", label: "Datos desactualizados" },
  {
    key: "portfolioReviewEnabled",
    label: "Revision trimestral de cartera",
  },
];

const initialCapability: PushCapability = {
  supported: false,
  permission: "unsupported",
  installed: false,
  ios: false,
};

export function NotificationSettingsPanel({
  supabase,
  userId,
}: {
  supabase: SupabaseClient;
  userId: string;
}) {
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFERENCES,
  );
  const [reminders, setReminders] = useState<NotificationReminder[]>([]);
  const [capability, setCapability] =
    useState<PushCapability>(initialCapability);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const [resolvingKey, setResolvingKey] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [loadedPreferences, snapshot, currentSubscription] =
        await Promise.all([
          loadNotificationPreferences(supabase, userId),
          loadNotificationSnapshot(supabase, userId),
          getCurrentPushSubscription(),
        ]);
      setPreferences(loadedPreferences);
      setReminders(
        evaluateNotificationReminders({
          now: new Date(),
          preferences: loadedPreferences,
          snapshot,
        }),
      );
      setSubscribed(Boolean(currentSubscription));
      setCapability(getPushCapability());
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [supabase, userId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void refresh();
    });

    return () => {
      active = false;
    };
  }, [refresh]);

  async function activateNotifications() {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      await registerPushDevice({ supabase, userId });
      const saved = await saveNotificationPreferences(supabase, userId, {
        ...preferences,
        enabled: true,
      });
      setPreferences(saved);
      setSubscribed(true);
      setCapability(getPushCapability());
      setMessage("Notificaciones activadas en este dispositivo.");
    } catch (activationError) {
      setError(errorMessage(activationError));
      setCapability(getPushCapability());
    } finally {
      setBusy(false);
    }
  }

  async function disableCurrentDevice() {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      await unregisterPushDevice({ supabase, userId });
      setSubscribed(false);
      setCapability(getPushCapability());
      setMessage("Notificaciones desactivadas en este dispositivo.");
    } catch (disableError) {
      setError(errorMessage(disableError));
    } finally {
      setBusy(false);
    }
  }

  async function updateCategory(key: ToggleKey, checked: boolean) {
    const previous = preferences;
    const next = { ...preferences, [key]: checked };
    setPreferences(next);
    setError("");
    setMessage("");

    try {
      setPreferences(
        await saveNotificationPreferences(supabase, userId, next),
      );
    } catch (saveError) {
      setPreferences(previous);
      setError(errorMessage(saveError));
    }
  }

  async function sendTestNotification() {
    setTestBusy(true);
    setError("");
    setMessage("");

    try {
      const { error: invokeError } = await supabase.functions.invoke(
        "send-push-reminders",
        { body: { mode: "test" } },
      );
      if (invokeError) throw invokeError;
      setMessage("Notificacion de prueba enviada.");
    } catch (testError) {
      setError(errorMessage(testError));
    } finally {
      setTestBusy(false);
    }
  }

  async function resolveReminder(reminder: NotificationReminder) {
    setResolvingKey(reminder.key);
    setError("");
    setMessage("");

    try {
      await resolveNotificationReminder(supabase, userId, reminder);
      setReminders((current) =>
        current.filter((item) => item.key !== reminder.key),
      );
      setMessage("Recordatorio resuelto.");
    } catch (resolveError) {
      setError(errorMessage(resolveError));
    } finally {
      setResolvingKey("");
    }
  }

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-emerald-800">Recordatorios</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-stone-950">
            Notificaciones
          </h2>
          <p className="mt-2 max-w-[65ch] text-sm leading-6 text-stone-600">
            Avisos privados para acciones pendientes. No muestran montos ni
            modifican movimientos financieros.
          </p>
        </div>
        <div className="rounded-md border border-stone-200 bg-stone-50 px-3 py-2">
          <p className="text-xs font-medium text-stone-500">Este dispositivo</p>
          <p className="mt-1 text-sm font-semibold text-stone-900">
            {loading
              ? "Comprobando..."
              : subscribed
                ? "Push activo"
                : capability.permission === "denied"
                  ? "Permiso bloqueado"
                  : "Push inactivo"}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.7fr)]">
        <div className="rounded-md border border-stone-200 bg-white p-4">
          <p className="text-sm font-semibold text-stone-900">
            Instalacion y permiso
          </p>
          {capability.ios && !capability.installed ? (
            <p className="mt-2 text-sm leading-6 text-stone-600">
              En iPhone, abre Compartir y elige Agregar a pantalla de inicio.
              Luego abre Libertad desde su icono y activa las notificaciones.
            </p>
          ) : (
            <p className="mt-2 text-sm leading-6 text-stone-600">
              En Android, instala Libertad OS desde el menu del navegador. El
              permiso se solicita solamente al tocar el boton.
            </p>
          )}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            {subscribed ? (
              <button
                className="min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:text-stone-400"
                disabled={busy}
                type="button"
                onClick={() => void disableCurrentDevice()}
              >
                Desactivar en este dispositivo
              </button>
            ) : (
              <button
                className="min-h-11 rounded-md bg-stone-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:bg-stone-300 disabled:text-stone-600"
                disabled={busy || !capability.supported}
                type="button"
                onClick={() => void activateNotifications()}
              >
                {busy ? "Activando..." : "Activar notificaciones"}
              </button>
            )}
            <button
              className="min-h-11 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:text-stone-400"
              disabled={!subscribed || testBusy}
              type="button"
              onClick={() => void sendTestNotification()}
            >
              {testBusy ? "Enviando..." : "Enviar notificacion de prueba"}
            </button>
          </div>
          {!loading && !capability.supported ? (
            <p className="mt-3 text-sm font-medium text-amber-800">
              Este navegador no admite Web Push. Los pendientes siguen
              visibles dentro de la app.
            </p>
          ) : null}
        </div>

        <div className="rounded-md bg-stone-950 p-4 text-white">
          <p className="text-sm font-semibold">Horario fijo</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <ScheduleStat label="Hora" value="12:00" />
            <ScheduleStat label="Zona" value="Montevideo" />
            <ScheduleStat label="Aporte" value="Dia 10" />
            <ScheduleStat label="Metas" value="Dia 15" />
            <ScheduleStat label="Datos" value="30 dias" />
            <ScheduleStat label="Cartera" value="Trimestral" />
          </dl>
          <p className="mt-4 text-xs leading-5 text-stone-300">
            Si una accion sigue pendiente, se recuerda cada 2 dias.
          </p>
        </div>
      </div>

      <fieldset className="mt-6 border-t border-stone-200 pt-5">
        <legend className="text-sm font-semibold text-stone-900">
          Que queres recibir
        </legend>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {notificationCategories.map((category) => (
            <label
              className="flex min-h-12 items-center justify-between gap-4 rounded-md border border-stone-200 bg-white px-3 py-2"
              key={category.key}
            >
              <span className="text-sm font-medium text-stone-700">
                {category.label}
              </span>
              <input
                checked={preferences[category.key]}
                className="h-5 w-5 shrink-0 accent-emerald-700"
                disabled={loading}
                type="checkbox"
                onChange={(event) =>
                  void updateCategory(category.key, event.target.checked)
                }
              />
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 border-t border-stone-200 pt-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-stone-900">
            Acciones pendientes
          </h3>
          <span className="libertad-number text-sm font-semibold text-stone-500">
            {reminders.length}
          </span>
        </div>
        {loading ? (
          <div className="mt-3 grid gap-2">
            <div className="h-16 animate-pulse rounded-md bg-stone-100" />
            <div className="h-16 animate-pulse rounded-md bg-stone-100" />
          </div>
        ) : reminders.length === 0 ? (
          <p className="mt-3 rounded-md border border-dashed border-stone-300 px-4 py-3 text-sm text-stone-600">
            No hay recordatorios pendientes ahora.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-stone-200 border-y border-stone-200">
            {reminders.map((reminder) => (
              <article
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                key={reminder.key}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-950">
                    {reminder.title}
                  </p>
                  <p className="mt-1 text-sm leading-6 text-stone-600">
                    {reminder.detail}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <a
                    className="inline-flex min-h-10 items-center rounded-md border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    href={reminder.href}
                  >
                    Abrir
                  </a>
                  {reminder.canResolveManually ? (
                    <button
                      className="min-h-10 rounded-md bg-stone-950 px-3 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:bg-stone-300"
                      disabled={resolvingKey === reminder.key}
                      type="button"
                      onClick={() => void resolveReminder(reminder)}
                    >
                      {resolvingKey === reminder.key
                        ? "Guardando..."
                        : reminder.type === "portfolio_review"
                          ? "Revision completada"
                          : "Marcar como resuelto"}
                    </button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div aria-live="polite" className="mt-4 min-h-6">
        {error ? (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-950">
            {error}
          </p>
        ) : message ? (
          <p className="text-sm font-medium text-emerald-800">{message}</p>
        ) : null}
      </div>
    </section>
  );
}

function ScheduleStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-stone-400">{label}</dt>
      <dd className="libertad-number mt-0.5 font-semibold text-white">
        {value}
      </dd>
    </div>
  );
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "No se pudieron actualizar las notificaciones.";
}
