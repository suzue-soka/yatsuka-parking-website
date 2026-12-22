# Database tests

SQL checks that need a Postgres with every migration in `supabase/migrations` applied, plus stubs for
the Supabase `auth` and `storage` schemas (roles anon/authenticated/service_role, `auth.uid()`,
`auth.role()`, `auth.users`, `storage.buckets`, `storage.objects`, `storage.foldername()`).
Each file runs in a transaction and rolls back.

    psql -d <scratch db> -f tests/db/rule-b-invoices.sql
    psql -d <scratch db> -f tests/db/loaner-machines.sql
    psql -d <scratch db> -f tests/db/flat-fee-partners.sql
    psql -d <scratch db> -f tests/db/monthly-four-lists.sql
    psql -d <scratch db> -f tests/db/fleet-swap.sql

Expected: each file ends with a `NOTICE:  … all checks passed` line.
