# How to use these rules (owner, 2026-12-06)

The aim is to follow the rules that exist, not to add new ones.

1. Before starting any task, read this file and the project memory notes on the subject (each note
   to its last line: the latest decision is at the end).
2. Before showing the owner a result, a statement or a question, check it against the rules below.
3. If a mistake still happens, tell the owner which rule was broken. Add a rule only when no rule
   covers it, as one or two lines in its group. No incident stories in this file.

# Working rules

## Do what the owner asked

- Do exactly what the owner asked and deliver only what he defined: no extra variants, sections,
  limits, safeguards, features or side fixes. An idea of Claude's own is one line after the result,
  only if it blocks the work; Claude proposes and waits for a yes.
- If an instruction contradicts an earlier rule or something the site already does, say so and ask
  before building. Never "correct" it silently.
- A question is not a go and not a choice. When the owner asks about options, answer and wait; do
  not build or open a PR for an option he has not picked.
- A question to the owner must be needed for what he asked and must carry Claude's recommendation
  and the reason. Do not ask about an idea Claude would advise against, and do not list Claude's own
  ideas as points waiting on the owner.
- The owner's decisions are decided. Never list them as open because Amano or anyone else has not
  acknowledged them. Check whose decision something is; if unknown, ask.
- When an existing behaviour surprises the owner, say plainly whether he asked for it or Claude added it.

## Know before stating

- Do not fill a gap with what seems likely. Every sentence is either checked, with its source named,
  or a question to the owner. If it was not checked, say "not verified".
- Before asking the owner, writing "not known" or saying "no reply yet", search the record: memory
  notes, the thread, project files, the whole email thread. Do not ask what he already answered.
- What the owner defines is asked from the owner before building or calculating, not taken from
  data or guessed: an input, what a number means, how something is paid today.
- Before saying what the site, a page, a document, a tool or an outside service shows, does or
  requires, or why a limit exists and who asked for it, open it and read it (code, PR, the owner's
  own message). No menu paths or procedures of outside services from memory.
- Say what the source shows, not what a machine or system "does". Name exactly what is missing
  ("totals are there, the detail per stay is not"), never "not in any file".
- The owner's words are quoted, not restated with Claude's reading. If a word may be a typo or can
  be read two ways, quote it and ask. Never present the coordinator's words as the owner's. Name the
  source the owner named (a contract, Amano, his decision).
- Say what a reviewer reviewed only from the review itself. Report a recommendation as applied only
  after matching every sentence of the source to the result.
- Before saying someone else made a change, check the commit's `Claude-Session` trailer and `git reflog`.
- Before comparing figures from a web page, confirm the page is ours (Park Direct page PK000187048).
- Before adding a source, list or feature for a service, check on record that the service continues.

## Reporting

- Report a result only after seeing it. Before calling a job "stuck", check what it has done.
- Say everything that matters before the owner acts on an outside service.
- Write phone numbers, IDs, document numbers and amounts in full, every time.
- Take a list from the row that states it: every item, nothing added or dropped.
- Simulation results: one row per shop, never one total for a group of shops.

## Website

- Before any UI or CSS work, read `design-system/MASTER.md` (plain CSS only, tokens, rules, audit history).
- Each fact appears once on a page. Before adding text, read the whole page in ja/en/zh, including
  conditional notes; remove the older copy or do not add the new one.
- When a text changes, change every copy of it (Claude Doc, sign PDF, site) before reporting done.
- Before proposing to move something, read why it is where it is and keep its audience.
- Before adding an item to a list, read how the page draws that list. Look at every changed page at
  375px and 1280px before merging.
- A phone number, ID or amount never breaks across lines (`white-space: nowrap`).
- After enlarging text, check for a changed line break and report it with the screenshot.
- "Aligned" means the visible letters (glyph bottoms), measured, not the boxes.
- Before quoting site text or naming a page to the owner, open the page and check it shows that.

## SQL and scripts for the owner

- SQL for the owner to run is written from the function as it is in the database
  (`pg_get_functiondef`) and tried first in a transaction that is rolled back.
- A fix found on the office PC applies to every script for that PC (no Get-Credential dialog there:
  use a console prompt). Check the other PC scripts' notes first.
