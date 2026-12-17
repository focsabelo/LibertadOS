<!-- BEGIN:nextjs-agent-rules -->
# Next.js Guidance

This project uses a newer Next.js version with breaking changes. When touching Next APIs, routing, config, server/client boundaries, environment variables, or build behavior, read the relevant guide in `node_modules/next/dist/docs/` and heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Libertad OS Agent Rules

Libertad OS is a personal finance app for tracking the path toward financial freedom. It pairs a serious, minimal dashboard with an iCloud Notes-like capture and review flow for natural-language financial notes.

Use `PRODUCT.md` as the product source of truth when product intent, scope, or tone is unclear. Use `docs/FILOSOFIA_INVERSION.md` as the user's personal investment philosophy and business-context source for financial behavior, investment sequencing, debt framing, lifestyle-inflation guardrails, and tone. Keep changes scoped; improve the existing Next.js / TypeScript / Tailwind app, do not rebuild or replace the stack without explicit permission.

## Core Product Rules

- Interpreted financial data only becomes real after explicit user confirmation.
- Detected notes must not update the dashboard before confirmation.
- Do not save interpreted data as transactions or real financial records without manual review.
- Do not delete, overwrite, or migrate user data unless the migration is explicit and safe.
- If localStorage data still exists, preserve it or migrate it deliberately.
- Do not add dependencies unless the existing stack cannot reasonably solve the task.
- Small copy edits, narrow fixes, and instruction-only changes should stay lightweight; do not run heavy design, documentation, or audit workflows unless they are relevant.

## Browser Rules

- Never use the in-app browser, browser-control skills, browser-based visual companions, or local browser previews for this project. Authentication makes those workflows unusable here.
- Do not open localhost or propose browser mockups, browser verification, or browser testing. Work from source files, terminal checks, and screenshots or feedback supplied by the user.

## Project Skill Selection

- Use the smallest set of skills that fully covers the task. One primary skill is the default; add another only for a distinct subtask that genuinely needs it.
- A skill's `description` is its activation boundary. Do not load a skill because it is merely adjacent to the topic, shares a keyword, or might be generally helpful.
- If two skills overlap, choose the narrower match. Do not run both over the same work unless the user explicitly asks for both outputs.
- Explicit skill requests take precedence. Skills that require councils, personas, or parallel advisors (`llm-council`) activate only when the user explicitly asks for that workflow.
- General coding, debugging, and small product changes should not activate marketing, brand, research, personal-finance, legal, career, presentation, or study-document skills.
- Keep advisory skills advisory: `luca` and `nova` review/specify but do not implement; use implementation-oriented project skills when code changes are requested.
- Route common overlaps as follows:
  - `prompt-master` for optimizing a prompt for a named AI tool; `optimizador-prompts` for turning rough notes into a general reusable prompt.
  - `humanizador` for explicitly removing robotic/AI tone; `canon` for cross-asset brand-voice consistency.
  - `verificador-datos` for claim-by-claim fact-checking; `juno` for a multi-source research brief.
  - `arquitecto-presupuesto` for a person's own monthly budget; `tally` for business/project costs and supplied financial files.
  - `presentaciones-visuales` only for self-contained HTML slides; use the dedicated presentation tooling for PPTX or Google Slides.
  - Existing frontend skills remain the default for implementation; `nova` is only for a no-code advisory audit/spec.

## Planning Rules

- Default to direct implementation for clear, well-scoped tasks.
- Do not invoke `superpowers:writing-plans`, `superpowers:executing-plans`, or `superpowers:subagent-driven-development` unless the user explicitly requests that workflow.
- Do not create implementation-plan documents or pause for plan approval unless the user explicitly requests a plan.
- A formal plan may also be used when the task is genuinely ambiguous, spans several independent subsystems, or involves a high-risk migration.
- Having multiple implementation steps alone is not sufficient reason to create a formal plan.
- When coordination is useful, keep it to a short internal checklist and proceed directly with implementation.

## Supabase / Security Rules

- Use only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in browser-safe code.
- Never expose or commit `.env`, `.env.local`, secrets, API keys, `service_role` keys, or private credentials.
- Keep `.env.example` free of real values.
- Every private user table must have RLS enabled.
- RLS policies for private user data must protect rows with `auth.uid() = user_id`.
- Do not bypass RLS from client-side code or allow private data access without a session.
- Every user-created record must be associated with the authenticated user.
- Schema changes must live in `supabase/migrations`.
- Whenever a migration is added or changed, apply it automatically to the linked Supabase project as part of the same task using the Supabase CLI or the available Supabase tooling.
- After applying migrations, verify that the remote migration state is current and report the applied migration files.
- Never stop at telling the user to run a migration manually. If automatic application is genuinely blocked by a missing project link, authentication, permissions, or unavailable tooling, report the exact blocker and the migration that remains pending without claiming it was applied.

## Financial & Notes Rules

