-- Cherthala Hub on Supabase
-- Paste this into the Supabase SQL Editor and run it once.
--
-- Manual steps in the Dashboard after this script:
-- 1. Authentication → Providers → Email: enable Email provider.
-- 2. Authentication → Sign In / Providers → Email: turn ON "Email OTP" and turn OFF
--    "Confirm email" if you want the 6-digit code alone to finish signup.
-- 3. Authentication → Emails: keep the magic-link template, or switch the template
--    so {{ .Token }} is the code the app asks the user to type.
-- 4. Project Settings → API: copy the service_role key into .env.local as
--    SUPABASE_SERVICE_ROLE_KEY. Never expose that key in the browser or in git.
--    The publishable key is already NEXT_PUBLIC_SUPABASE_ANON_KEY.
-- 5. Restart the Next.js server after saving .env.local.
--    Until the service_role key is set, the app keeps using data/db.json and
--    signup still falls back to its local code if Supabase email is not ready.
--
-- There was no existing SQL schema in this repo. Tables below match the app's
-- document collections. The Next.js server is the only writer. Anonymous and
-- logged-in Supabase users cannot read password hashes, OTPs, or private records.

create table if not exists public.app_records (
  collection text not null,
  id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

create index if not exists app_records_collection_idx on public.app_records (collection);
create index if not exists app_records_vendor_status_idx on public.app_records ((payload->>'status')) where collection = 'vendors';
create index if not exists app_records_vendor_district_idx on public.app_records ((payload->>'district')) where collection = 'vendors';
create index if not exists app_records_vendor_category_idx on public.app_records ((payload->>'category')) where collection = 'vendors';
create index if not exists app_records_order_customer_idx on public.app_records ((payload->>'customerId')) where collection = 'orders';
create index if not exists app_records_order_vendor_idx on public.app_records ((payload->>'vendorId')) where collection = 'orders';
create index if not exists app_records_order_status_idx on public.app_records ((payload->>'status')) where collection = 'orders';
create index if not exists app_records_job_district_idx on public.app_records ((payload->>'district')) where collection = 'jobPosts';
create index if not exists app_records_job_status_idx on public.app_records ((payload->>'status')) where collection = 'jobPosts';
create index if not exists app_records_blood_district_idx on public.app_records ((payload->>'district')) where collection = 'bloodDonors';
create index if not exists app_records_blood_group_idx on public.app_records ((payload->>'bloodGroup')) where collection = 'bloodDonors';
create index if not exists app_records_matrimony_district_idx on public.app_records ((payload->>'district')) where collection = 'matrimonyProfiles';
create index if not exists app_records_matrimony_status_idx on public.app_records ((payload->>'status')) where collection = 'matrimonyProfiles';
create index if not exists app_records_banner_vendor_idx on public.app_records ((payload->>'vendorId')) where collection = 'banners';
create index if not exists app_records_visit_entity_idx on public.app_records ((payload->>'entityType'), (payload->>'entityId')) where collection = 'visitCounts';

alter table public.app_records enable row level security;
revoke all on public.app_records from anon, authenticated;
grant select, insert, update, delete on public.app_records to service_role;

-- Storage buckets. Public buckets are readable by the site. Private buckets
-- are only readable with a signed URL created by the server.
insert into storage.buckets (id, name, public)
values
  ('uploads', 'uploads', true),
  ('offer-banners', 'offer-banners', true),
  ('shop-media', 'shop-media', true),
  ('listing-photos', 'listing-photos', true),
  ('matrimony-docs', 'matrimony-docs', false),
  ('payment-receipts', 'payment-receipts', false)
on conflict (id) do update set public = excluded.public;

drop policy if exists "public read public media" on storage.objects;
create policy "public read public media"
on storage.objects for select
to anon, authenticated
using (bucket_id in ('uploads', 'offer-banners', 'shop-media', 'listing-photos'));
