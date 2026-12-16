# Maintaining lifoventure.vc

Instructions for anyone updating this site: Fred, a teammate, or an AI agent.
Read this before you change anything.

## Where the site lives

| URL | Host | Role |
|---|---|---|
| https://lifoventure.vc/ | Vercel, project `fred-li` | **Primary**. Canonical URLs, sitemap and hreflang all point here |
| https://www.lifoventure.vc/ | Vercel | Redirects (308) to the apex domain |
| https://fred-li.vercel.app/ | Vercel | Same deployment |
| https://lklfred-design.github.io/fred-li/ | GitHub Pages, `main`, root folder | Backup mirror only. It cannot send the security headers in `vercel.json` |

## Publishing a change (two steps, both required)

Vercel is **not** connected to this repository, so pushing to GitHub does not update lifoventure.vc.

```bash
# 1. Commit and push. This updates GitHub Pages.
git add -A && git commit -m "..."
git pull --rebase origin main      # a weekly content automation also commits here
git push origin main

# 2. Deploy to Vercel. This updates lifoventure.vc.
vercel deploy --prod --yes         # run from the repo root (.vercel/project.json links it to fred-li)
```

Then check the live site with a cache-busting URL, for example `curl -s "https://lifoventure.vc/?v=$RANDOM"`.
Visitors may need a hard refresh (Cmd+Shift+R).

## How the files fit together

- `index.html`: the English page, which is also the source template.
- `zh/index.html`: **generated, do not edit by hand.**
- `scripts/render-crawler-html.mjs`: rebuilds both pages from the JSON data and writes `llms-full.txt`. Run it from the repo root:
  ```bash
  node scripts/render-crawler-html.mjs
  ```
  It writes the LinkedIn posts, fund grid and the full 李佛创投笔记 archive into the HTML, so crawlers can read them without JavaScript.
- Data files: `linkedin-posts.json`, `lifo-notes.json` (full archive), `wechat-articles.json` (featured cards and covers).
- `i18n.js`: the language toggle strings on the page. It contains literal `\u2019`-style escapes, so edit it with a script and run `node --check i18n.js` afterwards.
- `styles.css`: all styling. The dark "universe" background is the inline canvas script near the end of `index.html`.

## Checklist when content changes

When you add articles or posts, or change bio facts:

1. Update the JSON data, or `index.html` for bio text.
2. Change the freshness date in **all** of these places, on the same day:
   - `SITE_UPDATED_ISO` and `SITE_UPDATED_LONG` at the top of `scripts/render-crawler-html.mjs`. These feed the JSON-LD `dateModified` and the "Last updated" line in `llms-full.txt`.
   - `<lastmod>` in `sitemap.xml` (four entries).
   - The `> Last updated:` line in `llms.txt`, which is maintained by hand.
3. Run `node scripts/render-crawler-html.mjs`.
4. If you changed facts, update `llms.txt` and `llms-full.txt` to match the page.
5. Publish both steps, then verify.
6. Optional: ping IndexNow with the URLs in `indexnow-urls.txt`. The key file is `fa5a8dc0d904431f11fcf6ca774f0ad4.txt`; do not delete it.

## Content rules (non-negotiable)

- **Never make up names.** A Chinese name is used only when an official version has been verified. Otherwise keep the English name.
- **Never mention the 初级 (junior) level** of the 技术经纪人 (Technology Broker) certificate.
- Fact-check every new claim (titles, numbers, dates, institutions) against a primary source before publishing.
- Photos must pass the quality screen: at least 1400px on the long edge, sharp focus, well-lit face, flattering angle, professional setting, and Fred clearly the subject. Use full-head portrait crops.
- Do not use the Asia School of Business / VC Learning Lab photo (that person is not Fred). GUIDE GBA stays out of the logo band.
- Use "Life Sciences", not "Life Science".
- Positioning keywords to keep woven through the copy: venture capitalist, **educator**, ecosystem builder, university ventures, Greater Bay Area.
- Brand colours: Navy `#0C2340`, Aqua `#48A9C5`, Gold `#D4A843`. The share image (`og-image.png`) uses the official traditional-character wordmark 李佛創投筆記. Body text uses simplified 李佛创投笔记.

## Settings to keep

- `vercel.json` sets the security headers: nosniff, Referrer-Policy, X-Frame-Options plus CSP `frame-ancestors 'self'`, and Permissions-Policy. If you ever embed third-party iframes **into** this site, check that the headers still allow them. They only stop other sites from framing this one.
- `robots.txt` welcomes AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended and others). Keep it that way for GEO.
- hreflang: `en` and `x-default` both point to `/` on purpose. This is the correct pattern, not a duplicate.
- `favicon.ico` (16/32/48) exists for crawlers and WeChat's in-app browser. The pages themselves use `favicon.svg` and `favicon-32.png`.
- Keep the site public. Password protection would block search engines and AI crawlers.

## Quick health check

```bash
B=https://lifoventure.vc
for u in / /zh/ /favicon.ico /sitemap.xml /llms.txt /llms-full.txt /og-image.png; do
  echo "$u $(curl -s -o /dev/null -w %{http_code} $B$u)"; done
curl -sI "$B/?v=$RANDOM" | grep -iE 'x-content-type|referrer|x-frame|content-security|permissions'
```

Also open the page at 1440px and 390px wide. Check that the browser console shows no errors, that no images are broken, and that the mobile menu bar stays on one row.

## Change log

| Date | Change |
|---|---|
| 2026-12-17 | Fixed audit items: added `favicon.ico`, added security headers, synced freshness dates (one constant in the generator), made the share-image alt text show both 繁 and 简. Wrote this guide |
| 2026-12-05 | GEO update: archive readable by crawlers, `/zh/` page, updated bio facts |
