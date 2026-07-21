"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  loadApplePayKeyStatus,
  revokeApplePayKey,
  rotateApplePayKey,
  type ApplePayKeyStatus,
} from "@/lib/apple-pay-key-client";

export function ApplePaySettingsPanel({
  supabase,
}: {
  supabase: SupabaseClient;
}) {
  const [status, setStatus] = useState<ApplePayKeyStatus>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    loadApplePayKeyStatus(supabase)
      .then((loaded) => {
        if (active) setStatus(loaded);
      })
      .catch((loadError) => {
        if (active) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [supabase]);

  async function rotateKey() {
    setBusy(true);
    setStatus((current) =>
      current ? { ...current, secret: undefined } : current,
    );
    setError("");
    setMessage("");

    try {
      setStatus(await rotateApplePayKey(supabase));
      setMessage("Clave generada. Copiala ahora: no volvera a mostrarse.");
    } catch (rotateError) {
      setError(errorMessage(rotateError));
    } finally {
      setBusy(false);
    }
  }

  async function revokeKey() {
    setBusy(true);
    setStatus((current) =>
      current ? { ...current, secret: undefined } : current,
    );
    setError("");
    setMessage("");

    try {
      setStatus(await revokeApplePayKey(supabase));
      setMessage("Clave revocada. El Atajo anterior ya no puede crear compras.");
    } catch (revokeError) {
      setError(errorMessage(revokeError));
    } finally {
      setBusy(false);
    }
  }

  async function copyValue(value: string, label: string) {
    setError("");
    setMessage("");

    try {
      await navigator.clipboard.writeText(value);
      setMessage(`${label} copiada.`);
    } catch {
      setError("No se pudo copiar. Selecciona el texto manualmente.");
    }
  }

  return (
    <section className="libertad-surface rounded-lg p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-emerald-800">Automatizacion</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-stone-950">
            Apple Pay
          </h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            El Atajo crea una compra pendiente con una sola solicitud. La
            clave identifica tu usuario sin guardar tu contrasena en el iPhone.
          </p>
        </div>
        <span className="rounded-md border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-700">
          {loading
            ? "Comprobando..."
            : status?.active
              ? `Conectado · ${status.tokenHint ?? "clave activa"}`
              : "Sin conectar"}
        </span>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div className="rounded-md border border-stone-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-stone-950">
            Clave privada del Atajo
          </h3>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            Se muestra una sola vez. Reemplazarla revoca inmediatamente la
            anterior.
          </p>

          {status?.webhookUrl ? (
            <div className="mt-4 grid gap-2">
              <label className="text-xs font-semibold text-stone-600" htmlFor="apple-pay-webhook-url">
                URL de la solicitud
              </label>
              <div className="flex gap-2">
                <input
                  id="apple-pay-webhook-url"
                  className="libertad-field min-w-0 flex-1 rounded-md px-3 text-sm"
                  readOnly
                  value={status.webhookUrl}
                />
                <button
                  className="min-h-11 rounded-md border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-700 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  type="button"
                  onClick={() => void copyValue(status.webhookUrl, "URL")}
                >
                  Copiar URL
                </button>
              </div>
            </div>
          ) : null}

          {status?.secret ? (
            <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
                Copiala antes de salir
              </p>
              <code className="mt-2 block break-all text-sm text-stone-950">
                {status.secret}
              </code>
              <button
                className="mt-3 min-h-10 rounded-md bg-stone-950 px-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                type="button"
                onClick={() => void copyValue(status.secret ?? "", "Clave")}
              >
                Copiar clave
              </button>
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              className="min-h-11 rounded-md bg-stone-950 px-4 text-sm font-semibold text-white disabled:bg-stone-300"
              disabled={busy || loading}
              type="button"
              onClick={() => void rotateKey()}
            >
              {status?.active ? "Reemplazar clave" : "Generar clave"}
            </button>
            {status?.active ? (
              <button
                className="min-h-11 rounded-md border border-red-300 bg-white px-4 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:text-stone-400"
                disabled={busy}
                type="button"
                onClick={() => void revokeKey()}
              >
                Revocar clave
              </button>
            ) : null}
          </div>
        </div>

        <div className="rounded-md bg-stone-950 p-4 text-white">
          <h3 className="text-sm font-semibold">Configurar el Atajo</h3>
          <ol className="mt-3 grid gap-3 text-sm leading-6 text-stone-200">
            <li>1. Crea una automatizacion personal para Apple Pay y usa ejecucion inmediata.</li>
            <li>2. Agrega Generar UUID para obtener un identificador nuevo en cada pago.</li>
            <li>3. Obtene la fecha actual y formateala como ISO 8601.</li>
            <li>4. Usa Obtener contenido de URL con metodo POST y cuerpo JSON con event_id y occurred_at.</li>
            <li>5. Agrega el encabezado Authorization con valor Bearer seguido de tu clave.</li>
          </ol>
          <p className="mt-4 text-xs leading-5 text-stone-400">
            Monto, moneda y comercio pueden omitirse. Libertad OS los pedira
            al registrar la nota.
          </p>
        </div>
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

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "No se pudo actualizar la integracion con Apple Pay.";
}
