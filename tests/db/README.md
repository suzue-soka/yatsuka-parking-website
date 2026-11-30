# Database tests

SQL checks that need a Postgres with every migration in `supabase/migrations` applied, plus stubs for
the Supabase `auth` and `storage` schemas (roles anon/authenticated/service_role, `auth.uid()`,
`auth.role()`, `auth.users`, `storage.buckets`, `storage.objects`, `storage.foldername()`).
Each file runs in a transaction and rolls back.

    psql -d <scratch db> -f tests/db/rule-b-invoices.sql

Expected last line: `NOTICE:  rule B invoices: all checks passed`.
