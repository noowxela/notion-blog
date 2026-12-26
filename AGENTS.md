# Agent notes: notion-blog

Next.js (App Router) blog that reads posts from a Notion database through the Notion client. Needs NOTION_TOKEN and NOTION_DATABASE_ID (see .env.example). Install with yarn (yarn.lock is the lockfile). Use yarn dev for development and yarn build for production.

- lib/notion.js: Notion client and data loading. NOTION_API_BASE_URL optionally points the client at a local stand-in (used by verification and CI); unset, it uses https://api.notion.com.
- app/page.js: post list. app/article/[slug]/page.js: one post.
- .github/workflows/*.yml.txt are inactive deployment templates.

## Rules

| Rule | Enforced by |
| --- | --- |
| Never commit .env, .env.local or other real env files; only .env.example. | .gitignore, scripts/check-repo.mjs in .github/workflows/ci.yml |
| Never hardcode a Notion secret in source. | scripts/check-repo.mjs in .github/workflows/ci.yml |
| Keep yarn as the only package manager; do not commit package-lock.json. | scripts/check-repo.mjs in .github/workflows/ci.yml |
| Lint passes (next lint without --fix, so CI does not rewrite files). | .github/workflows/ci.yml |
| The production build succeeds and renders the post list and articles. CI builds against the mock Notion API because no Notion credentials exist there. | .github/workflows/ci.yml |
| List, article and navigation changes are proven in a browser with evidence. | .cursor/skills/verify-notion-blog/SKILL.md |
