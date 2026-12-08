# Stellar Woodworking website — notes for Claude

The public site for Stellar Woodworking (stellarwoodworking.com): static HTML/CSS/JS on Cloudflare Pages, plus a
shop whose catalog, stock and orders live in WOOD (`buhgok/wood`, the staff app). The owner mostly works from an
iPhone: explain in plain language and keep steps short.

## Layout
- Pages: `index.html`, `shop.html` + `shop.js`, `about.html`, `start-a-project.html`, `returns.html`, `404.html`,
  shared `styles.css`, images in `assets/`. `_headers`, `_redirects`, `_routes.json` configure Cloudflare.
- The `public-folder` branch moves the site files into `public/` (Cloudflare build output directory `public`) so repo
  files like this one stop being served. Until it is merged, everything in the repo root is public: keep secrets,
  internal IDs and private notes out of the repo.
- `functions/api/` — Cloudflare Pages Functions for checkout (`products`, `orders`, `orders/:id/capture|cancel`),
  shared code in `functions/_shared/shop.js`. They call WOOD's website API (contract: `docs/website-contract.md` in
  the WOOD repo) and PayPal. Settings and secrets are listed in `README.md`.
- `.github/workflows/shop-check.yml` — daily check that both shops load and that PayPal's webhook can reach WOOD
  (400 = OK, 401 = Verify JWT is back on, 503 = webhook ID missing). Scheduled runs come from `main`.

## Rules
- Never put WOOD's Supabase `service_role`/secret key in this site, and never ask for keys or passwords in chat.
- The website key (`WOOD_WEBSITE_KEY`) is a Cloudflare secret; never write it in code or chat.
- Never run tests or attacks against the live site or WOOD PROD. No load testing.
- Customer-facing wording (policies, product text) needs the owner's approval; show the exact text first.

## Workflow
- Branch from `dev` → PR into `dev` → owner checks the Cloudflare preview → merges. After they merge into `dev`,
  open the `dev` → `main` PR yourself and give them the link.
- Use `gh api` (REST) for GitHub; `gh pr` and other GraphQL commands don't work in cloud sessions.
- Test locally with `npx wrangler pages dev` (port 8788) against WOOD DEV, and check pages at phone width.
- New pages: add the footer links (Returns Policy) and a `sitemap.xml` entry like the existing pages.
- When asked for an opinion, give honest feedback, not praise.
