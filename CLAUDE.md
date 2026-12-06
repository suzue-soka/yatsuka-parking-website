# Project rules

- Flat-fee partners (owner, 2026-12-02): no invoice for the flat fee (the partner transfers it every
  month; admin confirms each transfer). Any new version of `create_monthly_drafts` or `my_validations`
  must keep the flat-fee checks (`private.flat_fee_yen` / `private.flat_fee_for`); PR 34's loaner SQL
  replaced both functions and dropped them until `20261202000600_flat_fee_receipts.sql` restored them.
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

# Lessons (owner's rule, 2026-11-21)

Every time Claude tells the owner "I should not have…" (or admits a mistake in other words),
record the lesson in the same turn: here, and in the Project doc `claude/lessons.md`
(the full table with what went wrong is there). Tell the owner it was recorded.

- Before adding an income source, a list or a feature for a service, check on record whether that
  service continues. For the Revenue page Claude put "Suzue's direct monthly contracts" as a source
  and asked the owner where their rent is recorded; the notes already say those contracts end in
  January 2027 and the customers move to Park Direct (termination letters, 切替顧客 from 2027-02-01).
  Owner: "as you already know, so no need to build this" (2026-12-06).
- Read the note that holds the latest decision, not an older note's summary of it. Proposing the
  Revenue page's Park Direct source, Claude told the owner "there is no permission for an automatic
  Park Direct login"; the note `parkdirect-email-sync.md` records that the owner chose the automatic
  login on 2026-12-02 and that the office PC job has logged in since 2026-12-03. Before stating a
  restriction to the owner, open the memory note on that system and read to its last line (2026-12-06).
- SQL for the owner to run is written from the function as it is in the database
  (`pg_get_functiondef`), not from a migration file, and tried first in a transaction that is rolled
  back. For a test approval without the Amano email Claude copied the partner ID rule from the first
  migration (`P-0009`); production uses `P009` (check `^P[0-9]{3,}$`), and the owner's run failed
  with `partners_partner_code_check` (2026-12-06).
- A question to the owner comes with Claude's recommendation the first time, and Claude does not ask
  about an idea it would itself advise against. After the owner asked how a shop adds machines, Claude
  asked "should step 3 of the simulator also draw the extra machines?" with no recommendation, later
  listed it as a point waiting on the owner, and when asked for a recommendation said "do not draw
  them". Owner: "So you ask me to also draw them in step 3 and then you recommendation is: do not...
  What is this?" If Claude's own answer is "no change", say that and do not open a question; never
  list Claude's own unrequested ideas as items waiting on the owner (2026-12-06).
  This repeated two rules already on record: the owner's standing preference "when giving options,
  include the best one and state which you recommend and why", and the lesson of 2026-12-05 below
  ("one extra idea at most ... only if it blocks the work"). Owner: "I think this is already in the
  rules. why are you making same mistakes?" Before sending the owner any question, check it against
  those two rules: is it needed for what he asked, and does it carry the recommendation.
- An input the owner defines is asked from the owner, not taken from data. The owner defined the
  simulator input "store's customer visiting time" and gave it for two customer types (Sainomori);
  Claude ran the other six rows with times of its own (the time on the sign, the median stay in the
  data, a 15:00 hotel arrival), marked them as its own and asked for corrections afterwards. Owner:
  "remember don't assume just ask me if you don't know". Run only the rows whose inputs the owner gave
  and ask for the rest before calculating (2026-12-05).
- When a size or layout change makes a text wrap differently, say so with the screenshot. PR 102 enlarged
  the home partner headline from 24px to 30px on desktop; the sentence then broke after 呼び込みませ and
  left んか alone on a second line. Claude reported "larger headline" and not the new line break; the
  owner found the phrase hard to read and asked whether the wording had been changed without a report.
  After enlarging any text, check for a changed line break at 1280px and 375px and report it (2026-12-05).