- Do not change financial formulas casually; any financial logic change must be deliberate, reviewable, and tested when possible.
- Freedom number = monthly spend x 12 x 25.
- Annual spend = monthly spend x 12.
- Freedom progress = effective invested/productive capital divided by the freedom number. Use this capital for the remaining amount and estimated time.
- Show effective net worth as an amount in USD. For historical closures and Excel, calculate freedom progress from the invested capital and target saved for that month.
- Effective net worth is recorded personal assets net of associated debts, plus the separate portfolio, less separately confirmed debt principal. Keep business analytics separate. Never add monthly results, projected salaries or historical cash flow to recorded balances.
- Income and expenses feed monthly review. Bank and cash balances are reconciled manually. Editing a monthly closure must never alter current balances.
- Monthly review and new closure drafts deduct configured fixed expenses that do not already have a matching recurring payment in Notes. Record these separately from confirmed movements and preserve saved closures.
- Confirmed investments enter the portfolio once. Productive assets count toward invested capital and are already included in net assets. Never add the same investment movement again on top of portfolio totals.
- Recurring confirmed expenses increase effective desired monthly spend.
- One-off expenses affect the freedom number as annualized monthly impact only when shown as `freedomImpact`.
- Preserve the distinction between base assumptions, detected previews, and confirmed note-derived data.
- Always preserve original note text and processed detected data.
- Notes can detect expenses, income, investments, savings, debts, and decisions.
- Only detected items with `intent === "real"` and not ignored are confirmable.
- The parser must distinguish real actions from intentions, thoughts, and negations such as `gaste`, `quiero gastar`, `pense en gastar`, and `no gaste`.
- Keep `vivienda`, `transporte`, and `comida` visually and logically important.
- Keep impulse detection visible and editable; the app can suggest, not judge.
- Do not move notes between folders while the user is typing unless explicitly requested.

## UI Rules

- The product should feel like iCloud Notes crossed with a serious, premium financial dashboard.
- Prefer calm, restrained, high-trust UI over decorative fintech, crypto, trading, gamified, or marketing-page aesthetics.
- Keep dashboard information dense but readable.
- Keep the notes surface familiar: sidebar, note list, editor, detected-data panel.
- Use hierarchy to separate base assumptions, detected preview, confirmed transactions, and dashboard consequences.
- Maintain accessible contrast, visible focus states, readable text, and responsive layouts.
- Avoid unnecessary nested cards; use cards only for repeated items, framed tools, or meaningful groups.
- Keep labels and copy practical, calm, and concise.
- For meaningful UI, UX, layout, navigation, responsive, accessibility, chart, or visual polish work, prefer the relevant project design skills: `redesign-existing-projects` before changing existing screens; `design-taste-frontend` for hierarchy, spacing, and component quality; `high-end-visual-design` for premium polish; `minimalist-ui` for dense, readable surfaces; `brandkit` for Libertad OS identity; `site-architecture` for routes/navigation; and `image-to-code` when implementing from screenshots or visual references.
- Do not invoke heavy design workflows for small copy changes, narrow bug fixes, simple style tweaks, instruction edits, or exploratory work unless the change meaningfully affects the user experience.

## Workflow / Git Rules

Use proportional verification. Do not run `npm run lint` or `npm run build` automatically after every small change; prefer the narrowest check that gives useful signal for the files touched. Run heavier checks when risk justifies them, before meaningful commits, and before push/deploy work.

Run from the project root when relevant:

```bash
npm run lint
npm run build
npm run test:parser
npm run dev
```

- Use `npm run dev` for local development; the app usually runs at `http://127.0.0.1:3000` or `http://localhost:3000`.
- For minor copy, documentation, instruction-only, or very narrow style changes, skip heavy verification unless explicitly requested.
- For parser, financial-logic, persistence, Supabase, routing, config, or user-flow changes, run the most relevant focused tests/checks first, then escalate to lint/build only if the scope or risk calls for it.
- Before any meaningful commit, run relevant checks, review `git status`, review `git diff`, and ensure no secrets or unrelated files are included.
- Stage only relevant files; do not use `git add .` blindly.
- Keep commits scoped to the actual task.
- Do not commit or push when lint/build/relevant tests fail, secrets appear, unrelated files changed, the task is incomplete, or the user asked not to.
- Do not push to `main` without explicit permission.
- Push only when the user asked for it or the task explicitly includes publishing/deploying.
- For user-facing changes, features, bugfixes, behavior changes, financial logic changes, or meaningful design updates, update `CHANGELOG.md`. Skip changelog entries for internal refactors, formatting-only edits, test-only changes, minor instruction edits, and exploratory work unless requested.
- At the end of git work, report commit hash if committed, files committed, push status, and whether Vercel should deploy automatically.

## Important Files

- Product intent: `PRODUCT.md`
- Investment philosophy: `docs/FILOSOFIA_INVERSION.md`
- Main app surface: `src/components/libertad-dashboard.tsx`
- Notes UI: `src/components/financial-notes-module.tsx`
- Financial formulas: `src/lib/finance.ts`
- Natural-language parser and note types: `src/lib/financial-notes.ts`
- Global CSS: `src/app/globals.css`
- Supabase migrations: `supabase/migrations`
