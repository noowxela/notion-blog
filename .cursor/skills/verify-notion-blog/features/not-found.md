# Unknown article slug

Opening /article/<slug> for a slug that is not in the database.

## Sub-features

- not-found-status: the HTTP status and page shown for a missing slug.

## How to get to it (user POV)

Type or follow a link to /article/<slug> that does not exist (old link, typo).

## Driving it with Playwright

Preconditions: site launched.

- Open. Run node .cursor/skills/verify-notion-blog/scripts/verify.mjs drive not-found. Goes to /article/does-not-exist and records status and body text.
- Proof. not-found.png and not-found.json.

## Gotchas

- Current behavior: the page returns HTTP 500 "Internal Server Error" instead of a 404, because the slug lookup returns an empty object and loading its blocks fails. Record it; do not treat the 500 as a verification failure unless this journey is the change under test.
