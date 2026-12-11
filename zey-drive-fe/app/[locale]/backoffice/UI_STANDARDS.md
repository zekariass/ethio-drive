# Backoffice UI Standards

The back office uses the same design tokens as the rest of Zey Drive (defined in
`app/globals.css`). Every screen must look correct in **both light and dark mode**
(dark mode is the `.dark` class on `<html>`; the default theme follows the system).

**Never hard-code colours** (`#hex`, `text-white/40`, `bg-white/[0.04]`,
`emerald-300`, `sky-300`, `bg-black/60`, ...). Use the token utilities below.
In CSS or style objects use `hsl(var(--token))` or `hsl(var(--token) / 0.1)`,
never `var(--token)` on its own (tokens hold HSL channel triplets).

Prefer the shared kit in `components/ui/` (Button, Card, Input, Textarea, Select,
Dialog, Badge, Switch, Table, Alert, Skeleton, ...) over hand-rolled markup.

## Colour tokens

### Surfaces
| Use | Class |
| --- | --- |
| Page background | `bg-background` |
| Cards, panels, dialogs, sidebar | `bg-card` (+ `text-card-foreground`) |
| Menus / popovers | `bg-popover` |
| Subtle fills (section blocks, table headers, segmented controls) | `bg-muted` / `bg-muted/60` / `bg-muted/40` |
| Hover rows, ghost buttons | `hover:bg-accent` |
| Sticky bars, sheets | `bg-surface-raised` |
| Form controls | `bg-background border border-input` |

### Text
| Use | Class |
| --- | --- |
| Primary text, headings | `text-foreground` |
| Secondary text, labels, table meta | `text-muted-foreground` |
| Hints, placeholders, disabled | `text-subtle-foreground` |

### Lines and focus
- Borders and dividers: `border-border`, `divide-border`
- Form control borders and hover borders: `border-input`, `hover:border-input`
- Focus: `focus:outline-none focus:border-ring focus:ring-2 focus:ring-ring/20`

### Brand and status
| Meaning | Solid | Soft (chips, banners, selected rows) |
| --- | --- | --- |
| Brand / primary action | `bg-primary text-primary-foreground hover:bg-primary-hover` | `bg-primary-soft text-primary-soft-foreground` (or `text-primary`) |
| Highlight / warning / admin | `bg-highlight text-highlight-foreground` | `bg-highlight-soft text-highlight-soft-foreground border-highlight/30` |
| Success / passed | `text-success` | `bg-success-soft text-success-soft-foreground` |
| Error / delete / inactive | `bg-destructive text-destructive-foreground hover:bg-destructive/90` | `bg-destructive-soft text-destructive-soft-foreground border-destructive/30` |
| Info / secondary series | `text-chart-3` | `bg-chart-3/10 text-chart-3 border-chart-3/30` |
| Neutral | | `bg-muted text-muted-foreground` |

Opacity modifiers work on every token: `bg-primary/10`, `border-primary/25`, `bg-foreground/5`.
Charts use `hsl(var(--chart-1))` ... `hsl(var(--chart-5))`.

## Shape and elevation
- Inputs and buttons: `rounded-xl`
- Cards and panels: `rounded-2xl` with `border border-border bg-card shadow-card`
- Dialogs and sheets: `rounded-3xl` with `shadow-raised` (the `DialogContent` default already does this, so do not override its background, border or radius)
- Pills and badges: `rounded-full`

## Typography
A single font stack is set globally on `body`; do not add font classes or load web fonts.
- Page title: `text-2xl sm:text-3xl font-bold tracking-tight`
- Section / dialog title: `text-lg font-bold`
- Body: `text-sm`; meta: `text-xs text-muted-foreground`
- Field labels: `text-[10px] uppercase tracking-widest text-muted-foreground font-medium`

## Motion
Use the global helpers from `globals.css`: `animate-fade-up`, `animate-fade-in`,
`animate-scale-in`, `animate-fade-slide`, with `delay-1` ... `delay-5` for staggering.
Do not add inline `<style>` blocks for keyframes.

## Recipes

### Primary button
```tsx
className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
```

### Secondary button
```tsx
className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-muted-foreground border border-border hover:text-foreground hover:border-input transition-colors"
```

### Destructive outline button
```tsx
className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-destructive/70 border border-destructive/30 hover:text-destructive hover:border-destructive/50 hover:bg-destructive/10 transition-colors"
```

### Text input / select / textarea
```tsx
className="w-full px-4 py-2.5 rounded-xl text-sm text-foreground bg-background border border-input placeholder:text-subtle-foreground focus:outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 transition-colors"
// native <select>: add [&>option]:bg-card [&>option]:text-foreground
```

### Card
```tsx
className="bg-card border border-border rounded-2xl p-5 shadow-card"
```

### Status badge
```tsx
className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-widest border bg-primary-soft text-primary border-primary/25"
```

### Custom modal (only when `Dialog` cannot be used)
```tsx
// overlay
className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm"
// panel
className="bg-card border border-border rounded-3xl shadow-raised w-full max-w-sm animate-scale-in"
```

## Navigation
Import `Link`, `useRouter`, `usePathname` and `redirect` from `@/i18n/routing`
(never from `next/link` or `next/navigation`) so links keep the active locale.
`useParams` and `useSearchParams` still come from `next/navigation`.

## Direction
All supported languages (am, om, ti, en) are left-to-right. Do not add `dir`
attributes or RTL-specific styles.
