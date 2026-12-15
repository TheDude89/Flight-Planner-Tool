# Accounts (app-store edition)

Signed-in users have their equipment (drone, payload, P1 lens, mission app, processing app, fastest photo interval, battery minutes) saved to their account. It loads on every device they sign in on. NPA's site has no sign-in; this is only in the app-store copy (`python3 build.py src/flight-planner.html --generic`).

Sign-in options: email and password (with a reset link), Google, and Apple. After the first sign-in the planner works with no signal. Changes are kept on the device and sync when the signal comes back; the newer copy wins.

The planner talks to Supabase's standard web endpoints (`/auth/v1`, `/rest/v1`) directly, so there is no extra library to load. Test: `node tests/accounts.js` (mocked Supabase).

## One-time Supabase setup (Colten)
1. Create a free project at supabase.com. Pick a US region.
2. **SQL Editor**: run this to create the table, with row-level security so each user can only read and write their own row:
   ```sql
   create table public.profiles (
     user_id uuid primary key references auth.users on delete cascade,
     hardware jsonb not null default '{}'::jsonb,
     updated_at timestamptz not null default now()
   );
   alter table public.profiles enable row level security;
   create policy "own row: read"   on public.profiles for select using (auth.uid() = user_id);
   create policy "own row: insert" on public.profiles for insert with check (auth.uid() = user_id);
   create policy "own row: update" on public.profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
   -- "Delete my account" in the app (Apple requires in-app deletion); removes the user and, by cascade, their row
   create function public.delete_me() returns void language sql security definer set search_path = '' as $$
     delete from auth.users where id = auth.uid();
   $$;
   revoke execute on function public.delete_me() from public, anon;
   grant execute on function public.delete_me() to authenticated;
   ```
3. **Authentication → URL Configuration**: set Site URL to where the app-store copy is served, and add it to Redirect URLs. Email confirmations, password resets and Google/Apple sign-ins return there.
4. **Authentication → Providers**:
   - Email: on. Keep "Confirm email" on.
   - Google: needs an OAuth client from Google Cloud Console (client ID and secret).
   - Apple: needs an Apple Developer account ($99/yr, which the App Store requires anyway): a Services ID, key and team ID.
5. **Project Settings → API**: copy the Project URL and the `anon` public key into `supabase.json` at the repo root:
   ```json
   {"url": "https://YOURPROJECT.supabase.co", "key": "YOUR-ANON-PUBLIC-KEY"}
   ```
   The anon key is meant to be public; row-level security is what protects the data. Never put the `service_role` key here.
6. Build the app-store copy. Without `supabase.json`, the build prints a note and the copy works with no sign-in.

Before any public release: a privacy policy (stores require it). "Delete my account" is built (Apple requires in-app deletion).
