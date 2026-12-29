# Manual Setup Guide (Simple Steps for Founder)

No coding background is needed to follow these steps. Do only what you are ready for — nothing costs money here.

## 1. Check That Your GitHub Repository Is Private

If our report mentioned that `itsmycocamit-maker/MnMd-ai` is currently **Public**:

1. Open GitHub in your browser and go to `https://github.com/itsmycocamit-maker/MnMd-ai`.
2. Click **Settings** (top menu bar).
3. Scroll all the way down to **Danger Zone**.
4. Next to **Change repository visibility**, click **Change visibility** → **Make private**.
5. Follow the confirmation prompt.

_(We never change repository visibility automatically for your safety.)_

## 2. Run the App on Your Own Computer (Optional, Free)

1. Install **Node.js 22 LTS** from `https://nodejs.org`.
2. Open Terminal / Command Prompt inside the project folder.
3. Copy `.env.example` to a new file named `.env` (never share `.env` publicly).
4. Run:
   - `npm install -g pnpm`
   - `pnpm install`
   - `pnpm dev`
5. Open `http://127.0.0.1:5173` in your browser.

## 3. Turn On the Local Database (Optional, Free)

Right now, the System Health page honestly shows **Not configured** for PostgreSQL because no database is attached yet. When you want to save real data locally:

1. Install **Docker Desktop** (free for personal use).
2. Run `docker compose up -d`.
3. Open `.env` and remove the `#` before `DATABASE_URL=...`.
4. Run `pnpm db:migrate`.
5. Refresh the **System Health** page — PostgreSQL will turn **Connected**.

## 4. Credentials We Do NOT Need Yet

Do **not** buy or paste any of these right now:

- OpenAI / Gemini / Anthropic API keys (we use a free local mock adapter until privacy review).
- Paid hosting, domains, or app store accounts.
- Instagram / YouTube developer credentials (needed only in Phase 2).
- Paid video generation tools (deferred to protect budget).
