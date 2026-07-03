# Notion Workspace Installer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a safe, idempotent local installer that completes the Libertad OS Notion workspace without deleting existing content or touching Supabase.

**Architecture:** A declarative blueprint describes the desired Notion structure. Discovery reads the current workspace, the planner computes a non-destructive operation list, and the executor applies that list only when explicitly requested. A PowerShell wrapper keeps the Notion token in memory, while tests inject an in-memory HTTP transport and never call Notion.

**Tech Stack:** Node.js ESM, built-in `fetch`, built-in `node:test`, PowerShell, Notion REST API `2026-03-11`.

---

## File map

- Create `scripts/notion/blueprint.mjs`: declarative pages, databases, properties, formulas, views, and seed rows.
- Create `scripts/notion/notion-client.mjs`: authenticated HTTP transport, pagination, retry, and API errors.
- Create `scripts/notion/discovery.mjs`: resolve existing pages, databases, data sources, properties, and views.
- Create `scripts/notion/planner.mjs`: compare discovery output with the blueprint and produce safe operations.
- Create `scripts/notion/executor.mjs`: dependency-ordered application of planned operations.
- Create `scripts/notion/report.mjs`: sanitized terminal and JSON reports.
- Create `scripts/notion/cli.mjs`: argument parsing, dry-run default, state file, orchestration, and exit codes.
- Create `scripts/notion/run-setup.ps1`: masked token prompt and safe process launch.
- Create `tests/notion/blueprint.test.mjs`: blueprint and financial invariant tests.
- Create `tests/notion/notion-client.test.mjs`: transport, pagination, and retry tests.
- Create `tests/notion/planner.test.mjs`: discovery comparison, conflicts, and idempotence tests.
- Create `tests/notion/executor.test.mjs`: dry-run, ordering, halt, and resume tests.
- Create `tests/notion/safety.test.mjs`: secret redaction and destructive-operation guard tests.
- Modify `package.json`: add focused Notion test, dry-run, and setup scripts.

### Task 1: Declarative workspace blueprint

**Files:**
- Create: `tests/notion/blueprint.test.mjs`
- Create: `scripts/notion/blueprint.mjs`

- [ ] **Step 1: Write the failing blueprint tests**

```js
// tests/notion/blueprint.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { buildBlueprint, ROOT_PAGE_ID } from "../../scripts/notion/blueprint.mjs";

test("uses the approved Libertad OS root page", () => {
  assert.equal(ROOT_PAGE_ID, "39127c1919fe80f498f3d8e1cd551470");
});

test("defines unique databases with exactly one title property", () => {
  const blueprint = buildBlueprint();
  const names = blueprint.databases.map((database) => database.name);
  assert.equal(new Set(names).size, names.length);

  for (const database of blueprint.databases) {
    assert.equal(
      Object.values(database.properties).filter((property) => property.type === "title").length,
      1,
      database.name,
    );
  }
});

test("protects every movement impact with confirmation intent and ignored guards", () => {
  const movements = buildBlueprint().databases.find((item) => item.key === "movements");
  for (const name of ["Impacto patrimonio", "Impacto capital invertido", "Impacto libertad"]) {
    const expression = movements.properties[name].formula.expression;
    assert.match(expression, /Estado.*Confirmado/s);
    assert.match(expression, /Intenci.n.*Real/s);
    assert.match(expression, /Ignorado/s);
  }
});

test("seeds the approved roadmap and weekly review without financial records", () => {
  const blueprint = buildBlueprint();
  const roadmap = blueprint.databases.find((item) => item.key === "roadmap");
  assert.deepEqual(
    roadmap.seeds.map((seed) => seed.key),
    ["bot_10k", "bot_50k", "first_section8_property", "three_properties", "five_properties", "net_worth_500k", "net_worth_1m"],
  );
  assert.equal(blueprint.databases.find((item) => item.key === "movements").seeds.length, 0);
});

test("includes the personal investment policy as idempotent page content", () => {
  const policy = buildBlueprint().pages.find((page) => page.key === "policy");
  assert.equal(policy.contentKey, "libertad-policy-v1");
  assert.match(policy.blocks.map((block) => block.text).join("\n"), /70\/20\/10/);
  assert.match(policy.blocks.map((block) => block.text).join("\n"), /indices|índices/i);
  assert.match(policy.blocks.map((block) => block.text).join("\n"), /FOMO/);
});
```

- [ ] **Step 2: Run the test and verify RED**

Run:

```powershell
node --test tests/notion/blueprint.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `scripts/notion/blueprint.mjs`.

- [ ] **Step 3: Implement the minimal blueprint**

Create `scripts/notion/blueprint.mjs` with these exported contracts:

```js
export const ROOT_PAGE_ID = "39127c1919fe80f498f3d8e1cd551470";

