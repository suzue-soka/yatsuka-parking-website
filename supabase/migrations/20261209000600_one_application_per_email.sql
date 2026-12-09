-- No duplicate partner applications (owner, 2026-12-09):
-- 1. form_token: one token per opened application form; the same form sent twice is saved once.
-- 2. One open application or partnership per email address (申請中, 承認済み, 在籍, 停止中). A rejected or
--    terminated shop may apply again.
-- The test application 「テスト店舗（Claude確認用・削除可）2」 shares its email with the test application
-- 「株式会社鈴江」, so it is set to 却下 (rejected) first; both are test data deleted before going public.

begin;

update public.partners
   set status = 'rejected', rejected_at = now(), review_note = 'テストデータ（重複防止の設定のため却下）'
 where id = '890e375d-3c8e-4dfe-9588-e092835960eb' and status = 'applied';

-- Stop if any other email address still has two open records
do $$
declare v text;
begin
  select string_agg(e, ', ') into v from (
    select lower(email) e from public.partners
     where status in ('applied', 'approved', 'active', 'suspended') and email is not null
     group by 1 having count(*) > 1) d;
  if v is not null then raise exception 'two open records with the same email: %', v; end if;
end $$;

alter table public.partners add column if not exists form_token uuid;
alter table public.partners add constraint partners_form_token_key unique (form_token);

create unique index if not exists partners_one_open_email on public.partners (lower(email))
  where status in ('applied', 'approved', 'active', 'suspended') and email is not null;

commit;
