# Deployment (AWS Amplify Hosting)

Static export (`output: "export"`, `trailingSlash: true`). App root = `web`, build artifacts = `web/out`, Node 22.

## Environment variables (Amplify console, App settings, Environment variables)

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | no | Canonical origin. Defaults to `https://openbudget.be`; only set it for a staging domain |
| `NEXT_PUBLIC_CF_BEACON_TOKEN` | no | Cloudflare Web Analytics site token (Cloudflare dashboard → Web Analytics → site → manual JS snippet, the `token` value). Unset = no analytics script and the privacy page says so. Needed because DNS is "DNS only", so Cloudflare cannot auto-inject the beacon |
| `BASE_PATH` | no | Only for sub-path hosting (not on Amplify) |

## Before going live: fill in the operator details

- `web/lib/site.ts`: `CONTROLLER_NAME`, `CONTROLLER_ADDRESS`, `CONTACT_EMAIL`, `HOSTING_REGION` (the Amplify app's AWS region; choose an EU region), `PRIVACY_UPDATED`.
- `web/public/.well-known/security.txt`: `Canonical` domain, optional `mailto:` contact, `Expires` (renew yearly).

## Build settings (`amplify.yml`, example only)

Do not commit `amplify.yml` to the repo: it would override the build settings configured in the console. Paste this in the console (Build settings) if needed:

```yaml
version: 1
applications:
  - appRoot: web
    frontend:
      phases:
        preBuild:
          commands:
            - nvm use 22
            - npm ci
        build:
          commands:
            - npm run build
      artifacts:
        baseDirectory: out
        files:
          - '**/*'
      cache:
        paths:
          - node_modules/**/*
          - .next/cache/**/*
```

## Custom headers

Since 2024 Amplify prefers headers set in the console: App settings, Custom headers. Paste the content of `web/customHttp.yml` (a file with this name in the app root is also honoured; keep only one of the two to avoid confusion). Content:

```yaml
customHeaders:
  - pattern: '**'
    headers:
      - key: Strict-Transport-Security
        value: 'max-age=63072000; includeSubDomains'
      - key: X-Content-Type-Options
        value: 'nosniff'
      - key: Referrer-Policy
        value: 'strict-origin-when-cross-origin'
      - key: Permissions-Policy
        value: 'camera=(), microphone=(), geolocation=(), interest-cohort=(), browsing-topics=()'
      - key: X-Frame-Options
        value: 'DENY'
      - key: Cross-Origin-Opener-Policy
        value: 'same-origin'
      - key: Content-Security-Policy
        value: "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://cloudflareinsights.com; frame-ancestors 'none'; base-uri 'self'; form-action 'none'; object-src 'none'; upgrade-insecure-requests"
      - key: Cache-Control
        value: 'public, max-age=0, must-revalidate'
  - pattern: '/_next/static/**'
    headers:
      - key: Cache-Control
        value: 'public, max-age=31536000, immutable'
```

Notes:

- `script-src 'unsafe-inline'` is required: Next's static export inlines the RSC payload (`self.__next_f.push(...)`) and the layout has an inline theme script. Hashing is not reliable because the payload differs per page. `style-src 'unsafe-inline'` is needed for inline styles (Recharts).
- The Cloudflare origins can be removed from the CSP if analytics stays off.
- For `/_next/static/**` the more specific rule must win over the `**` Cache-Control. After deploying, verify with `curl -sI https://<domain>/_next/static/chunks/<file>.js | grep -i cache-control`. If the generic value wins, drop Cache-Control from the `**` rule (Amplify's default for HTML is already revalidated).
- Test locally: `cd web && npm run build && python3 scripts/serve-with-headers.py 4173`, then open http://localhost:4173/nl/. The script reads `customHttp.yml`, so it stays in sync.

## Redirects and rewrites (console: Rewrites and redirects, JSON editor)

```json
[
  { "source": "https://www.<DOMAIN>", "target": "https://<DOMAIN>", "status": "301", "condition": null },
  { "source": "/", "target": "/nl/", "status": "301", "condition": null },
  { "source": "/<*>", "target": "/404.html", "status": "404-200", "condition": null }
]
```

- Status must be `404-200` ("404 rewrite": serves 404.html at the requested URL with HTTP 404). `404` is a *redirect* (302 to /404.html, which then returns 200 = soft 404 for Google).
- The 404 rule must be last: an unknown path returns the exported `404.html` with HTTP status 404 (not 200).
- Trailing slash: the export produces `/nl/budget/index.html`; Amplify serves `/nl/budget` and `/nl/budget/` both. Internal links and canonical URLs use the trailing slash. No extra rule is needed; do not add a catch-all SPA rewrite to `/index.html`.
- www to apex is a placeholder; replace `<DOMAIN>` (or reverse it if you prefer www) and attach both domains in Domain management.
- The root `/` redirects to the Dutch version (301); x-default hreflang points to `/nl/` (issues #19, #94). The exported `index.html` is only a fallback (meta refresh to `/nl/`, canonical `/nl/`). Never redirect `/` with JavaScript or by browser language: Googlebot then flagged `/en/` as a duplicate of `/`.

## Security contact and monitoring

- `/.well-known/security.txt` is served from `web/public`.
- CI (`.github/workflows/web.yml`) runs lint, typecheck, tests, build, an HTML size check (warn-only, 300 KB per `index.html`) and Lighthouse CI (`web/lighthouserc.json`).