const guarded = (body) =>
  `if(prop("Estado") == "Confirmado" and prop("Intención") == "Real" and not prop("Ignorado"), ${body}, 0)`;

export function buildBlueprint() {
  return {
    rootPageId: ROOT_PAGE_ID,
    pages: [
      { key: "dashboard", title: "Dashboard" },
      { key: "capture", title: "Captura" },
      { key: "review", title: "Revisión" },
      { key: "margin", title: "Margen" },
      { key: "decisions_page", title: "Decisiones" },
      { key: "investments_page", title: "Inversiones" },
      { key: "businesses_page", title: "Negocios" },
      { key: "debt_page", title: "Deuda" },
      { key: "freedom", title: "Libertad" },
      { key: "roadmap_page", title: "Roadmap" },
      { key: "policy", title: "Política", contentKey: "libertad-policy-v1", blocks: policyBlocks },
      { key: "system", title: "Sistema" },
    ],
    databases: createDatabaseBlueprints(guarded),
  };
}

const policyBlocks = [
  { type: "heading_1", text: "Política personal de inversión" },
  { type: "paragraph", text: "Objetivo: construir libertad financiera con paciencia, diversificación, interés compuesto y evitando errores grandes." },
  { type: "heading_2", text: "Ejecución" },
  { type: "bulleted_list_item", text: "Automatizar aportes; no depender de motivación ni fuerza de voluntad." },
  { type: "bulleted_list_item", text: "Aplicar 70/20/10 a aumentos: 70% ahorro o inversión, 20% mejora de vida, 10% gusto personal." },
  { type: "heading_2", text: "Cartera base" },
  { type: "bulleted_list_item", text: "Priorizar índices simples: ETF USA, ETF Europa y mercados emergentes." },
  { type: "bulleted_list_item", text: "Oro preferentemente mediante ETF con réplica física; Bitcoin directo y acotado." },
  { type: "heading_2", text: "Fricción anti-error" },
  { type: "bulleted_list_item", text: "Esperar 48 horas ante pánico, euforia, FOMO, comparación o compras emocionales." },
  { type: "bulleted_list_item", text: "Evaluar deuda por costo total, cuota, tasa, presión mensual y efecto sobre libertad." },
];
```

`createDatabaseBlueprints()` must return exactly these database keys and titles:

```js
[
  ["configuration", "Configuración", "system"],
  ["movements", "Movimientos", "system"],
  ["notes", "Notas", "capture"],
  ["months", "Meses", "review"],
  ["fixed_expenses", "Gastos fijos", "margin"],
  ["assets", "Activos", "freedom"],
  ["investments", "Inversiones", "investments_page"],
  ["debts", "Deudas", "debt_page"],
  ["decisions", "Decisiones", "decisions_page"],
  ["businesses", "Negocios", "businesses_page"],
  ["roadmap", "Roadmap", "roadmap_page"],
  ["reviews", "Revisiones", "review"],
]
```

Use small helpers for property schemas:

```js
const title = () => ({ type: "title", title: {} });
const text = () => ({ type: "rich_text", rich_text: {} });
const number = (format = "number") => ({ type: "number", number: { format } });
const checkbox = () => ({ type: "checkbox", checkbox: {} });
const date = () => ({ type: "date", date: {} });
const select = (...options) => ({
  type: "select",
  select: { options: options.map((name) => ({ name, color: "default" })) },
});
const relation = (targetKey, single = false) => ({ type: "relation_ref", targetKey, single });
const formula = (expression) => ({ type: "formula", formula: { expression } });
```

Define all properties from the approved design. In particular, `Movimientos` must include the already-created columns and these exact formulas:

```js
"Importe USD": formula('if(prop("Moneda") == "USD", prop("Importe original"), if(prop("Moneda") == "UYU" and prop("Cotización") > 0, prop("Importe original") / prop("Cotización"), 0))'),
Mes: formula('formatDate(prop("Fecha"), "YYYY-MM")'),
Confirmable: formula('(prop("Estado") == "Detectado" or prop("Estado") == "En revisión") and prop("Intención") == "Real" and not prop("Ignorado") and prop("Importe original") > 0 and prop("Tipo") != "Decisión"'),
"Impacto patrimonio": formula(guarded('if(prop("Tipo") == "Gasto" or prop("Tipo") == "Deuda", -prop("Importe USD"), if(prop("Tipo") == "Ingreso" or prop("Tipo") == "Ahorro" or prop("Tipo") == "Inversión", prop("Importe USD"), 0))')),
"Impacto capital invertido": formula(guarded('if(prop("Tipo") == "Inversión", prop("Importe USD"), 0)')),
"Impacto libertad": formula(guarded('if(prop("Tipo") == "Gasto", if(prop("Recurrente"), prop("Importe USD") * 12 * 25, prop("Importe USD") * 25), 0)')),
```

Use this complete property matrix; the first property on each line is the title property:

```text
Configuración: Nombre:title, Fecha base:date, Patrimonio base USD:number, Capital invertido base USD:number, Sueldo mensual USD:number, Gasto mensual deseado USD:number, Aporte mensual USD:number, Retorno anual esperado:percent, Cotización UYU/USD:number, Inversión aumento:percent, Mejora de vida:percent, Gusto personal:percent, Gasto anual:formula, Número de libertad:formula, Regla válida:formula.

