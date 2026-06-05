# Deploy Tanay Agro IMS Demo

This app runs **entirely in the browser** (localStorage). No database or server API is required. Hosting only serves the Next.js frontend — all demo data stays in each visitor's browser, same as running locally.

## Recommended host: Vercel (free)

| Why Vercel | Details |
|------------|---------|
| Built for Next.js 15 | Zero config with `vercel.json` already in repo |
| Free tier | Enough for client demos and stakeholder links |
| HTTPS + CDN | Shareable link worldwide |
| No functionality loss | Login, PDF, Excel export, demo reset all work client-side |

**Alternatives:** Netlify, Cloudflare Pages (also work; Vercel is simplest for this stack).

---

## Option A — Deploy from your PC (fastest, ~5 min)

### 1. Log in to Vercel (one time)

```powershell
cd "c:\Users\Jay Gajanan\Desktop\Advora Labs"
npx vercel login
```

Follow the browser prompt to authorize.

### 2. Deploy preview

```powershell
npx vercel
```

Answer prompts:
- **Set up and deploy?** Yes
- **Which scope?** Your account
- **Link to existing project?** No (first time)
- **Project name?** `tanay-agro-ims` (or your choice)
- **Directory?** `./` (press Enter)

You get a preview URL like `https://tanay-agro-ims-xxxxx.vercel.app`

### 3. Deploy production (share this link)

```powershell
npx vercel --prod
```

Production URL: `https://tanay-agro-ims.vercel.app` (or your chosen name)

Share that link. Demo credentials are on the login page.

---

## Option B — GitHub + Vercel (best for updates)

### 1. Create GitHub repo and push

```powershell
cd "c:\Users\Jay Gajanan\Desktop\Advora Labs"
git init
git add .
git commit -m "Initial commit — Tanay Agro IMS demo"
gh auth login
gh repo create tanay-agro-ims --private --source=. --push
```

Use `--public` instead of `--private` if the repo should be public.

### 2. Import on Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import the `tanay-agro-ims` GitHub repo
3. Framework: **Next.js** (auto-detected)
4. Build command: `npm run build` (default)
5. Click **Deploy**

Every `git push` to `main`/`master` can auto-redeploy if enabled.

---

## After deploy — share with clients

**Login page:** `https://YOUR-URL.vercel.app/login`

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@tanayagro.com | admin123 |
| Accountant | accounts@tanayagro.com | accounts123 |
| Sales | sales@tanayagro.com | sales123 |
| Production | production@tanayagro.com | prod123 |

**Before each live demo:** Settings → Demo Reset (as Admin).

---

## What works on the hosted link (unchanged)

- All modules, PDF downloads, Excel exports
- Demo reset, role-based access, audit log
- Help guide and documentation
- Data per browser (localStorage) — visitors do not share one database

## What to tell clients

- "This is a demo — data saves in your browser only, not on our servers."
- "Use Demo Reset in Settings for a fresh dataset."
- "Works best in Chrome/Edge; avoid private mode if you want data to persist during the session."

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Build fails on Vercel | Run `npm run build` locally first; fix errors |
| 404 on refresh | Vercel handles Next.js routes automatically — redeploy if custom config was changed |
| Blank after deploy | Hard refresh (Ctrl+Shift+R); check browser console |
| Update live site | `npx vercel --prod` (CLI) or push to GitHub (connected project) |

---

© Advora Labs · Tanay Agro IMS demo deployment guide
