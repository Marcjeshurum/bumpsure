# Deploying BumpSure to Supabase + Vercel

This project has been updated so its data is stored in Supabase (Postgres)
instead of a local file, which is required for it to work correctly on
Vercel. See below for the full setup.

## Part 1: Supabase (database)

1. Go to https://supabase.com, sign in, and click **New Project**.
2. Pick a name, a database password (save it somewhere), and a region close to you.
3. Once the project finishes provisioning, open **SQL Editor** (left sidebar).
4. Copy the SQL script below into a new query and click **Run**.

```sql
CREATE TABLE IF NOT EXISTS public.app_state (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read/write access for demo" ON public.app_state FOR ALL USING (true) WITH CHECK (true);
```

   (The optional per-table mirror script is also available inside the running
   app itself, under Settings -> Supabase -> SQL Helper tab, if you want a
   human-browsable copy of your data in separate tables too.)

5. Go to **Project Settings -> API**. Copy:
   - **Project URL** -> this is `SUPABASE_URL`
   - **anon public** key -> this is `SUPABASE_ANON_KEY`

## Part 2: Push the code to GitHub

1. Create a new empty repository on https://github.com/new.
2. In this project folder, run:
   ```
   git init
   git add .
   git commit -m "Ready for Vercel + Supabase"
   git branch -M main
   git remote add origin <your-repo-url>
   git push -u origin main
   ```

## Part 3: Vercel

1. Go to https://vercel.com, sign in, click **Add New -> Project**.
2. Import the GitHub repo you just pushed.
3. Vercel should auto-detect Vite. Leave build settings as default (this repo
   also includes a `vercel.json` that sets them explicitly).
4. Before deploying, open **Environment Variables** and add:
   - `SUPABASE_URL` = (from Part 1)
   - `SUPABASE_ANON_KEY` = (from Part 1)
   - `GEMINI_API_KEY` = your Gemini API key (optional - the app falls back to
     canned responses if this is missing)
5. Click **Deploy**.
6. Once deployed, open the live URL. Everything you do in the app (sign up,
   log health data, chat, etc.) is now saved in Supabase and will persist.

## Notes

- The app still has a local-file fallback for quick local development
  without a Supabase project (`npm run dev`), but Supabase is required for
  the deployed version.
- If you'd rather run this as a normal always-on Node server (no code
  changes needed either way) you can also deploy it to Render or Railway
  using `npm run build` + `npm start`, with the same `SUPABASE_URL` /
  `SUPABASE_ANON_KEY` / `GEMINI_API_KEY` environment variables.
