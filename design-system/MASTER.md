# Design system (MASTER)

The one place for the site's look and the CSS rules: logo, colour and size tokens, how the CSS is split and
loaded, the dashboard frame and components, and the decisions from the design audits of December 2026.
Read this before any UI or CSS work, instead of running a design audit again. The owner's working rules
stay in `CLAUDE.md`; this file only repeats the ones that are about the look of a page.

![Admin home, 1280 px](images/admin-home-1280.jpg)
![Partner portal home, 1280 px](images/portal-home-1280.jpg)
![Admin menu on a phone, 375 px](images/admin-menu-375.jpg)

## Hard constraints (owner)

- **Plain CSS only.** No Tailwind, no UI kit (shadcn, MUI, Chakra...), no CSS-in-JS, no CSS modules
  framework. Styles are class names in the CSS files listed below (owner, 2026-12-21, every audit).
- **Do not change the colour palette, the numbers or the font style** (owner, 2026-12-21). A refactor may
  give a value a name; it must not change what is on screen.
- Fonts are Noto Sans JP / Noto Sans SC for text and Inter for numbers. The fonts and the blue palette that
  the UI UX Pro Max generator proposed (Fira Sans / Fira Code, blue primary) were **not adopted**: Fira has no
  Japanese glyphs and navy + orange are the official brand.
- Icons: `lucide-react`, 16-18 px. No emoji as icons.

## Where the CSS is

| File | Loaded by | Holds |
| --- | --- | --- |
| `app/tokens.css` | `@import` on line 1 of `app/globals.css` | Every token below (`:root`) |
| `app/globals.css` | `(ja)`, `(en)`, `(zh)`, `(app)` layouts and `global-not-found` | Shared base, public pages |
| `app/(app)/dashboard.css` | `app/(app)/layout.js`, after globals | Sign-in, partner portal, admin (`pd-*`, `adm-*` and their pages) |

- A style used only by sign-in, `/portal` or `/admin` goes in `dashboard.css`, so public pages do not
  download it. A style used by public pages goes in `globals.css`.
- Dashboard loading screens: `app/(app)/admin/loading.js` and `app/(app)/portal/loading.js` (`.pd-skel`,
  min-height `calc(100vh - 120px)` so the page does not jump when it arrives).

## Tokens (`app/tokens.css`)

Use a token whenever the value equals one exactly. A value that sits between two steps (10 px, 15 px and so
on) stays as a plain number: snapping it to the scale would change the screen, which needs the owner's OK.

### Brand colours

| Token | Value | Use |
| --- | --- | --- |
| `--navy` | #003870 | Text, headings, main chart lines, selected items, focus ring |
| `--navy-2` | #0e4a8a | Hover on navy |
| `--orange` | #f27420 | Accent: current menu edge, main buttons, unread dot, attention |
| `--orange-text` | #b8470b | Orange text on white (contrast) |
| `--navy-on-orange` | #002b57 | Text on orange (4.5:1) |
| `--orange-on-navy` | #ff8a3d | Orange text or focus ring on navy (4.5:1) |
| `--grey` | #5b6472 | Labels, secondary text, icons |
| `--grey-2` | #3a4556 | Menu text; monthly service colour |
| `--line` / `--line-2` | #e3e7ed / #c3cad5 | Card borders, table rules / stronger borders |
| `--field-edge` | #7d8798 | Input border (3:1 on white) |
| `--bg` | #f4f6f9 | Page background |
| `--white` | #ffffff | Cards |

### Role colours (aliases; prefer these in new CSS)

| Token | Value | | Token | Value |
| --- | --- | --- | --- | --- |
| `--color-primary` | `--navy` | | `--color-row-hover` | #f7f9fc |
| `--color-on-primary` | `--white` | | `--color-destructive` / `-bg` | #b42318 / #fde7e5 |
| `--color-secondary` | `--navy-2` | | `--color-warning` / `-bg` | #8a5a00 / #fdf0d5 |
| `--color-accent` | `--orange` | | `--color-success` / `-bg` | #17603a / #e3f4ea |
| `--color-on-accent` | `--navy-on-orange` | | `--color-warning-text` / `-tint` | #8f3708 / #fff1e6 |
| `--color-background` | `--bg` | | `--color-accent-tint` | #fff8f2 |
| `--color-foreground` | `--navy` | | `--color-changed-tint` | #fff3e6 |
| `--color-card` | `--white` | | `--color-success-tint` / `-border` | #e6f3ec / #9fcdb3 |
| `--color-muted` | #eef1f5 | | `--color-danger` | #a3231b |
| `--color-muted-foreground` | `--grey` | | `--color-error-text` | #b3261e |
| `--color-border` / `-strong` | `--line` / `--line-2` | | `--color-declined` | #8a1f1f |
| `--color-input` | `--field-edge` | | `--color-chart-bar` / `-hover` | #cbd8e8 / #6f8fb6 |
| `--color-ring` | `--navy` | | `--color-bar-track` | #e3ebf5 |
| | | | `--color-surface-pale` | #f3f5f8 |
| | | | `--color-nav-current` | #e8eef6 |
| | | | `--color-on-navy-muted` | #dce3ee |

