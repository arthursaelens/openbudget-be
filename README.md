# openbudget-be

Open-source (MIT), non-partisan site about Belgian public finances: the budget top-down,
compared with peer countries, and a register of political proposals with what they cost
according to whom. Every number links to its source.

- `pipeline/` – Python data pipeline (Eurostat, NBB) → `data/generated/*.json`
- `content/` – curated proposals and actors (YAML, changed via pull requests)
- `web/` – Next.js static site (NL / FR / EN), deployed on AWS Amplify
- `docs/` – architecture, methodology, contributing, deployment

```bash
cd pipeline && uv run python -m openbudget build     # data
cd web && npm ci && npm run dev                      # site on localhost:3000
```

See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) to add or correct a proposal and
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for hosting, headers and environment variables.

## Production conventions

These rules apply to every new page or feature. CI (`.github/workflows/web.yml`) checks most of them.

### SEO

- Every page calls `pageMetadata()` from `web/lib/seo.ts` in `generateMetadata`: unique title
  (≤ 60 chars), description (120–160 chars), canonical URL, hreflang for nl/fr/de/en + `x-default`.
- Titles and descriptions live in `web/messages/*.json` under `seo.*`, in all four languages (nl, fr, de, en).
  Write them for what people search for, in their own words ("staatsschuld", "dette publique"),
  without keyword stuffing and without political framing.
- The same pages exist in all three locales (`dynamicParams = false`); never add a page in one
  language only, or hreflang breaks.
- New routes are added to `web/app/sitemap.ts`.
- Structured data: `Dataset` on budget pages, `BreadcrumbList` on detail pages, `WebSite` on the
  home page. No `ClaimReview`: the site does not give verdicts.
- The canonical domain is `https://openbudget.be` (`PRODUCTION_URL` in `web/lib/seo.ts`).

### Performance (Lighthouse, mobile)

- Targets: performance ≥ 90, accessibility ≥ 95, SEO ≥ 95, best practices ≥ 95.
- HTML per page < 300 KB. Do not pass whole datasets to client components; pass what the
  first view needs and fetch the rest from `/explorer-data/*.json`.
- Server-render the numbers as text (tables, summaries); charts are progressive enhancement,
  loaded lazily with a fixed-size placeholder (no layout shift).
- No web fonts, no third-party scripts except the optional analytics below.

### Accessibility

- Every chart has a text or table equivalent.
- Headings in order (h1 → h2 → h3), links in running text underlined, contrast ≥ 4.5:1
  (party badges choose black or white text from the party colour).
- Check keyboard navigation for every new component. Dark mode is review-only (toggle and
  no-flash script only in review mode; production is always light), but keep it readable there.

### Privacy (GDPR)

- No cookies, no tracking, no third-party embeds, no ads. `localStorage` only for
  user-chosen preferences (theme, review mode only; production stores nothing).
- Analytics only cookieless and aggregate: Cloudflare Web Analytics (enabled with
  `NEXT_PUBLIC_CF_BEACON_TOKEN`) and Google Search Console; both described on the privacy page.
- Anything that adds processing of personal data (forms, comments, newsletter, new third-party
  request) needs an update of the privacy page in all four languages **before** it ships.
- Security headers and CSP are in `web/customHttp.yml`; a new external origin must be
  added to the CSP explicitly.

### Review mode (dev only)

Internal review tooling is **never in production**. It shows:

- `/[locale]/unverified/`: proposals that still need a manual check, with the reasons
  (verifier status `needs-manual-check`/`fail`, or `review_notes` in the YAML);
- an "under manual review" badge on those proposals, and the `review_notes` callouts;
- links to the page from `/proposals` and the footer.

How it is switched on (`web/lib/review.ts` → `reviewMode()`, and `web/next.config.ts`):

| Where | Review mode |
|---|---|
| `npm run dev` (local) | on, automatically |
| `npm run build` (local, CI, Amplify `main` = openbudget.be) | off |
| Amplify `dev` branch with `NEXT_PUBLIC_REVIEW_MODE=1` (branch-scoped!) | on |

The page file is `unverified/page.review.tsx`; the `review.tsx` page extension is only enabled in
review mode, so a production build does not contain the route at all. CI fails if a production
build contains `/unverified/`. To add more review-only UI, wrap it in `reviewMode() && …`.

Workflow: work on branch `dev` → Amplify deploys the password-protected review site → merge to
`main` → production (openbudget.be). Never set `NEXT_PUBLIC_REVIEW_MODE` for "All branches".

### Content and neutrality

See [CLAUDE.md](CLAUDE.md) and [docs/METHODOLOGY.md](docs/METHODOLOGY.md): a source for every
number, equal treatment of parties, neutral colours in charts.

## Licence

MIT, see [LICENSE](LICENSE). Data: Eurostat and NBB reuse policies, see the methodology page.