- A deliverable the owner defines holds only what he defined. Asked for "a before/after table of every
  text you would shorten", Claude delivered that table plus a section of texts to remove (footer lines,
  facility tiles, FAQ items), and added to the same message logo colour variants, a "contact model as I
  will build it" and a proposal for an Amano shop link in the portal. Owner: "You are doing things i
  have not ask for". Deliver what was asked; one extra idea at most, in one line, after the result, and
  only if it blocks the work (2026-12-05).
- A format rule the owner gives for one word covers the whole format it belongs to. Told that 記 must
  be centered in Japanese documents, Claude centered 記 on the FAX cover sheet to the lawyer and left
  敬具 and 以上 at the left margin on the next page, reporting the file as fixed. Owner: "since we are
  working in a Japanese environment and you know the rules, applying it for all Japanese documents
  are obvious. But you are not applying it." Apply the full standard format (see Project rules) to
  every Japanese document and check the whole document, not only the word named (2026-12-05).
- The owner's decisions are never listed as open or unanswered because Amano has not acknowledged
  them. Check whose decision it is before making assumptions; if you don't know, ask (owner's wording,
  2026-12-05). Reviewing Amano's answer sheet of 2026-12-04, Claude listed "20 minutes free at all
  entrances" and "15分100円 from 2/2" under "still blank: no acknowledgement". Owner: "This is not
  Amano's decision. It is our and it is decided." Sign layout and locations: Amano's advice is a
  guideline, Suzue decides.
- "Aligned" means what the owner sees, not what the boxes do. Asked to align the Park Direct logo, number
  and hours to the bottom, Claude put the logo image's bottom (the pin tip) on the text baseline and
  reported "everything aligned to the bottom"; the "Park Direct" lettering sat 6px above the number. Owner:
  "looks better aligned but they are not." Measure the visible letters (glyph bottoms) before calling
  text and a logo aligned (PR 92, fixed in PR 93, 2026-12-04).
- Before proposing to move something on the site, read why it is where it is (code comments, owner's
  notes) and keep its audience. The home store box (提携店舗のご利用で、店舗が駐車料金を負担します…) was marked
  "For drivers" and placed under Rates by the owner; Claude recommended moving it under the shops'
  提携店舗のご案内 heading to fix the menu link, and PR 87 went live. Owner: the box is information for the
  hourly customers, not for the partners, which is why it was under Rates. Undone the same day (2026-12-04).
- Do not restate the owner's words with a reading of your own, and never present the coordinator's
  words as the owner's. The owner wrote 「ホテルはチェックアウト時に生産すればよい。個別に相談。」; Claude read 生産
  as 精算 without asking and told the owner "as you said, they settle at checkout", and called "no hotel
  exception in the texts" (the coordinator's instruction) part of the owner's answer. Owner: "Are you
  guessing something here?" When a word may be a typo or can be read two ways, quote it and ask (2026-12-03).
- Report a recommendation as applied only after matching every sentence of the source to the
  result. Claude reported 関先生's letter item 4 as "applied" on the entrance signs; item 4 asks that
  the 定型約款 itself be posted where users at the entrance can see it, plus the statement, and the
  same display where drivers pass when they leave on foot after parking. The signs carry only the
  statement and the website address. The same report also trusted a thread's "old text removed,
  not just covered": the 利用規約 sign PDF still holds the old Art. 10-5, Art. 19 and 案 label as
  hidden text (2026-12-03).
- Say what a reviewer reviewed only from the review itself. Claude told the owner "since 関先生
  reviewed it" about the partner 約款; the lawyer's 連絡書 of 2026-12-02 answers the listed questions
  on the 利用規約 and camera rules and mentions the 約款 only in item 5 (Art. 41 court). Whether he read
  the rest is not verified (2026-12-03).