- A script the owner watches prints what it is doing and why it stops.
- A script that stores a secret checks the value before saving it. Never save a screenshot of a page
  holding a secret, and never say a field is masked unless it was checked.
- State a requirement of a tool only after checking its options.

# Project rules

- Flat-fee partners (owner, 2026-12-02): no invoice for the flat fee (the partner transfers it every
  month; admin confirms each transfer). Any new version of `create_monthly_drafts` or `my_validations`
  must keep the flat-fee checks (`private.flat_fee_yen` / `private.flat_fee_for`); PR 34's loaner SQL
  replaced both functions and dropped them until `20261202000600_flat_fee_receipts.sql` restored them.
- Free time (owner, 2026-12-10, asked twice): never advertise the free minutes after entry (5 min now,
  20 min from 2027-02-02) on the website, in rates, notes, FAQ, news or marketing text. It is stated only
  in the 駐車場利用規約 (terms) and on the signs; the simulator may show its conditional result line, and the
  partner form may explain that a visit inside the free time needs no button. Do not list it as a review gap.
- Price and discount together: price first, discount in brackets — 300円（1時間無料）, never
  1時間無料（300円）. Use `priceLabel()` from `lib/price-label.js` (owner, 2026-11-16).
- Japanese documents (letters, FAX cover sheets, contracts, notices, generated PDFs) follow the
  standard Japanese business-letter format without being asked (owner, 2026-12-05). Check the
  layout of every Japanese document before delivering it:
  - 拝啓 at the left margin, at the start of the body.
  - 敬具 right-aligned, after the body. Pairs: 拝啓/敬具, 謹啓/謹白, 拝復/敬具.
  - 記 horizontally centered on its own line.
  - 以上 right-aligned after the items, always when 記 is used.
  Plain text (email drafts, .txt) cannot be aligned; say so when delivering one.
- Simulations: a shop's validation value is the time it offers multiplied by the unit price of the
  simulated rate, with no cap applied (at 200円 per 30 minutes: 1 hour 400円, 3 hours 1,200円). Check
  that the rule gives today's values at today's rate (300円, 900円, 1,200円) before using it
  (owner, 2026-11-28).
- Invoice layout (owner, 2026-12-08): every invoice puts each element at the same height, set once in
  `INVOICE_LAYOUT` (`lib/pdf/base.js`, same in the 鈴江 real estate repo): parties, ご請求金額, お振込先,
  期間 bar, table. A missing element leaves its space empty; a longer block pushes the rest down.
- Document numbers (owner, 2026-12-08): <branch>-<code>-<YYYYMM>-<6 digits>, e.g. PKY-PS-202612-000001; one
  counter per branch + code, restarting 1 April. PKY: PS partner store, AC accident, DR unpaid fees, KS loaner receipt
  (代替機 貸出・返却確認書, owner 2026-12-22). SZE: GN
  general, CN cancellation, EN energy (utilities, 鈴江 site), NH 納品書. No EQ code (Suzue sells no equipment).
- E-money brands accepted from 2027-02-02 (Amano's e-payment application): 交通系, nanaco, 楽天Edy,
  WAON, iD, QUICPay. PiTaPa was excluded by AMS on 2026-12-01 and removed from the site.
- Partner billing: the old formula (count × validation value, volume tiers 10/20/30%) is NOT the
  owner's intended one. Read the project memory on billing rule B before touching partner prices,
  the application estimate, invoices or the 約款 (2026-11-28).

# Fee simulator (owner, 2026-11-26)

- It calculates any range of dates; no upper limit.
- A stay over 48 hours is not prohibited. It must be reported to the AMS support centre in
  advance, so the simulator shows a notice and still calculates.
- Kept by the owner's decision (2026-11-27): a date whose year is still being typed counts as
  not entered yet, and the breakdown lines are drawn only while the breakdown is open.

# AMS phone numbers (owner, 2026-11-21)

- 0120-951-365 with site number 04672: the only public number (website and signs).
- 0120-935-624: business line, admin dashboard only, never on a public or partner page.
- 0120-956-824: not used anywhere.