Movimientos: Movimiento:title, Estado:select(Detectado|En revisión|Confirmado|Ignorado), Tipo:select(Gasto|Ingreso|Inversión|Ahorro|Deuda|Decisión), Intención:select(Real|Intención|Pensado|Negado), Importe original:number, Moneda:select(USD|UYU), Cotización:number, Fecha:date, Categoría:select(Vivienda|Transporte|Comida|Salud|Educación|Ocio|Tecnología|Inversión|Ingreso|Deuda|Compra grande|Otro), Recurrente:checkbox, Impulso:checkbox, Ignorado:checkbox, Texto original:text, Nota origen:relation(Notas), Configuración:relation-one(Configuración), Fecha de confirmación:date, Importe USD:formula, Mes:formula, Confirmable:formula, Impacto patrimonio:formula, Impacto capital invertido:formula, Impacto libertad:formula.

Notas: Nota:title, Estado:select(Captura|En revisión|Procesada|Archivada), Carpeta:select(Captura rápida|Gastos|Ingresos|Inversiones|Compras grandes|Errores financieros|Resumen mensual|Número libertad financiera|Macro / Liquidez), Moneda predeterminada:select(USD|UYU), Fecha:date, Movimientos detectados:relation(Movimientos), Requiere reconfirmación:checkbox, Texto original:text.

Meses: Mes:title, Fecha inicial:date, Movimientos:relation(Movimientos), Ingresos:rollup, Gastos:rollup, Inversiones:rollup, Ahorros:rollup, Deuda nueva:rollup, Compras impulsivas:rollup, Gastos vivienda:rollup, Gastos transporte:rollup, Gastos comida:rollup, Margen mensual:formula, Tasa de ahorro:formula, Estado del margen:formula.

Gastos fijos: Gasto:title, Categoría:select(Vivienda|Transporte|Comida|Salud|Educación|Servicios|Otro), Importe mensual:number, Moneda:select(USD|UYU), Cotización:number, Activo:checkbox, Esencial:checkbox, Nota:text, Configuración:relation-one(Configuración), Importe USD:formula.

Activos: Activo:title, Categoría:select(Vivienda|Vehículo|Efectivo|Inmueble de inversión|Inversión financiera|Otro), Valor estimado USD:number, Deuda asociada USD:number, Cuenta como inversión:checkbox, Estado:select(Activo|Vendido|Archivado), Configuración:relation-one(Configuración), Valor neto:formula, Capital invertido:formula.

Inversiones: Activo:title, Clave:text, Clase:select(ETF USA|ETF Europa|Emergentes|Oro|Bitcoin|Bienes raíces|Bot especulativo), Valor actual USD:number, Objetivo %:percent, Total cartera:number, Peso actual:formula, Diferencia:formula, Estado:formula, Configuración:relation-one(Configuración).

Deudas: Deuda:title, Principal USD:number, Cuota mensual USD:number, Plazo meses:number, Tasa anual:percent, Costo total USD:number, Intereses USD:number, Uso:select(Herramienta|Consumo|Mixta|Desconocida), Riesgo:select(Bajo|Medio|Alto|Sin datos), Estado:select(Activa|Pagada|Potencial), Fecha:date, Movimiento origen:relation(Movimientos), Presión mensual:formula, Impacto libertad:formula.

Decisiones: Decisión:title, Estado:select(Borrador|Esperando 48h|Revisada|Ejecutada|Descartada), Tipo:select(Compra|Deuda|Inversión|Cambio de plan|Otro), Costo USD:number, Costo mensual USD:number, Deuda requerida:checkbox, Impulso:checkbox, FOMO:checkbox, Comparación:checkbox, Consumo emocional:checkbox, Esperar 48 horas:checkbox, Acción sugerida:text, Fecha:date, Movimiento ejecutado:relation(Movimientos), Impacto libertad:formula.

Negocios: Negocio:title, Estado:select(Idea|Validando|Activo|Pausado|Cerrado), Ingresos mensuales USD:number, Costos mensuales USD:number, Caja USD:number, Capital aportado USD:number, Retiros USD:number, Reinversión USD:number, Deuda USD:number, Valor estimado USD:number, Confianza:select(Baja|Media|Alta), Horas mensuales:number, Notas:text, Ganancia mensual:formula, Valor operativo neto:formula, Ganancia por hora:formula.

