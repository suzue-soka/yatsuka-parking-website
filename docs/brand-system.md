# Brand system: logo and dashboards (partner portal and admin)

The partner portal (`/portal`, owner 2026-12-10, PR 187) and the admin (`/admin`, owner 2026-12-11) use
one frame and one set of components. The styles are in `app/globals.css`, in the block
"Dashboard frame and components" (class prefix `pd-`). Build new dashboard screens from these
classes; do not add a second style for the same thing.

![Admin home, 1280 px](brand-system/admin-home-1280.jpg)
![Partner portal home, 1280 px](brand-system/portal-home-1280.jpg)
![Admin menu on a phone, 375 px](brand-system/admin-menu-375.jpg)

## Logo (official mark from 2026-12-20, owner)

A car under an umbrella with a P: the car park is under a roof. Navy on white or white on navy only.
Source of every logo file: `scripts/make-logo.py` (the `MARK` paths). The same car is drawn on the
facade sign v21 and the other sign drafts.

![Logo mark: navy, white, outline, lockups](brand-system/logo-mark.png)

| File (`public/images/`) | Use |
| --- | --- |
| `logo-mark.svg`, `logo-mark-white.svg`, `logo-mark-outline.svg` | Mark alone (navy / white / ink-saving outline); `logo-mark.svg` is also the browser icon |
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

## Colours (`:root` in `app/globals.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--navy` | #003870 | Text, headings, main lines in charts, selected items |
| `--navy-2` | #0e4a8a | Hover on navy |
| `--orange` | #f27420 | Accent: current menu item edge, main buttons, unread dot, attention |
| `--orange-text` | #b8470b | Orange text on white (contrast) |
| `--grey` | #5b6472 | Labels, secondary text, icons |
| `--grey-2` | #3a4556 | Menu text; monthly service colour |
| `--line` / `--line-2` | #e3e7ed / #c3cad5 | Card borders, table rules / stronger borders |
| `--bg` | #f4f6f9 | Page background, hover background |
| `--white` | #ffffff | Cards |

Status colours: paid green (#e3f4ea / #137a3f), unpaid amber (#fdf0d5 / #8a5a00),
overdue red (#fde7e5 / #b42318), cancelled grey.

Service colours in the admin: hourly navy, monthly `--grey-2`, partner stores orange
(classes `svc-hourly`, `svc-monthly`, `svc-partners`). On the admin home each service frame shows
its colour as a 4 px top border.

## Type

- Text: Noto Sans JP / Noto Sans SC (`--font-sans`, from `lib/fonts.js`).
- Numbers: Inter (`--font-num`), tabular figures (`.num` inside `.pd-page` / `.pd-card`).
- Page title 22 px (`.pd-page-title`), card heading 16 px, KPI value 30 px (22 px on phones),
  labels 13-14 px.
- A phone number, ID or amount never breaks across lines (`white-space: nowrap`).

## Shape and spacing

- Cards: white, 1 px `--line` border, radius 14 px, padding 16-18 px (14 px on phones).
- Buttons and inputs in the frame: radius 10 px, at least 44 px high (touch target).
- Gaps between cards: 14 px. No shadows on cards; only pop-up menus have a shadow.
- Headings are flat (no coloured title bars). Icons: `lucide-react`, 16-18 px.

## Frame

| Part | Classes | Notes |
| --- | --- | --- |
| Page wrapper | `wrap pd-wrap` (+ `pd-admin` in the admin) | Max width 1320 px |
| Grid | `pd-shell` | Sidebar 224 px + content |
| Sidebar | `pd-side`, `pd-nav`, `pd-nav-item`, `is-current` | Current item: light navy background and orange left edge |
| Sub-items | `pd-nav-group`, `pd-nav-sub` | Admin partner store pages under 提携店舗 |
| Phone menu | `pd-burger` (portal: `is-named`, with the word ポータル), `pd-side-close`, `pd-scrim`, `is-menu` | Below 860 px the sidebar slides in from the left |
| Top bar | `pd-top`, `pd-top-title`, `pd-top-name` | Portal: welcome / store name; admin: 管理画面 |
| Bell | `pd-icon-btn`, `pd-dot`, `pd-pop`, `pd-bell` | Portal only; the admin home to-do counts are the admin's notices |
| Profile menu | `pd-me`, `pd-avatar`, `pd-pop`, `pd-menu` | Email and log out (portal also store link) |
| Page | `section app-page pd-page` + `pd-page-title` | Every `.card` / `.panel` in it becomes a flat card |

Components: `components/portal/PortalFrame.js`, `components/admin/AdminFrame.js`,
`components/portal/PageTitle.js`; layouts `app/(app)/portal/layout.js`, `app/(app)/admin/layout.js`.

## Components

| Component | Classes |
| --- | --- |
| Card, card heading row | `pd-card`, `pd-card-head` |
| KPI cards | `pd-kpis`, `pd-kpi`, `pd-kpi-label`, `pd-kpi-value`, `pd-kpi-sub`, `pd-change` (one neutral colour: a higher cost is not good or bad news) |
| Unpaid notice (portal home) | `pd-unpaid`, `is-late` |
| Layout rows | `pd-row` (2:1), `pd-split-cards` (1:1), `pd-stack`, `pd-full`, `pd-section-head` |
| Segmented switch, filter pills | `pd-seg`, `pd-filters` (`is-on`) |
| Line chart | `pd-chart-wrap`, `pd-line`, `pd-line-cost`, `pd-area`, `pd-grid`, `pd-axis`, `pd-tip`, `pd-legend` |
| Bar patterns | `pd-patterns`, `pd-pattern`, `pd-bars` (`is-top`), `pd-insight` |
| Table | `pd-table` (phone layout: invoices `pd-inv`, payments `pd-pay`) |
| Status pill | `pd-pill` + `is-paid` / `is-unpaid` / `is-overdue` / `is-cancelled` |
| Small link button | `pd-dl`, `pd-more` |
| Quick actions, fault line, news | `pd-actions`, `pd-action`, `pd-fault`, `pd-news` |
| Key-value list, split bar | `pd-kv`, `pd-split`, `pd-sw` (`c0`-`c3`) |
| Empty state | `pd-empty` |
| Tabs (pill style) | `pd-tabs` |
| Yes / no switch | `switch-row`, `switch` (`components/Switch.js`) |

## Rules that apply to every dashboard screen

These come from the owner's rules in `CLAUDE.md`; they are repeated here only as a checklist.

- Each fact appears once on a page.
- Check every changed page at 375 px and 1280 px, in ja, en and zh.
- Animations: only bars or numbers that grow once when the page opens; respect reduced motion.
