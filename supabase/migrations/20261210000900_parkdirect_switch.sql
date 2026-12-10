-- Park Direct 「新着の既契約の切替がありました」 emails (owner, 2026-12-10): a 鈴江 monthly customer
-- switched to a Park Direct contract. Stored as notices of kind 'switch'; the office PC opens the
-- contract page linked in the email and /api/parkdirect/switch adds the Park Direct car and marks the
-- 鈴江 car with the same plate 'moved'. Safe to run twice.

alter table public.parkdirect_notices drop constraint if exists parkdirect_notices_kind_check;
alter table public.parkdirect_notices add constraint parkdirect_notices_kind_check
  check (kind in ('contract', 'cancel_request', 'cancelled', 'contract_cancelled', 'switch'));
