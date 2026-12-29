# Free Backend Hosting Setup (Zero Credit Card)

INFLUENCE AI's backend (`@influence-ai/api`) and database (PostgreSQL 16) are prepared for **\$0 free-tier hosting with no credit card required**, using verified December 2026 free plans:

| Layer                      | Recommended Service               | Free Plan Limits (Verified Dec 2026)                                                                              | Card Required? | Important Catch                                                                                                     |
| -------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------- |
| **PostgreSQL 16 Database** | **Neon** (`https://neon.tech`)    | 1 GB storage per project, 100 CU-hours/mo, scales to zero after 5 min idle (auto-wakes on connect), **no expiry** | **No**         | First query after idle takes ~1–2 s to wake                                                                         |
| **Node.js Hono API**       | **Render** (`https://render.com`) | 512 MB RAM, 0.1 CPU, 750 instance hrs/mo, 5 GB bandwidth/mo, managed HTTPS TLS                                    | **No**         | Spins down after 15 min idle (~50–60 s cold start). Do **not** use Render Free Postgres — it expires after 30 days. |

> **Why not Koyeb or Render Postgres?**
>
> - **Koyeb**: Requires a payment card to prevent abuse (policy update Feb 2026).
> - **Render Free Postgres**: Deletes free databases after 30 days (+14-day grace period).
> - **Supabase Free Postgres**: Pauses after 7 days of inactivity and requires manual dashboard restore.
>
> **Password Hashing Memory Note**: OWASP-strength `scrypt` (`N=131072, r=8, p=1`) uses ~128 MiB RAM per concurrent hash. Render's 512 MB RAM free instance handles single-user testing safely; avoid weakening `scrypt` parameters.

---

## Human-Only Steps Required (Founder)

Creating external cloud accounts involves OAuth sign-in, email/phone verification, and accepting terms of service. Agents cannot and must not bypass those steps or fabricate identities.

### Step 1: Create Free Neon PostgreSQL Database (~2 min)

1. Sign up at `https://neon.tech` using your GitHub or Google account (select **Free** plan, no card).
2. Create a project named `influence-ai` in the closest region (e.g., **Singapore / ap-southeast-1** for India latency).
3. Copy the pooled or direct PostgreSQL connection string (`postgresql://...`). Keep it private — **never paste it in chat or commit it to Git**.

### Step 2: Run Database Migrations Once

From a trusted terminal (with your Neon `DATABASE_URL` exported locally, never committed):

```bash
DATABASE_URL="postgresql://<your-neon-connection-string>?sslmode=require" pnpm db:migrate
```

This applies migrations `0000`–`0002` (18 tables).

### Step 3: Deploy API on Render Using Included Blueprint (~3 min)

This repo already includes [`Dockerfile`](../Dockerfile) and [`render.yaml`](../render.yaml).

1. Sign up at `https://render.com` using GitHub (select **Hobby / Free**, no card).
2. Click **New → Blueprint** and connect `itsmycocamit-maker/MnMd-ai`.
3. Render automatically reads `render.yaml` (`plan: free`, `region: singapore`, `healthCheckPath: /api/v1/health`).
4. Enter the secret environment variable when prompted (server-side only, never in Git):
   - `DATABASE_URL` → your Neon connection string (`?sslmode=require`).
   - _(Optional, for live AI later)_: `AI_PROVIDER_MODE=groq`, `AI_API_KEY=<free GroqCloud key with ZDR enabled>`, `AI_MODEL=openai/gpt-oss-120b`, `AI_PRIVACY_APPROVED=true` (governs `confidential_business` only — `personal_data` always remains blocked).
5. Leave `AI_PROVIDER_MODE=mock` if you want ₹0 deterministic Copilot mode first.
6. After deploy finishes, copy your HTTPS URL (e.g. `https://influence-ai-api.onrender.com`).

### Step 4: Verify & Connect the Android APK

1. Open `https://<your-render-url>/api/v1/health` in a browser — confirm `database.status` is `"up"` (not `"unconfigured"`).
2. Open the **INFLUENCE AI** Android app → **System Health** tab → **Backend Server Connection**.
3. Enter `https://<your-render-url>` and tap **Save & Test**.
4. You can also bake that HTTPS URL into future APK builds by setting the GitHub repository Variable (non-secret) `PUBLIC_API_BASE_URL` and running the **Android Debug APK** GitHub Actions workflow manually.

## Free Local Dev Testing (Before Deploying)

1. Start local PostgreSQL and API (`pnpm dev:api` listening on port `3001`).
   - Note: For Android emulator access from host, run `API_HOST=0.0.0.0 pnpm dev:api`.
2. On the Android emulator, open **System Health → Backend Server Connection** and enter `http://10.0.2.2:3001` (cleartext HTTP is allowed **only** for loopback/emulator addresses in `debug` builds and blocked completely in `release` builds).
