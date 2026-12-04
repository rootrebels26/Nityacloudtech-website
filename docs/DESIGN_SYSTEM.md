# DESIGN SYSTEM — Nitya CloudTech

**Scope:** every authenticated product surface (admin ERP, instructor console, student portal,
authentication, pricing). The public marketing site keeps its dark brand identity.

---

## 1. Why a scoped system (and not a global theme swap)

The marketing site is intentionally dark and heavily customised (40+ bespoke section components).
Re-tokenising it would have risked the live public pages. Instead:

* `.product-scope` (in `src/app/globals.css`) defines a **light** palette and remaps the
  slate/white/cyan scales that legacy product pages already use. Tailwind v4 utilities read CSS
  variables at use time, so existing markup (`bg-slate-950`, `text-white`, `border-white/10`)
  becomes a light, high-contrast surface without editing thousands of class names.
* New and redesigned screens use the **semantic tokens** (`--ui-*`) through the UI kit.

Both layers are active at once: a page rewritten with the kit and a page that was not both
render coherently inside the same shell.

---

## 2. Colour tokens

| Token | Value | Use |
| --- | --- | --- |
| `--ui-bg` | `#f6f7fb` | page background |
| `--ui-surface` | `#ffffff` | cards, inputs, popovers |
| `--ui-surface-muted` | `#f8f9fc` | table head, hover, empty states |
| `--ui-border` | `#e4e8f0` | hairlines |
| `--ui-border-strong` | `#d3dae7` | inputs, dashed empty states |
| `--ui-text` | `#0b1526` | headings / primary text (midnight navy) |
| `--ui-text-muted` | `#55617a` | body / secondary |
| `--ui-text-subtle` | `#7c879c` | captions, metadata |
| `--ui-brand` | `#4f46e5` | primary action, active nav (indigo) |
| `--ui-brand-hover` | `#4338ca` | hover |
| `--ui-brand-soft` | `#eef0fe` | active nav pill, badges |
| `--ui-accent` | `#0891b2` | info accent (cyan, used sparingly) |
| `--ui-success` / soft | `#15803d` / `#e9f7ef` | paid, present, ready |
| `--ui-warning` / soft | `#b45309` / `#fdf4e7` | pending, missing sections |
| `--ui-danger` / soft | `#b91c1c` / `#fdeeee` | failed, destructive |

Gradient buttons keep white labels via `.product-scope [class*="bg-gradient-to"]`, because
`--color-white` is remapped for text on light surfaces.

---

## 3. Shape, depth, motion, type

| Token | Value |
| --- | --- |
| `--ui-radius-sm` / `--ui-radius` / `--ui-radius-lg` | 8px / 12px / 16px |
| `--ui-shadow-sm` | `0 1px 2px rgba(11,21,38,.05)` |
| `--ui-shadow` | `0 1px 3px …, 0 8px 24px -12px …` |
| `--ui-ring` | `0 0 0 3px rgba(79,70,229,.25)` (focus) |

Spacing follows Tailwind's scale with a fixed rhythm: page `px-3 sm:px-5 lg:px-7`, sections
`space-y-6`, card padding `p-5`, list rows `px-5 py-3`. Motion is limited to 150–200 ms
colour/transform transitions plus `ui-rise` (8 px fade-up) and skeleton shimmer — all disabled
under `prefers-reduced-motion`.

Typography: `Plus Jakarta Sans` via `--font-sans` (already loaded in the root layout).
Page title `text-xl font-semibold tracking-tight`, card title `text-sm font-semibold`,
body `text-sm`, metadata `text-xs`, caption `text-[11px]`.

Icons: **lucide-react only** (existing dependency), sizes 14/16/18. No emoji as iconography.
