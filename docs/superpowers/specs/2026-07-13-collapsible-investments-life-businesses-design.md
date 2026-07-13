# Collapsible Investments, Life, and Businesses Design

## Goal

Reduce the vertical length of Inversiones, Vida, and Negocios propios without hiding the financial summaries, statuses, or actions needed for a quick review.

## Interaction rule

Summaries remain visible. Long forms and explanatory detail use progressive disclosure. Expansion is always controlled by the user and never changes financial data, persistence, formulas, or confirmation behavior.

## Inversiones

- Keep allocation totals, comparison, policy status, and asset rows visible.
- Convert the trading-bot panel into a collapsible region.
- Its closed header shows operational capital, current-month result, and pending capital.
- The panel starts closed because it is an advanced tool inside an advanced module.

## Vida

- Keep the wheel summary, quick reading, annual goals, and active goals visible.
- Replace the full list of simultaneous area editors with one editor for the selected area.
- Selecting an area in the wheel or quick-reading controls changes the visible editor.
- This avoids hiding the selected context behind a second unrelated accordion state.

## Negocios propios

- Keep aggregate metrics and charts visible.
- Each business card has a compact summary with name, status, monthly profit, cash, and debt.
- Expanding a card reveals all editable operational fields and notes.
- With one business, it starts open. With multiple businesses, only one can be open at a time.
- Adding a business opens the new card through the component's local expansion behavior when it becomes the only card; existing persistence remains unchanged.

## Accessibility

- Use semantic buttons with `aria-expanded` and `aria-controls`.
- Keep visible keyboard focus styles and at least 40-44px targets.
- Do not collapse a section automatically while the user is editing it.
- Hidden content must not remain keyboard-focusable.

## Verification

- Add source-level UI regression assertions for the three disclosure patterns.
- Run the focused regression tests and ESLint for the modified component files.
- Do not use a browser preview, in accordance with the project rules.
