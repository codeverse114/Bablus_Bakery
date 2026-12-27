# Git Branch Guide — Backrey Bases

A simple guide explaining what each branch in this repository is for and how to use them safely.

---

## Our Branches

| Branch | Purpose | Deploys to Live Site? |
|---|---|---|
| **`main`** | **Live Production Branch.** Only stable, tested code goes here. | **Yes** — Render auto-deploys from `main`. |
| **`dev`** | **Sub-main / Development Branch.** Our safe workspace to build, test, and push work-in-progress features before they go live. | **No** — pushing here backs up code to GitHub without touching the live site. |
| **`backup/2026-12-27`** | **Frozen Backup Snapshot.** An exact copy of `main` (`fba5a6a`) saved on 2026-12-27 so we can always recover to this known-working version. | **No** — leave untouched as a safety net. |
| **`feature/<name>`** *(future)* | **Optional Feature Branch.** Create off `dev` when trying one big or risky feature (e.g. `feature/driver-map`). Merge into `dev` when ready. | **No** |

---

## Simple Day-to-Day Workflow

1. **Always build & test on `dev`** (not directly on `main`).
2. **Push to `dev`** anytime you want your work backed up safely on GitHub — your live Render site stays untouched.
3. **Only when everything is tested and ready to go live**, merge `dev` into `main` and push `main` (which triggers Render to redeploy).
4. **Before a big risky change**, create a fresh snapshot branch like `backup/YYYY-MM-DD` from `main`.

---

## Quick Reminders
- Private local notes (`PERSONAL_IDEAS_LEDGER.md`) and `.env` are never committed on **any** branch.
- Check `CHANGELOG.md` for what changed in each run and when `main` was last pushed.
