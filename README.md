# AGAM — Wedding Studio & Live Gallery Platform.

Monorepo built with **React (Vite + Tailwind)**, **Node.js (Express)**, **Supabase (Auth + Postgres + Realtime + Storage)**, and **Vercel**.

## Folder Structure
- `api/` — Thin Vercel serverless entrypoints (required at root by Vercel)
- `apps/web/` — React frontend (Studio Portal, Events, Live Gallery, Guest Gallery `/g/:slug`)
- `apps/server/` — Express API & tests
- `apps/dslr-bridge/` — Local DSLR Wi-Fi FTP (`2121`), Canon CCAPI, & hot-folder bridge
- `supabase/schema.sql` — Postgres tables (`profiles`, `user_roles`, `events`, `photos`), RLS, & Realtime
- `docs/PRD.md` — Product Requirements Document
- `vercel.json` — Vercel monorepo deployment config

---

## Local Development
1. **Backend (`apps/server`):**
   ```powershell
   cd apps/server
   copy .env.example .env
   npm.cmd run dev
   ```
2. **Frontend (`apps/web`):**
   ```powershell
   cd apps/web
   copy .env.example .env
   npm.cmd run dev
   ```
3. **DSLR Bridge (`apps/dslr-bridge`):**
   ```powershell
   node apps/dslr-bridge/bridge.js
   ```
   *(For remote testing over Cloudflare Tunnel: `cloudflared tunnel --url http://127.0.0.1:4321`)*
