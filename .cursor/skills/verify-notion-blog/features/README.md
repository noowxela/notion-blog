# notion-blog feature map

Maintained source for verifying the blog. Read this index, then the feature file for the journey you are driving.

## Baseline preconditions

- verify.mjs launch has built and started the site at http://127.0.0.1:4430 (mock Notion API unless REAL_NOTION=1).
- verify.mjs doctor lists the posts, in mock mode Intro, Cars, Powered by.

## Features

- [Post list](./list.md): home page header and All Posts list with titles, dates and links. Drive: drive list.
- [Read an article](./article.md): open a post by title or "Read post →", rendered blocks, "← Go home". Drive: drive article.
- [Unknown article slug](./not-found.md): opening /article/<missing> directly. Drive: drive not-found.
