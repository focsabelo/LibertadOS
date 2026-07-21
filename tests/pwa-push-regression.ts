import { existsSync, readFileSync } from "node:fs";
import manifest from "../src/app/manifest";
import { urlBase64ToUint8Array } from "../src/lib/web-push-client";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${String(expected)}, received ${String(actual)}`);
  }
}

const appManifest = manifest();

assertEqual(appManifest.id, "/", "the PWA has a stable manifest id");
assertEqual(appManifest.start_url, "/", "the installed app starts at the root");
assertEqual(appManifest.display, "standalone", "the PWA opens standalone");
assertEqual(appManifest.theme_color, "#14532d", "the PWA uses the Libertad theme");
assert(
  appManifest.icons?.some((icon) => icon.src === "/icon.png" && icon.sizes === "512x512"),
  "the manifest exposes the 512px app icon",
);
assert(
  appManifest.icons?.some(
    (icon) => icon.src === "/apple-icon.png" && icon.sizes === "180x180",
  ),
  "the manifest exposes the Apple touch icon",
);

const decoded = urlBase64ToUint8Array("AQIDBA");
assertEqual(Array.from(decoded).join(","), "1,2,3,4", "VAPID base64url keys decode");

const workerPath = "public/sw.js";
assert(existsSync(workerPath), "the service worker should exist");
const workerSource = readFileSync(workerPath, "utf8");

assert(workerSource.includes('addEventListener("push"'), "worker handles push events");
assert(
  workerSource.includes('addEventListener("notificationclick"'),
  "worker handles notification clicks",
);
assert(workerSource.includes('icon: "/icon.png"'), "worker uses the app icon");
assert(workerSource.includes("safeNotificationUrl"), "worker validates notification routes");
assert(workerSource.includes("clients.openWindow"), "worker can open the installed app");
assert(!workerSource.includes("amount"), "worker payloads contain no financial amount");
assert(!workerSource.includes("netWorth"), "worker payloads contain no net worth");

const clientSource = readFileSync("src/lib/web-push-client.ts", "utf8");
assert(
  clientSource.includes("Notification.requestPermission()"),
  "push activation requests permission explicitly",
);
assert(
  clientSource.includes('navigator.serviceWorker.register("/sw.js")'),
  "push activation registers the same-origin worker",
);
assert(
  clientSource.includes("applicationServerKey"),
  "push subscription uses the public VAPID key",
);
assert(
  clientSource.includes("savePushSubscription"),
  "browser subscriptions persist in Supabase",
);

const layoutSource = readFileSync("src/app/layout.tsx", "utf8");
assert(layoutSource.includes("appleWebApp"), "root metadata enables Apple web app mode");
assert(layoutSource.includes("export const viewport"), "root layout exports PWA viewport colors");
assert(
  existsSync("src/components/pwa-registration.tsx"),
  "the root PWA registration component should exist",
);
const registrationSource = readFileSync("src/components/pwa-registration.tsx", "utf8");
assert(
  registrationSource.includes('navigator.serviceWorker.register("/sw.js")'),
  "the PWA worker registers without requesting notification permission",
);
assert(
  !registrationSource.includes("Notification.requestPermission"),
  "automatic PWA registration never prompts for notifications",
);
assert(
  layoutSource.includes("<PwaRegistration"),
  "the root layout mounts PWA registration",
);

const envSource = readFileSync(".env.example", "utf8");
assert(
  envSource.includes("NEXT_PUBLIC_VAPID_PUBLIC_KEY="),
  "the public VAPID environment variable is documented",
);

const notificationPanelPath =
  "src/components/libertad-dashboard/notification-settings-panel.tsx";
assert(existsSync(notificationPanelPath), "the notification settings panel should exist");
const notificationPanelSource = readFileSync(notificationPanelPath, "utf8");

for (const label of [
  "Activar notificaciones",
  "Enviar notificacion de prueba",
  "Movimientos sin categorizar",
  "Vencimientos de gastos fijos",
  "Aporte mensual de inversion",
  "Metas de ahorro",
  "Datos desactualizados",
  "Revision trimestral de cartera",
  "Desactivar en este dispositivo",
  "Agregar a pantalla de inicio",
]) {
  assert(notificationPanelSource.includes(label), `notification panel includes ${label}`);
}

assert(
  notificationPanelSource.includes("evaluateNotificationReminders") &&
    notificationPanelSource.includes("resolveNotificationReminder"),
  "the panel shows and resolves the shared reminder model",
);
assert(
  /functions\.invoke\(\s*"send-push-reminders"/.test(notificationPanelSource),
  "the test button invokes the authenticated sender",
);

const fixedExpensePanelSource = readFileSync(
  "src/components/libertad-dashboard/fixed-monthly-expenses-panel.tsx",
  "utf8",
);
assert(
  fixedExpensePanelSource.includes("Dia de vencimiento") &&
    fixedExpensePanelSource.includes("draft.dueDay"),
  "fixed expenses expose their optional due day",
);

const lazySectionsSource = readFileSync(
  "src/components/libertad-dashboard/lazy-sections.tsx",
  "utf8",
);
const dashboardSource = readFileSync("src/components/libertad-dashboard.tsx", "utf8");
assert(
  lazySectionsSource.includes("NotificationSettingsPanel") &&
    dashboardSource.includes("<NotificationSettingsPanel") &&
    dashboardSource.indexOf("<NotificationSettingsPanel") <
      dashboardSource.indexOf("<FixedMonthlyExpensesPanel"),
  "Configuration renders notification controls before fixed expenses",
);

const edgeFunctionPath =
  "supabase/functions/send-push-reminders/index.ts";
const denoConfigPath =
  "supabase/functions/send-push-reminders/deno.json";
assert(existsSync(edgeFunctionPath), "the scheduled push Edge Function should exist");
assert(existsSync(denoConfigPath), "the Edge Function should pin its dependencies");

const edgeFunctionSource = readFileSync(edgeFunctionPath, "utf8");
for (const secret of [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
  "PUSH_CRON_SECRET",
]) {
  assert(edgeFunctionSource.includes(secret), `Edge Function reads ${secret}`);
}
assert(edgeFunctionSource.includes("webpush.setVapidDetails"), "sender configures VAPID");
assert(edgeFunctionSource.includes("webpush.sendNotification"), "sender delivers Web Push");
assert(edgeFunctionSource.includes('headers.get("x-cron-secret")'), "Cron uses its secret header");
assert(edgeFunctionSource.includes("constantTimeEqual"), "Cron secrets compare safely");
assert(edgeFunctionSource.includes("auth.getUser"), "test delivery validates the signed-in user");
assert(
  edgeFunctionSource.includes("statusCode === 404") &&
    edgeFunctionSource.includes("statusCode === 410") &&
    edgeFunctionSource.includes("deactivatePushSubscription"),
  "expired endpoints are deactivated",
);
assert(
  edgeFunctionSource.includes("claimNotificationDelivery") &&
    edgeFunctionSource.includes("completeNotificationDelivery"),
  "scheduled deliveries are claimed and completed idempotently",
);
assert(
  edgeFunctionSource.includes("acciones financieras pendientes") &&
    edgeFunctionSource.includes("Abri Libertad OS para revisarlas."),
  "scheduled push copy is privacy safe",
);
assert(!edgeFunctionSource.includes("net_worth"), "push sender never selects net worth");
assert(!edgeFunctionSource.includes("monthly_amount"), "push sender never sends amounts");

const denoConfigSource = readFileSync(denoConfigPath, "utf8");
assert(denoConfigSource.includes("npm:@supabase/supabase-js@2.108.2"), "Deno pins Supabase");
assert(denoConfigSource.includes("npm:web-push@3.6.7"), "Deno pins web-push");

const supabaseConfigSource = readFileSync("supabase/config.toml", "utf8");
assert(
  supabaseConfigSource.includes("[functions.send-push-reminders]") &&
    supabaseConfigSource.includes("verify_jwt = false"),
  "the function performs its own Cron or user authorization",
);

const tsconfigSource = readFileSync("tsconfig.json", "utf8");
assert(
  tsconfigSource.includes('"supabase/functions/**"'),
  "root TypeScript leaves Deno files to the Deno toolchain",
);