Status: paid = success, unpaid = warning, overdue and errors = destructive, cancelled = `--bg` / `--grey`.
Service colours in the admin: hourly navy, monthly `--grey-2`, partner stores orange (`svc-hourly`,
`svc-monthly`, `svc-partners`; 4 px top border on the admin home frames).

### Sizes, layers, motion

| Group | Tokens |
| --- | --- |
| Space | `--space-xs` 2, `-sm` 4, `-md` 8, `-lg` 12, `-xl` 16, `-2xl` 24, `-3xl` 32 (px) |
| Radius | `--radius-md` 10, `-lg` 14, `-xl` 18 (the three corner sizes, below); `--radius` 14 (public cards, same as `-lg`); `-sm` 6 small marks; `-pill` 999 real circles only |
| Text | `--text-xs` 12, `-sm` 13, `-base` 14, `-md` 16, `-lg` 18, `-xl` 20, `-2xl` 22 (page title), `-3xl` 30 (KPI) |
| Fonts | `--font-sans` (Noto + Japanese system fallbacks), `--font-num` (Inter, then Noto) |
| Layers | `--z-raised` 1, `--z-sticky` 2 (table headers), `--z-popover` 30, `--z-overlay` 50, `--z-scrim` 55, `--z-drawer` 60 |
| Bars | `--toolbar-h` 61px (height of the sticky admin toolbar; sidebar sits below it) |
| Motion | `--duration-fast` 0.15s, `-base` 0.2s, `-slow` 0.4s |
| Shadow | `--shadow-sm` (small), `--shadow-lg` (pop-up menus only) |

## CSS rules

- No `!important`. The only ones kept are in print styles and `prefers-reduced-motion` blocks. Win by a
  clearer selector or by order in the file, not by force.
- No inline `style={{}}` for colours, font sizes, spacing or alignment that a class can give; an inline value
  silently beats the stylesheet. Inline is fine for values computed at runtime (chart bar widths).
- One rule per thing: before adding a selector, search both CSS files for it and change the existing rule.
- Corners, whole site (owner, 2026-12-22): three sizes by the size of the thing.
  - 10 px (`--radius-md`): buttons, fields, tabs, chips, filters, tags and labels. No pill-shaped buttons.
  - 14 px (`--radius-lg` / `--radius`): cards and boxes.
  - 18 px (`--radius-xl`): large panels, bands and windows (dialogs).
  - Something inside a card is never more rounded than the card.
  - Stay round (`50%` / `--radius-pill`): switches' knobs, radio dots, avatars, round number badges (counts, step
    numbers), the (?) help button. Chart pieces, sign and machine drawings keep their own small radii.
- Chosen item, whole site (owner, 2026-12-22): every chosen menu item, tab, period, year, filter, sort option and the
  chosen language look like the current sidebar item: `--color-nav-current` background, navy text, 3 px orange left edge (`inset` shadow). Not on form answers (ticked choice chips, steps, Yes/No switches: owner).