- Before telling the owner why a limit exists or who asked for it, read the code, the PR and the
  owner's own message, and give only those facts. Claude told the owner the /partners form "stops at
  8,400円 because of the hotel idea" and "you never asked for it" before checking. Checked after:
  `lib/value-items.js` VALUE_MAX = 8400 (PR 62); the owner's message asked only for the fee caps
  (4 h costs the same as 3 h); 8,400円 came from the coordinator's relay and Claude's proposal
  "up to 8,400円 or more", which the code made a maximum (2026-12-03).
- Each fact appears once on a page. Before adding any text to the site, read the whole page (all
  three languages) and check that it does not already say it; remove the older copy or do not add
  the new one. The owner had asked several times; Claude still added a simulator note repeating the
  ご請求のしくみ bullet ("billed only what each QR ticket actually took off the fee"). PR 73 removed
  it and the other repeats on /partners (2026-12-02).
- Before quoting site text to the owner, check that the page shows it. Claude asked the owner to
  remove 「承認後、この内容がアマノ株式会社へ送信されます」 from the application form; that string
  (`machinesHint`) is not used anywhere. The note the form shows is `orderNote` in
  `lib/content/apply-values.js`, which says the same thing (2026-12-02).
- A question is not a choice. When the owner asks about options (pros and cons, what is the
  difference), answer it and wait; do not build or open a PR for one of them. Claude posted a
  decision card A/B for the Park Direct email sync, the owner asked for the pros and cons, and
  Claude opened PR 26 with option A as if chosen; the PR went back to draft (2026-12-02).
- Read the project memory notes on a subject before building on it. Claude built an automatic
  Park Direct login for PR 26 without reading the Park Direct note, which records "no automated
  Park Direct login without their permission" (2026-12-01); found only after the owner chose
  option A (2026-12-02).
- Never save a screenshot of a page that holds a secret without clearing the field first, and do
  not tell the owner a field is masked unless it was checked. Claude's Park Direct login test saved
  login-test.png and said the password showed as dots; it showed in plain text, and the owner
  refused to send it (2026-12-03).
- Report a result only after seeing it. Claude told the owner the Park Direct sync was installed
  while the screenshot ended at `node sync.mjs` with no output yet; the next screenshot showed an
  error (config.json written with a BOM). Owner: "Slowdown and guide me step by step" (2026-12-03).
- A fix found on the office PC applies to every script for that PC. The Get-Credential password
  dialog did not appear there on 2026-12-02 (Parking Web setup, fixed with a console prompt); Claude's
  Park Direct `setup.ps1` still used Get-Credential and hung at the same step on 2026-12-03. Before
  giving the owner a PC script, check the other PC scripts' notes for fixes (2026-12-03).
- Before calling a window or a job "stuck", check what it has done (database rows, log, code
  requests). Claude told the owner the first `probar.bat` window "parece colgada" and to close it;
  it was working in silence (it prints only after each report), had already read report 02776669,
  and closing it stopped the second report and left `running.lock`, so the next run exited without
  a word. A script the owner watches must print what it is doing and why it stops (2026-12-02).
- A script that stores a secret must check the value before saving it. Claude's `guardar-clave.bat`
  saved whatever was on the clipboard (a file path, 56 characters) as the AMS key and only then
  tested it; the site refused it (401). Claude also told the owner to copy the key without asking
  whether the owner still had the value (2026-12-02).
- Before building how something is billed, ask how it is paid today. For flat-fee partners Claude
  built monthly invoices from the coordinator's requirement list and asked the owner only which month
  an invoice covers; the owner then said the flat fee needs no invoice: the partner transfers it every
  month and Suzue confirms the receipt. Removed the next hour (2026-12-02).
- When a text changes, change every copy of it. The 利用規約 lives in the Claude Doc, in the
  sign PDF (`駐車場利用規約看板`) and may appear on the site; search all of them before reporting
  done. Claude applied the lawyer's corrections to Art. 10 and Art. 19 in the Docs but not on the
  利用規約 sign, which carries the full text; the coordinator caught it the same hour (2026-12-02).
