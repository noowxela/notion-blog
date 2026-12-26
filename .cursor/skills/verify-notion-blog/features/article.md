# Read an article

Clicking a post title or "Read post →" opens /article/<slug>, which shows the post title and its Notion blocks (paragraphs, headings, lists, quotes, code, ...). "← Go home" returns to the list.

## Sub-features

- article-title-link: the title link opens the matching article.
- article-read-link: "Read post →" opens the matching article.
- article-blocks: the body blocks render.
- article-back: "← Go home" returns to "/".

## How to get to it (user POV)

On the home page click a post title or its "Read post →" link, or open /article/<slug> directly.

## Driving it with Playwright

Preconditions: post list visible.

- Open by title. Run node .cursor/skills/verify-notion-blog/scripts/verify.mjs drive article. Clicks the "Cars" title (or the first post in real mode). URL is /article/cars and article h1 is "Cars".
- Read blocks. Records the block texts; mock Cars has "TBC will have car", "A quote block" and a code block.
- Back. Clicks "← Go home"; the list heading is visible again at "/".
- Open by read link. Clicks "Read post →" on the last post; its h1 matches that post's title.
- Proof. article-list-before.png, article-cars.png, article-read-link.png, article.json.

## Gotchas

- Slug lookup filters the Slug property as a formula. The mock returns both shapes; a real database must have a Slug formula or the article lookup finds nothing.
- Code block innerText may drop characters; check the screenshot.