Roadmap: Hito:title, Clave:text, Base:select(Capital invertido|Patrimonio neto|Capital operativo bot|Propiedades Section 8|Propiedades con flujo positivo), Objetivo:number, Valor actual:number, Unidad:select(USD|Propiedades), Descripción:text, Condiciones:text, Riesgos:text, Regla de lectura:text, Orden:number, Progreso:formula, Distancia:formula, Estado:formula.

Revisiones: Revisión:title, Clave:text, Tipo:select(Semanal|Mensual), Fecha:date, Estado:select(Pendiente|Incompleta|Cumplida), Completada:checkbox, Detalle:text, Próxima acción:text, Mes:relation(Meses).
```

Use these additional exact formulas:

```js
// Configuración
"Gasto anual": formula('prop("Gasto mensual deseado USD") * 12'),
"Número de libertad": formula('prop("Gasto mensual deseado USD") * 12 * 25'),
"Regla válida": formula('prop("Inversión aumento") + prop("Mejora de vida") + prop("Gusto personal") == 1'),

// Meses
"Margen mensual": formula('prop("Ingresos") - prop("Gastos") - prop("Deuda nueva")'),
"Tasa de ahorro": formula('if(prop("Ingresos") > 0, (prop("Ahorros") + prop("Inversiones")) / prop("Ingresos"), 0)'),
"Estado del margen": formula('ifs(prop("Margen mensual") < 0, "Frágil", prop("Tasa de ahorro") < 0.10, "Ajustado", prop("Tasa de ahorro") >= 0.25, "Fuerte", "Estable")'),

// Activos
"Valor neto": formula('prop("Valor estimado USD") - prop("Deuda asociada USD")'),
"Capital invertido": formula('if(prop("Cuenta como inversión"), prop("Valor neto"), 0)'),

// Inversiones
"Peso actual": formula('if(prop("Total cartera") > 0, prop("Valor actual USD") / prop("Total cartera"), 0)'),
Diferencia: formula('prop("Peso actual") - prop("Objetivo %")'),
Estado: formula('ifs(prop("Diferencia") > 0.05, "Sobrepeso", prop("Diferencia") < -0.05, "Bajo peso", "Alineado")'),

// Negocios
"Ganancia mensual": formula('prop("Ingresos mensuales USD") - prop("Costos mensuales USD")'),
"Valor operativo neto": formula('prop("Caja USD") + prop("Valor estimado USD") - prop("Deuda USD")'),
"Ganancia por hora": formula('if(prop("Horas mensuales") > 0, prop("Ganancia mensual") / prop("Horas mensuales"), 0)'),

// Roadmap
Progreso: formula('if(prop("Objetivo") > 0, min(1, prop("Valor actual") / prop("Objetivo")), 0)'),
Distancia: formula('max(0, prop("Objetivo") - prop("Valor actual"))'),
Estado: formula('ifs(prop("Progreso") >= 1, "Completada", prop("Valor actual") > 0, "En progreso", "Bloqueada")'),
```

Roadmap seeds must use the stable keys asserted by the test and the values from `src/lib/finance/constants.ts`. Review seeds must use the nine entries from `WEEKLY_EXECUTION_ITEMS`. No database other than roadmap, reviews, configuration, and investments may contain seed rows.

- [ ] **Step 4: Run the test and verify GREEN**

Run:

```powershell
node --test tests/notion/blueprint.test.mjs
```

Expected: 5 tests PASS.

- [ ] **Step 5: Commit the blueprint**

```powershell
git add scripts/notion/blueprint.mjs tests/notion/blueprint.test.mjs
git commit -m "feat: define Notion workspace blueprint"
```

### Task 2: Notion HTTP client

**Files:**
- Create: `tests/notion/notion-client.test.mjs`
- Create: `scripts/notion/notion-client.mjs`

- [ ] **Step 1: Write failing transport tests**

```js
// tests/notion/notion-client.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createNotionClient, NotionApiError } from "../../scripts/notion/notion-client.mjs";

test("sends the current API version without exposing the token", async () => {
  const calls = [];
  const client = createNotionClient({
    token: "secret-token",
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ object: "page", id: "root" }), { status: 200 });
    },
  });
  await client.request("GET", "/v1/pages/root");
  assert.equal(calls[0].init.headers["Notion-Version"], "2026-03-11");
  assert.doesNotMatch(JSON.stringify(await client.safeDiagnostics()), /secret-token/);
});

test("paginates list endpoints", async () => {
  let call = 0;
  const client = createNotionClient({
    token: "x",
    fetchImpl: async () => new Response(JSON.stringify(
      call++ === 0
        ? { results: [{ id: "a" }], has_more: true, next_cursor: "next" }
        : { results: [{ id: "b" }], has_more: false, next_cursor: null },
    ), { status: 200 }),
  });
  assert.deepEqual((await client.listAll("POST", "/v1/search", {})).map((item) => item.id), ["a", "b"]);
});

