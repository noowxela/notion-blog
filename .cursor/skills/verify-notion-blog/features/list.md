# Post list

The home page shows the Notion + Next.js header, a short description, and "All Posts": one entry per database row with title, last edited date, and a "Read post →" link.

## Sub-features

- list-render: every database row appears as a list item.
- list-links: title and "Read post →" link to /article/<slug>.
- list-dates: each entry shows its last edited date.

## How to get to it (user POV)

Open the site root.

## Driving it with Playwright

Preconditions: site launched, doctor passes.

- Open. Run node .cursor/skills/verify-notion-blog/scripts/verify.mjs drive list. The h2 reads "ALL POSTS" (CSS uppercase).
- Read entries. Records each li: title, href of the title link, date. Mock mode: Intro /article/intro, Cars /article/cars, Powered by /article/powered-by.
- Proof. list.png and list.json.

## Gotchas

- The list reads the Slug property as rich_text. If a real database uses a formula Slug, links can break; check hrefs for "undefined".