- Before asking the owner a question again, read the thread and project memory for the answer.
  Claude asked twice whether the 33,000円 validation-change fee includes tax and who bills it; the
  owner had already answered what the fee is (technician visit only) and the coordinator had
  passed it on. Owner: "Ya he respondido esta pregunta varias veces" (2026-12-02).
- Before adding an item to a list on the site, read how the page draws that list, and look at the
  changed page at phone and desktop width before merging. Claude added the 2027-02-02 rate note as
  the second rate note; the layout hides the second note by its position, so the note went live
  hidden and had to be fixed in a second pull request (2026-12-01).
- When the owner's wording for the site contradicts something the site already does, say so before
  building it. The owner asked for the note "monthly contracts (Park Direct) are typed by hand until
  Park Direct's data can be imported"; Claude added it (PR 28, merged) although the Park Direct
  customer list import and the "put these N into the full-sign panel" button already existed, and
  mentioned the button only as an aside. The owner then chose to have the count follow the list
  automatically (2026-12-02).
- State a requirement of a tool only after checking its options. Claude told the owner the
  Windows PC had to stay "encendido y con sesión abierta" for a scheduled download; Task Scheduler
  can run a task "whether the user is logged on or not", so only "on" was a real requirement
  (2026-12-02).
- Ask what a number means before building on it. Claude shipped a button that put all 92 満車
  (occupied) spaces of Park Direct's space status file into the full-sign panel as active monthly
  contracts, and asked the owner only after the merge whether that reading was right. It was not:
  Park Direct has 32 contracts; 鈴江's own monthly customers are in the Excel list used for the
  termination letters. The button was removed the same day, unused (2026-12-01).
- Name the source the owner named. When the owner states a fact, record and repeat it as what it
  is (what a contract says, what Amano said, what the owner decided); do not call it "your
  decision" unless the owner said they decided it. Claude wrote "your decision that Suzue manages
  the authorized monthly plate list"; the owner: "this is not my decision, it is what the contract
  said" (2026-12-01).
- Open a page before naming it to the owner. Claude called `/portal/terms` "the 約款 page" from a
  file name in a search result; it is the portal's contract summary (ご契約内容), and the 約款 itself
  (`/partners/terms`) is a placeholder awaiting legal review (2026-11-30).
- Name exactly what is missing. When a source holds totals but not the detail, say so: "the
  totals are in the journals of exit pay machines #04 and #05; there is no record of each
  stay". Never "not in any file". Claude wrote "paying customers are not in any file" while its
  own simulation used their cash totals from those slips; the owner corrected it (2026-11-29).
- Simulations: a shop's validation value is the time it offers multiplied by the unit price of
  the simulated rate, with no cap applied (at 200円 per 30 minutes: 1 hour 400円, 3 hours 1,200円).
  Check that the rule gives today's values at today's rate (300円, 900円, 1,200円) before using
  it. Claude capped ドコモショップ谷塚's 3 hours at 900円 and the owner corrected it (2026-11-28).
- Do not fill a gap with what seems likely. When Claude does not know something, it finds the
  information (data, documents, mail, past chats) or asks the owner. A sentence in an answer is
  either checked, with its source named, or it is a question to the owner. Owner: "You still
  making assumptions please stop. Find information or Ask if you don't know." (2026-11-28).
- Say what the source shows, not what a machine or system "does", unless that was checked.
  Claude wrote "the pay machines record all paper tickets as one line" after seeing one line
  (サービス券A) on the FY2025 GT合計 slips; how the machines store them was never checked
  (2026-11-28).
- Simulation results: one row per shop, never one total for the "サービス券 shops"; that service
  ends in January 2027 (owner, 2026-11-28).