test("retries 429 then succeeds", async () => {
  let attempts = 0;
  const client = createNotionClient({
    token: "x",
    sleep: async () => {},
    fetchImpl: async () => {
      attempts += 1;
      return attempts === 1
        ? new Response(JSON.stringify({ code: "rate_limited", message: "slow" }), { status: 429 })
        : new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.deepEqual(await client.request("GET", "/v1/pages/root"), { ok: true });
  assert.equal(attempts, 2);
});

test("throws a sanitized API error after terminal failure", async () => {
  const client = createNotionClient({
    token: "secret-token",
    fetchImpl: async () => new Response(JSON.stringify({ code: "unauthorized", message: "bad secret-token" }), { status: 401 }),
  });
  await assert.rejects(() => client.request("GET", "/v1/pages/root"), (error) => {
    assert.ok(error instanceof NotionApiError);
    assert.equal(error.status, 401);
    assert.doesNotMatch(error.message, /secret-token/);
    return true;
  });
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --test tests/notion/notion-client.test.mjs`

Expected: FAIL with missing module.

- [ ] **Step 3: Implement the client**

Implement `createNotionClient({ token, fetchImpl = fetch, sleep })` with:

```js
const API_BASE = "https://api.notion.com";
const API_VERSION = "2026-03-11";
const RETRYABLE = new Set([409, 429, 500, 502, 503, 504]);

export class NotionApiError extends Error {
  constructor({ status, code, message, path }) {
    super(`Notion ${status} ${code ?? "api_error"} on ${path}: ${message}`);
    this.name = "NotionApiError";
    this.status = status;
    this.code = code;
    this.path = path;
  }
}
```

`request()` must add authorization internally, never return headers, redact every occurrence of the token from error text, retry at most three times, and honor `Retry-After` up to 10 seconds. `listAll()` must append `start_cursor` to JSON bodies and collect `results` until `has_more` is false.

- [ ] **Step 4: Run and verify GREEN**

Run: `node --test tests/notion/notion-client.test.mjs`

Expected: 4 tests PASS.

- [ ] **Step 5: Commit the client**

```powershell
git add scripts/notion/notion-client.mjs tests/notion/notion-client.test.mjs
git commit -m "feat: add safe Notion API client"
```

### Task 3: Discovery and non-destructive planner

**Files:**
- Create: `tests/notion/planner.test.mjs`
- Create: `scripts/notion/discovery.mjs`
- Create: `scripts/notion/planner.mjs`

- [ ] **Step 1: Write failing planner tests**

```js
// tests/notion/planner.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { buildPlan } from "../../scripts/notion/planner.mjs";

const blueprint = {
  pages: [{ key: "system", title: "Sistema" }],
  databases: [{
    key: "movements",
    name: "Movimientos",
    parentKey: "system",
    properties: { Movimiento: { type: "title", title: {} }, Ignorado: { type: "checkbox", checkbox: {} } },
    views: [],
    seeds: [],
  }],
};

test("creates only missing resources", () => {
  const plan = buildPlan({ blueprint, discovered: { pages: [], databases: [] } });
  assert.deepEqual(plan.operations.map((operation) => operation.type), ["create_page", "create_database"]);
});

test("adds a compatible missing property without replacing the database", () => {
  const discovered = {
    pages: [{ key: "system", id: "page-system", title: "Sistema" }],
    databases: [{ key: "movements", id: "db", dataSourceId: "ds", name: "Movimientos", properties: { Movimiento: { type: "title" } }, views: [], rows: [] }],
  };
  const plan = buildPlan({ blueprint, discovered });
  assert.deepEqual(plan.operations, [{ type: "add_property", databaseKey: "movements", dataSourceId: "ds", name: "Ignorado", schema: { type: "checkbox", checkbox: {} } }]);
});

test("blocks incompatible property types and emits no destructive operation", () => {
  const discovered = {
    pages: [{ key: "system", id: "page-system", title: "Sistema" }],
    databases: [{ key: "movements", id: "db", dataSourceId: "ds", name: "Movimientos", properties: { Movimiento: { type: "title" }, Ignorado: { type: "rich_text" } }, views: [], rows: [] }],
  };
  const plan = buildPlan({ blueprint, discovered });
  assert.equal(plan.blockers[0].code, "property_type_conflict");
  assert.equal(plan.operations.length, 0);
  assert.ok(plan.operations.every((operation) => !["delete", "rename", "replace"].includes(operation.type)));
});

test("is idempotent when discovered state matches", () => {
  const discovered = {
    pages: [{ key: "system", id: "page-system", title: "Sistema" }],
    databases: [{ key: "movements", id: "db", dataSourceId: "ds", name: "Movimientos", properties: { Movimiento: { type: "title" }, Ignorado: { type: "checkbox" } }, views: [], rows: [] }],
  };
  const plan = buildPlan({ blueprint, discovered });
  assert.deepEqual(plan.operations, []);
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --test tests/notion/planner.test.mjs`

Expected: FAIL with missing module.

- [ ] **Step 3: Implement discovery**

`discoverWorkspace({ client, blueprint, state })` must:

1. Retrieve the root page to prove access.
2. Search accessible pages and databases with `POST /v1/search`.
3. Normalize titles with Unicode NFD, lowercase, trimmed whitespace, and removed diacritics.
4. Resolve each blueprint title only among descendants or resources referenced by the saved state.
5. Retrieve each database and its `data_sources`.
6. Retrieve each data source schema and existing views.
7. Return duplicate matches as `{ duplicates: [{ key, ids }] }` instead of choosing one.

The returned shape must be:

```js
{
  root: { id },
  pages: [{ key, id, title }],
  databases: [{ key, id, dataSourceId, name, properties, views, rows }],
  duplicates: [],
}
```

- [ ] **Step 4: Implement the planner**

`buildPlan({ blueprint, discovered })` must be pure and return:

```js
{
  operations: [],
  blockers: [],
  preserved: [],
  manual: [],
}
```

Allowed operation names are fixed:

```js
export const ALLOWED_OPERATIONS = new Set([
  "create_page",
  "seed_page_content",
  "create_database",
  "add_property",
  "create_relation",
  "create_view",
  "seed_row",
]);
```

The planner must reject any unknown operation. Formula or status properties missing from an existing data source must become manual items if the API refuses schema mutation; they must never trigger replacement. Duplicate resources and type conflicts become blockers.

- [ ] **Step 5: Run and verify GREEN**

Run: `node --test tests/notion/planner.test.mjs`

Expected: 4 tests PASS.

- [ ] **Step 6: Commit discovery and planning**

```powershell
git add scripts/notion/discovery.mjs scripts/notion/planner.mjs tests/notion/planner.test.mjs
git commit -m "feat: plan incremental Notion workspace changes"
```

### Task 4: Executor and idempotent resume

**Files:**
- Create: `tests/notion/executor.test.mjs`
- Create: `scripts/notion/executor.mjs`

- [ ] **Step 1: Write failing executor tests**

```js
// tests/notion/executor.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { executePlan } from "../../scripts/notion/executor.mjs";

test("dry run performs no writes", async () => {
  let writes = 0;
  const result = await executePlan({
    apply: false,
    plan: { blockers: [], operations: [{ type: "create_page", key: "dashboard", title: "Dashboard" }] },
    adapter: { apply: async () => { writes += 1; } },
  });
  assert.equal(writes, 0);
  assert.equal(result.planned.length, 1);
});

test("orders dependencies before relations views and seeds", async () => {
  const order = [];
  await executePlan({
    apply: true,
    plan: { blockers: [], operations: [
      { type: "seed_row", databaseKey: "a" },
      { type: "create_relation", databaseKey: "a" },
      { type: "create_database", key: "a" },
      { type: "create_page", key: "root" },
      { type: "create_view", databaseKey: "a" },
    ] },
    adapter: { apply: async (operation) => order.push(operation.type) },
  });
  assert.deepEqual(order, ["create_page", "create_database", "create_relation", "create_view", "seed_row"]);
});

test("blockers prevent all writes", async () => {
  let writes = 0;
  await assert.rejects(() => executePlan({
    apply: true,
    plan: { blockers: [{ code: "duplicate" }], operations: [{ type: "create_page" }] },
    adapter: { apply: async () => { writes += 1; } },
  }), /blockers/);
  assert.equal(writes, 0);
});

test("halts after a failed operation and reports completed work", async () => {
  let count = 0;
  const error = await executePlan({
    apply: true,
    plan: { blockers: [], operations: [{ type: "create_page", key: "a" }, { type: "create_page", key: "b" }] },
    adapter: { apply: async () => { count += 1; if (count === 2) throw new Error("stop"); } },
  }).catch((caught) => caught);
  assert.deepEqual(error.completed.map((item) => item.key), ["a"]);
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --test tests/notion/executor.test.mjs`

Expected: FAIL with missing module.

- [ ] **Step 3: Implement executor and Notion adapter**

Implement `executePlan()` as a generic ordered runner. Add `createNotionAdapter({ client, ids })` in the same module with one method per allowed operation:

- `create_page`: `POST /v1/pages` under the resolved parent page.
- `seed_page_content`: retrieve child blocks, look for the stable content marker, and append the approved blocks only when the marker is absent.
- `create_database`: `POST /v1/databases` with the initial data source and all non-relation properties supported at creation time.
- `add_property`: `PATCH /v1/data_sources/{id}` with only the missing property.
- `create_relation`: patch after both target data source IDs exist.
- `create_view`: `POST /v1/views` with filters and sorts from the blueprint.
- `seed_row`: query by stable key first, then `POST /v1/pages` only if absent.

After every creation, update the in-memory ID map and return `{ operation, resourceId }`. Do not implement deletion endpoints.

- [ ] **Step 4: Run and verify GREEN**

Run: `node --test tests/notion/executor.test.mjs`

Expected: 4 tests PASS.

- [ ] **Step 5: Commit executor**

```powershell
git add scripts/notion/executor.mjs tests/notion/executor.test.mjs
git commit -m "feat: execute safe Notion setup plans"
```

### Task 5: Sanitized report, CLI, and secure launcher

**Files:**
- Create: `tests/notion/safety.test.mjs`
- Create: `scripts/notion/report.mjs`
- Create: `scripts/notion/cli.mjs`
- Create: `scripts/notion/run-setup.ps1`
- Modify: `package.json`

- [ ] **Step 1: Write failing safety tests**

```js
// tests/notion/safety.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { sanitize, validatePlanSafety } from "../../scripts/notion/report.mjs";
import { parseArgs } from "../../scripts/notion/cli.mjs";

test("redacts tokens recursively", () => {
  const value = sanitize({ message: "Bearer secret", nested: ["secret"] }, ["secret"]);
  assert.doesNotMatch(JSON.stringify(value), /secret/);
  assert.match(JSON.stringify(value), /REDACTED/);
});

test("rejects destructive operations", () => {
  assert.throws(() => validatePlanSafety({ operations: [{ type: "delete_database" }] }), /destructive|unsupported/i);
});

test("defaults to dry run and rejects token arguments", () => {
  assert.deepEqual(parseArgs([]), { apply: false, json: false });
  assert.throws(() => parseArgs(["--token", "secret"]), /environment|token/i);
  assert.deepEqual(parseArgs(["--apply", "--json"]), { apply: true, json: true });
});
```

- [ ] **Step 2: Run and verify RED**

Run: `node --test tests/notion/safety.test.mjs`

Expected: FAIL with missing modules.

- [ ] **Step 3: Implement report and CLI contracts**

`report.mjs` must export:

```js
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const allowed = new Set(["create_page", "seed_page_content", "create_database", "add_property", "create_relation", "create_view", "seed_row"]);

export function sanitize(value, secrets = []) {
  const active = secrets.filter(Boolean);
  if (typeof value === "string") {
    return active.reduce((text, secret) => text.replaceAll(secret, "[REDACTED]"), value);
  }
  if (Array.isArray(value)) return value.map((item) => sanitize(item, active));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sanitize(item, active)]));
  }
  return value;
}

export function validatePlanSafety(plan) {
  for (const operation of plan.operations ?? []) {
    if (!allowed.has(operation.type)) {
      throw new Error(`Unsupported or destructive operation: ${operation.type}`);
    }
  }
  return plan;
}

export function renderReport({ mode, discovered, plan, result = {}, manual = [] }) {
  return [
    `Modo: ${mode}`,
    `Páginas encontradas: ${discovered.pages?.length ?? 0}`,
    `Bases encontradas: ${discovered.databases?.length ?? 0}`,
    `Operaciones: ${plan.operations?.length ?? 0}`,
    `Bloqueos: ${plan.blockers?.length ?? 0}`,
    `Completadas: ${result.completed?.length ?? 0}`,
    `Ajustes manuales: ${manual.length}`,
  ].join("\n");
}

export async function writeJsonReport(path, payload, secrets = []) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  await writeFile(temporary, `${JSON.stringify(sanitize(payload, secrets), null, 2)}\n`, "utf8");
  await rename(temporary, path);
}
```

`cli.mjs` must export `parseArgs()` without side effects and run `main()` only when executed directly. Behavior:

1. Accept only `--apply` and `--json`.
2. Require `NOTION_TOKEN` at runtime.
3. Load `.tmp/notion-libertad-state.json` when present.
4. Build blueprint, discover, plan, validate, and render.
5. In dry-run, exit `0` when safe and `2` when blockers exist.
6. With `--apply`, execute only when there are no blockers.
7. Write sanitized state and report atomically beneath `.tmp/`.
8. Never import Supabase modules or read `.env*` files.

- [ ] **Step 4: Implement the secure PowerShell launcher**

```powershell
# scripts/notion/run-setup.ps1
param([switch]$Apply, [switch]$Json)
$secure = Read-Host "Token de la conexión Libertad OS Setup" -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:NOTION_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  $arguments = @("scripts/notion/cli.mjs")
  if ($Apply) { $arguments += "--apply" }
  if ($Json) { $arguments += "--json" }
  & node @arguments
  exit $LASTEXITCODE
}
finally {
  Remove-Item Env:NOTION_TOKEN -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  $secure.Dispose()
}
```

- [ ] **Step 5: Add focused package scripts**

Add to `package.json`:

```json
"test:notion": "node --test tests/notion/blueprint.test.mjs tests/notion/notion-client.test.mjs tests/notion/planner.test.mjs tests/notion/executor.test.mjs tests/notion/safety.test.mjs",
"notion:plan": "powershell -NoProfile -ExecutionPolicy Bypass -File scripts/notion/run-setup.ps1",
"notion:setup": "powershell -NoProfile -ExecutionPolicy Bypass -File scripts/notion/run-setup.ps1 -Apply"
```

- [ ] **Step 6: Run and verify GREEN**

Run:

```powershell
npm run test:notion
```

Expected: 20 tests PASS and no network calls.

- [ ] **Step 7: Commit CLI and safety layer**

```powershell
git add package.json scripts/notion/cli.mjs scripts/notion/report.mjs scripts/notion/run-setup.ps1 tests/notion/safety.test.mjs
git commit -m "feat: add secure Notion setup CLI"
```

### Task 6: Full local verification

**Files:**
- Modify only if tests expose defects: files created in Tasks 1-5.

- [ ] **Step 1: Run the complete focused suite**

```powershell
npm run test:notion
```

Expected: all tests PASS with zero warnings and zero HTTP requests.

- [ ] **Step 2: Run lint on installer files**

```powershell
npx eslint scripts/notion tests/notion
```

Expected: exit `0`.

- [ ] **Step 3: Verify repository safety constraints**

```powershell
rg -n "NOTION_TOKEN|Authorization|Bearer" scripts/notion tests/notion
git diff --check
git status --short
```

Expected: token references are variable names or tests only; no literal real token, no `.env` file, no Supabase import, and no whitespace errors.

- [ ] **Step 4: Review the final diff**

```powershell
git diff --stat
git diff -- scripts/notion tests/notion package.json
```

Expected: only the installer, its tests, and package scripts changed.

- [ ] **Step 5: Commit verification fixes if any**

If Step 1-4 required changes, stage only the affected installer files and commit:

```powershell
git add package.json scripts/notion tests/notion
git commit -m "test: harden Notion workspace installer"
```

If no files changed, do not create an empty commit.

### Task 7: Notion dry run and application

**Files:**
- Runtime output only: `.tmp/notion-libertad-state.json`, `.tmp/notion-libertad-report.json`

- [ ] **Step 1: Run the read-only plan**

The user runs:

```powershell
npm run notion:plan
```

Expected: masked token prompt, successful access to root page, inventory of existing `Configuración`, `Movimientos`, and `Notas`, zero writes, and a Spanish plan summary.

- [ ] **Step 2: Resolve blockers without automatic destructive changes**

If the report finds duplicates or type conflicts, stop. Rename or remove nothing automatically. Present each conflicting title, ID, and expected type to the user, then update Notion manually or revise the blueprint only after explicit approval.

- [ ] **Step 3: Apply the safe plan**

After a clean dry run, the user runs:

```powershell
npm run notion:setup
```

Expected: creation and completion of the approved pages, databases, properties, relations, views, and seed rows; no deletion; no Supabase access.

- [ ] **Step 4: Prove idempotence with a second dry run**

```powershell
npm run notion:plan
```

Expected: zero create/update operations except explicitly listed manual adjustments unsupported by the API.

- [ ] **Step 5: Complete the short manual checklist**

In `Movimientos`, manually create:

1. `Confirmar`: request confirmation, set Estado to `Confirmado`, set Fecha de confirmación to now.
2. `Reabrir`: set Estado to `En revisión`, clear Fecha de confirmación.

Do not perform this step until the second dry run confirms that formulas still guard Estado, Intención, and Ignorado.

- [ ] **Step 6: Test with a disposable movement**

Create a recurring USD 100 expense with Estado `Detectado`, Intención `Real`, and Ignorado unchecked.

Expected before confirmation:

```text
Importe USD = 100
Confirmable = true
Impacto patrimonio = 0
Impacto libertad = 0
```

Expected after confirmation:

```text
Confirmable = false
Impacto patrimonio = -100
Impacto libertad = 30000
```

Expected after reopening: both impacts return to `0`. Delete the disposable row after validation.

### Task 8: Prepare the separate data-migration phase

**Files:**
- Create: `docs/superpowers/specs/2026-07-02-notion-data-migration-design.md` only after Task 7 succeeds.

- [ ] **Step 1: Record verified Notion IDs and remaining limitations**

Use the sanitized `.tmp/notion-libertad-state.json` and Task 7 results. Do not include the token or user financial values.

- [ ] **Step 2: Draft the migration design with explicit invariants**

The new design must require read-only Supabase export, source-ID deduplication, preservation of note text and detected analysis, confirmed-only real imports, total comparisons, and rollback by deleting only rows tagged with the migration run ID.

- [ ] **Step 3: Stop for user review before any financial data migration**

No import command may be implemented or run until the separate migration design is approved.
