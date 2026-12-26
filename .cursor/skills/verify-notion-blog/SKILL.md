---
name: verify-notion-blog
description: Verify notion-blog, a Next.js blog backed by a Notion database (post list, article pages, back navigation), in headless Chrome against a local mock Notion API or real Notion credentials. Use after changing app/, components/, or lib/notion.js.
---

# Verify notion-blog

notion-blog is a Next.js App Router site. "/" shows the header and an "All Posts" list; each post links by title and by "Read post →" to "/article/<slug>", which renders the Notion blocks and a "← Go home" link. Data comes from the Notion API, so a local run needs NOTION_TOKEN and NOTION_DATABASE_ID.

All commands run from the repo root. Helper: node .cursor/skills/verify-notion-blog/scripts/verify.mjs with launch, doctor, drive <feature>, or cleanup.

Needs: Node 24, dependencies installed (npm install --no-package-lock or yarn), Google Chrome, Playwright (PLAYWRIGHT=/workspace/verify-tools/node_modules/playwright/index.mjs).

## Launch

    node .cursor/skills/verify-notion-blog/scripts/verify.mjs launch

Default (no Notion credentials): starts scripts/mock-notion.mjs on 127.0.0.1:4431 with three fixture posts (intro, cars, powered-by), runs next build with NOTION_TOKEN=mock-token, NOTION_DATABASE_ID=mock-database and NOTION_API_BASE_URL=http://127.0.0.1:4431, then next start on 127.0.0.1:4430 (override with PORT). Logs and pids are in /tmp/verify-notion-blog-run/.

Real Notion: export NOTION_TOKEN and NOTION_DATABASE_ID and set REAL_NOTION=1. The mock is not started and the build talks to api.notion.com. Never write credentials into files in the repo.

## Doctor

    node .cursor/skills/verify-notion-blog/scripts/verify.mjs doctor

Checks GET / is 200, prints the mode (mock or real) and mock health, lists the posts with their hrefs, and fails if a post link has no slug.

## Drive

    node .cursor/skills/verify-notion-blog/scripts/verify.mjs drive list
    node .cursor/skills/verify-notion-blog/scripts/verify.mjs drive article
    node .cursor/skills/verify-notion-blog/scripts/verify.mjs drive not-found
    node .cursor/skills/verify-notion-blog/scripts/verify.mjs drive checks

checks runs npx next lint and node scripts/check-repo.mjs. See features/README.md.

## Evidence

/tmp/verify-notion-blog-evidence/: screenshots (doctor-home.png, list.png, article-list-before.png, article-<title>.png, article-read-link.png, not-found.png), <feature>.json with observed titles, hrefs and block text, and build.log copied from the run.

Stand-in note: in mock mode the Notion API is replaced by a local fixture server. Unverified until run with real credentials: real Notion authentication, real database schema (property names and types), Notion rate limits, and Notion-hosted images.

## Cleanup

    node .cursor/skills/verify-notion-blog/scripts/verify.mjs cleanup

Stops only the processes recorded in server.pid and mock.pid, copies build.log into the evidence folder, deletes /tmp/verify-notion-blog-run, and reports whether ports 4430 and 4431 are free and which evidence files remain. .next/ stays as build output (gitignored).

## Helpers

- scripts/verify.mjs: the commands above.
- scripts/mock-notion.mjs: the Notion API stand-in (database query, page retrieve, block children).

## Notes

- The "All Posts" heading is uppercased by CSS, so compare it case-insensitively.
- Pages are prerendered at build time, so changing the mock fixtures requires a new launch.
- innerText of code blocks can drop characters in headless Chrome; trust the screenshot for code block text.