- Hover, whole site (owner, 2026-12-22): a white button or menu item that is not chosen turns
  `--color-accent-tint` (#fff8f2, the background of the orange notices) under the mouse, with no orange frame;
  its border and text stay. Mouse only (`@media (hover: hover) and (pointer: fine)`). Not on filled buttons
  (orange, navy, red delete), chosen items, table rows (`--color-row-hover`) or the answers and controls of the
  application form and simulator. The lists of selectors are at the end of the click-feedback block in
  `globals.css` and at the end of `dashboard.css`; add a new white button there.
- Focus ring: `:focus-visible` 3 px solid navy, offset 2 px (light orange on navy bands). Never remove it.
- Touch targets at least 44 × 44 px (buttons, links in tables, checkboxes with their label, segment buttons).
- Numbers in tables and KPIs: `font-variant-numeric: tabular-nums`, right-aligned in tables.
- Sortable tables (owner, 2026-12-23): click a heading to sort, click again to reverse. Every heading that
  sorts shows a grey ↕ after its text; the one in use shows ▲ or ▼. Under the mouse the heading gets
  `--color-accent-tint` (mouse only). Server tables use `components/SortableTable.js` (cell `data-sort` for
  dates or forms, `data-nosort` on a heading that should not sort); React tables use `lib/table-sort.js`.
  Lists open in their own order; empty values go last; totals and "no data" rows stay at the end. Not sorted:
  invoice lines, data sheets (`table.kv`), before / after tables. No sort buttons on phones except Partners.
- Long tables: sticky header (`th` on `--z-sticky`) on wide screens with a mouse; row hover
  `--color-row-hover`; the table scrolls inside its own box on a phone, never the whole page.
- Motion: only bars or numbers that grow once when the page opens, and a short fade. Every animation and
  transition is switched off under `prefers-reduced-motion: reduce`.
- Phone menu open: the page behind does not scroll (`is-menu`) and Tab stays inside the menu.
- A phone number, ID or amount never breaks across lines (`white-space: nowrap`).
- Help text under a title (owner, 2026-12-21): an explanation of how a card or page works goes behind a (?)
  button after the title, never as a paragraph under it. Use `components/HelpTitle.js` (`help` = text or list
  of paragraphs; `PageTitle` takes `help` too). Click or tap opens the box under the title; a second click, Esc
  or a click outside closes it. Status lines, empty states, warnings and field notes stay visible.
- Errors: `.alert.is-error` (destructive colours). Status labels: `pd-pill` with `is-paid` / `is-unpaid` /
  `is-overdue` / `is-cancelled`.
- Lists of invoices that grow every year get the year selector `components/YearPicker.js` (shown from 2 years).
- Search box on long admin tables: `components/admin/TableSearch.js` (pass `count` so the box is drawn on
  the server and nothing jumps).

## Logo (official mark from 2026-12-20, owner)

A car under an umbrella with a P: the car park is under a roof. Navy on white or white on navy only.
Source of every logo file: `scripts/make-logo.py` (the `MARK` paths). The same car is drawn on the
facade sign v21 and the other sign drafts.

![Logo mark: navy, white, outline, lockups](images/logo-mark.png)

| File (`public/images/`) | Use |
| --- | --- |
| `logo-mark.svg`, `logo-mark-white.svg`, `logo-mark-outline.svg` | Mark alone (navy / white / ink-saving outline) |
| `favicon.svg` | Browser tab icon: white rounded square, navy mark without the bumper line and lamp half-rings (too fine at 16 px) |
| `logo-lockup*.svg` | Mark + name, name as tall as the car (phone header) |
| `logo-lockup-level*.svg` | Mark + name, name as tall as the whole mark (PC header, footer, invoice page) |
| `logo-lockup.png`, `logo-lockup-level.png` | PDF invoices and documents (`lib/pdf/assets.js`) |
| `logo-navy.png`, `logo-white.png`, `apple-icon.png` | Bitmap mark, home-screen icon (180 px) |
| inline copy in `STEP_PICS` (`components/views/HomeView.js`) | Home 月極 step 3 icon |

Construction (mark box 290 × 400 units; on the signs 1 unit = 2.5 mm, so 12 units = 30 mm):

- Windscreen frame: 12 units on the roof and on both sides (uniform, no taper).
- Smile line (bumper groove): 6 units thick, 12 units from the body edge.
- Headlights (2017 style): white disc r 27; navy half-ring centred on the disc, outer r 20.944,
  inner r 10.472 (half), so the white margin around it is even (6 units = 15 mm). Disc edge
  12 units from the smile line.
- Corners: shoulders and wheel bottoms radius 12 units.
- Umbrella: the lower edge is two even arcs (r 135.65) meeting at one centre point, 8 units above
  the roof; no straight segments.
- Colour: `--navy` #003870 or white. No other colours, no outline on the solid mark.

## Dashboards: type, shape, frame

The partner portal (`/portal`, owner 2026-12-10, PR 187) and the admin (`/admin`, owner 2026-12-11) use one
frame and one set of components, in `app/(app)/dashboard.css` (block "Dashboard frame and components",
prefix `pd-`). Build new dashboard screens from these classes; do not add a second style for the same thing.

- Page title 22 px (`.pd-page-title`); card heading h2 18 px and h3 16 px inside the dashboards;
  KPI value 30 px (22 px on phones); labels 13-14 px.
- Cards: white, 1 px `--line` border, radius `--radius-lg` 14 px, padding 16-18 px (14 px on phones).
- Buttons and inputs in the frame: radius `--radius-md` 10 px, at least 44 px high.
- Gaps between cards: 14 px. No shadows on cards; only pop-up menus have a shadow.
- Headings are flat (no coloured title bars).

| Part | Classes | Notes |
| --- | --- | --- |
| Page wrapper | `wrap pd-wrap` (+ `pd-admin` in the admin) | Max width 1320 px |
| Grid | `pd-shell` | Sidebar 224 px + content |
| Sidebar | `pd-side`, `pd-nav`, `pd-nav-item`, `is-current` | Current item: light navy background and orange left edge |
| Sub-items | `pd-nav-group`, `pd-nav-sub` | Admin partner store pages under 提携店舗 |
| Phone menu | `pd-burger` (portal: `is-named`), `pd-side-close`, `pd-scrim`, `is-menu` | Below 860 px the sidebar slides in from the left |
| Top bar | `pd-top`, `pd-top-title`, `pd-top-name` | Portal: welcome / store name; admin: 管理画面 |
| Bell | `pd-icon-btn`, `pd-dot`, `pd-pop`, `pd-bell` | Portal only |
| Profile menu | `pd-me`, `pd-avatar`, `pd-pop`, `pd-menu` | Email and log out (portal also store link) |
| Page | `section app-page pd-page` + `pd-page-title` | Every `.card` / `.panel` in it becomes a flat card |

Components: `components/portal/PortalFrame.js`, `components/admin/AdminFrame.js`,
`components/portal/PageTitle.js`; layouts `app/(app)/portal/layout.js`, `app/(app)/admin/layout.js`.

| Component | Classes |
| --- | --- |
| Card, card heading row | `pd-card`, `pd-card-head` |
| KPI cards | `pd-kpis`, `pd-kpi`, `pd-kpi-label`, `pd-kpi-value`, `pd-kpi-sub`, `pd-change` (one neutral colour: a higher cost is not good or bad news) |
| Unpaid notice (portal home) | `pd-unpaid`, `is-late` |
| Layout rows | `pd-row` (2:1), `pd-split-cards` (1:1), `pd-stack`, `pd-full`, `pd-section-head` |
| Segmented switch, filter pills | `pd-seg`, `pd-filters` (`is-on`) |
| Grouped list filters (admin partners) | `pf-status` (status in a `pd-seg`), `pf-groups`, `pf-grp`, `pf-row` (`is-on`, `is-zero`), `pf-count` (orange when above 0); the chosen status and row look like the current sidebar item |
| Line chart | `pd-chart-wrap`, `pd-line`, `pd-line-cost`, `pd-area`, `pd-grid`, `pd-axis`, `pd-tip`, `pd-legend` |
| Bar patterns | `pd-patterns`, `pd-pattern`, `pd-bars` (`is-top`), `pd-insight` |
| Table | `pd-table` (phone layout: invoices `pd-inv`, payments `pd-pay`); admin `adm-table` |
| Status pill | `pd-pill` + `is-paid` / `is-unpaid` / `is-overdue` / `is-cancelled` |
| Small link button | `pd-dl`, `pd-more` |
| Quick actions, fault line, news | `pd-actions`, `pd-action`, `pd-fault`, `pd-news` |
| Key-value list, split bar | `pd-kv`, `pd-split`, `pd-sw` (`c0`-`c3`) |
| Empty state, loading | `pd-empty`, `pd-skel` |
| Help behind (?) | `help-btn`, `help-box` (`components/HelpTitle.js`) |
| Tabs (pill style) | `pd-tabs` |
| Year selector | `pd-years` (`components/YearPicker.js`) |
| Yes / no switch | `switch-row`, `switch` (`components/Switch.js`) |

Charts (admin audit 2026-12-20): 300 spaces = 100% stacked bar; per-shop charges = sorted horizontal bars;
revenue = stacked chart with a scale and the year; usage per shop = bars inside the table cells (each fact
once); KPI tiles = numbers only. No bullet bar for monthly vs 128 (owner: Park Direct stops at 128).

## Audit history (so it is not run again from scratch)

| Date | Audit | Result |
| --- | --- | --- |
| 2026-12-20 | Admin home, UI UX Pro Max | PR 287 |
| 2026-12-21 | All 11 admin menu pages | PR 290 |
| 2026-12-21 | Admin design system (tokens, headings, status colours, sticky headers) | PR 291 |
| 2026-12-21 | Partner portal design system + year selector | PR 292 |
| 2026-12-21 | Interactive: layering, phone menu, focus, 44 px, hover, loading, reduced motion | PR 293 |
| 2026-12-21 | CSS structure (`--stack nextjs`): skeleton jump, TableSearch jump | PR 294 |
| 2026-12-21 | CSS structure: `tokens.css`, `dashboard.css` split, `!important` removed | PR 295 |
| 2026-12-21 | Long texts under titles moved behind (?); Park Direct emails card overlap | PR 297 |
| 2026-12-22 | Partners filters: 12 chips split into status, to-do and usage-check groups | PR 303 |
| 2026-12-22 | Hover on white buttons and menu items: light orange instead of grey | this PR |

Known and left as is: about 190 inline layout styles in admin pages; off-scale values that are not on the
token steps; Noto Sans SC font CSS loads on every page (not raised with the owner yet).

## How to check a CSS change

- Every changed page at 375 px and 1280 px, in ja, en and zh, logged out and with the preview sample data
  for admin and partner.
- A refactor that must not change the look: full-page screenshots before and after, compared pixel by
  pixel, plus computed styles of every element on the dashboard pages. Both must be identical.
- Each fact appears once on a page; after enlarging text, report any changed line break.