- E-money brands accepted from 2027-02-02 (Amano's e-payment application, photo from the owner
  2026-11-28): 交通系 (transit operator PASMO（東武）), nanaco, 楽天Edy, WAON, iD, QUICPay, PiTaPa.
  Update 2026-12-01: AMS (Sakai-san) corrected the application to exclude PiTaPa; the owner had it
  removed from the site the same day. iD is still to be confirmed by Amano.
  Take a list from the row that states it, every item, nothing added or dropped. A first attempt
  at the owner's message removed nanaco and left out PiTaPa although the 電子マネーブランド row
  lists both; found in `git reflog` and corrected the same hour (2026-11-28).
- Partner billing: the formula built into this site (count × validation value, volume tiers
  10/20/30%) is NOT the owner's intended one. Read the Project doc `claude/billing-formula.md`
  before touching partner prices, the application estimate, invoices or the 約款 (2026-11-28).
- When records disagree, read the handover notes and the past chats in full before asking the
  owner which one stands; search snippets are not enough. Claude asked which billing rule was
  current when `claude/parking-data-analysis.md` and the data chat already showed the owner had
  tried the fixed-value formula and given it up (2026-11-28).
- A phone number, ID or amount must never break across lines: set `white-space: nowrap` whenever
  one is added or enlarged, and look at it at phone width (375px) before reporting it done.
  The Park Direct number 050-3173-9036 broke after "050-3173-" when Claude enlarged it (2026-11-27).
- Before telling the owner that "another session" or someone else made a change, check who made
  it: the commit's `Claude-Session` trailer and `git reflog` (an entry starting "commit:" was made
  in this workspace). Twice on 2026-11-27 Claude said another session was editing the site; both
  commits were this session's own, from a first attempt at the owner's message that was cut off
  and started again. When work turns out to be half done already, check the reflog before
  explaining why (2026-11-27).
- "Check before warning" also covers saying what another document "still says": open it and read
  the passage before calling it out of date or asking whether to update it (2026-11-27, from the
  sign chat).
- Read the Project doc `claude/project-index.md` as well as `claude/lessons.md` before the first
  answer of a session, and check it again before advising the owner to download, check or ask
  something. Claude urged a ParkingWeb download three times when the index already recorded that
  ParkingWeb has had no data since April 2026 (2026-11-26).
- Do not build in limits, restrictions or business rules the owner did not ask for. When Claude
  thinks a change is needed that the owner may not have realised (a limit, a safeguard, an extra
  feature, a side fix), Claude only proposes it: say what it is, why, and wait for a yes. Do not
  apply it and report afterwards. When an existing behaviour surprises the owner, say plainly
  whether the owner asked for it or Claude added it (2026-11-26, extended the same day).
- Before comparing figures from a web page, confirm the page is ours (name, address, ID). Our
  Park Direct page is PK000187048 (2026-11-23).
- Do exactly what the owner asked. If an instruction seems to contradict an earlier rule, ask
  before departing from it; never "correct" it silently (2026-11-21).
- Write phone numbers and other identifiers in full, every time: 0120-951-365, never "951-365"
  or "0120". Same for site number 04672, document numbers, IDs and amounts (2026-11-21).
- Before asking the owner for a fact, search what is already on record: project docs, the
  Amano/AMS email threads, attached files, past chats (2026-11-21). The same search comes before
  writing "not known" in a figure or ending an answer with a question. Claude called Park Direct's
  fee unknown twice and asked for it; the memory notes and a chat of 2026-11-25 had it (8% of the
  rent before tax plus tax, 1,320円, paid by the tenant) (2026-11-26).
- Before saying "no reply yet", read the whole email thread, not only the sent message (2026-11-21).
- Check before warning: do not state a side effect or risk as fact without looking at the code,
  page or document. If it was not checked, say so (2026-11-20).
- Do not give menu paths or procedures of outside services from memory; open the page or say
  "I am not sure" (2026-11-20).
- Say everything that matters before the owner acts on an outside service (2026-11-20).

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
