# Design system: Resolvd

Resolvd follows **Datamatics**: pure black and white at data density. The full direction, with recipes for every component, is in `.claude/plans/DesignDirection.md`. This file holds the rules that decide most questions and says how they map to this app.

## Rules

- **No accent hue.** Emphasis comes from inversion, weight and size. No gradients, shadows or blur.
- **Hairlines separate everything.** `border` between rows, `rule` around sections and frames.
- **Square corners.** 2px at most. Only people's avatars are round, and their photos are grayscale.
- **Inversion means the active path:** the current page, the focused row, the chosen segment, primary buttons, tooltips, your own chat messages. Nothing else.
- **Two voices.** Geist for words, Geist Mono (`data`) for ids, numbers, dates and keys. Labels use `signal-label`.
- **Status tints are 7 to 9px marks**, never fills, and always sit beside a text label.
- **Lists are full-width rows**, not cards. No pills or badges.
- **Loading shows a skeleton** with the real layout, never a centred spinner.
- **Respond to the work field, not the window:** `@md/main:`, `@3xl/main:`. Only the sidebar and overlays use viewport breakpoints.
- **WCAG AA in both themes.** Focus is always visible.
- **Copy** is plain, in sentence case, with verbs on buttons and no exclamation marks.

## In this app

| Idea | Here |
|---|---|
| Theme | Dark by default, light as the exact inversion, stored per browser. `/embed` is always light because it sits on customers' sites. |
| Signal band | Last 7 days: conversations started (three quarters height, 55%) and leads captured (full height). CSV imports are left out. |
| Status | New is ready (`unstarted`), contacted is in progress (`started`), closed is done (`completed`). |
| Mark | An R in barcode bars: `components/brand/ResolvdLogo.tsx`, `app/icon.svg`, `public/logo.svg`. |
| Shared pieces | `components/datamatics/`. Class recipes are in `styles.ts`. |
| Tokens | `app/globals.css` |
| Keyboard | `Ctrl+K` opens the page menu. `J`, `K` and `Enter` work in the leads and inbox lists. |

## The chat widget

The widget uses the same square, thin-lined layout and type, but its colours belong to each workspace. Black and white are only the defaults for new workspaces (`convex/lib/widgetDefaults.ts`).
