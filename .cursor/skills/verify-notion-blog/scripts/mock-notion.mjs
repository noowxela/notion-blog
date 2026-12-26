#!/usr/bin/env node
// Local stand-in for the Notion API used by verify-notion-blog.
// Implements the three endpoints lib/notion.js calls:
//   POST /v1/databases/:id/query      (list, and slug lookup with filter.property === 'Slug')
//   GET  /v1/pages/:id
//   GET  /v1/blocks/:id/children
// Fixture posts mirror the public demo: intro, cars, powered-by.
// Usage: node mock-notion.mjs   (MOCK_PORT, default 4431). Logs each request to stdout.
import http from 'node:http';

const PORT = Number(process.env.MOCK_PORT || 4431);
const ann = { bold: false, italic: false, strikethrough: false, underline: false, code: false, color: 'default' };
const rt = (content, extra = {}) => ({ type: 'text', text: { content, link: null }, annotations: { ...ann, ...extra }, plain_text: content, href: null });

const POSTS = [
  { id: '11111111-1111-1111-1111-111111111111', slug: 'intro', title: 'Intro', date: '2025-01-10T08:00:00.000Z', blocks: [
    ['paragraph', 'Welcome to the Notion blog stand-in.'],
    ['heading_2', 'What this verifies'],
    ['bulleted_list_item', 'Paragraphs and headings render'],
    ['bulleted_list_item', 'Lists are grouped'],
    ['to_do', 'Read a post', true],
  ] },
  { id: '22222222-2222-2222-2222-222222222222', slug: 'cars', title: 'Cars', date: '2025-01-11T08:00:00.000Z', blocks: [
    ['paragraph', 'TBC will have car'],
    ['quote', 'A quote block'],
    ['code', 'const car = "fast";'],
  ] },
  { id: '33333333-3333-3333-3333-333333333333', slug: 'powered-by', title: 'Powered by', date: '2025-01-12T08:00:00.000Z', blocks: [
    ['paragraph', 'Powered by Notion and Next.js.'],
    ['numbered_list_item', 'Notion API'],
    ['numbered_list_item', 'Next.js'],
  ] },
];

function page(p) {
  return {
    object: 'page', id: p.id, last_edited_time: p.date, created_time: p.date,
    properties: {
      Title: { id: 'title', type: 'title', title: [rt(p.title)] },
      // The list page reads Slug as rich_text; generateStaticParams reads it as a formula. Provide both.
      Slug: { id: 'slug', type: 'rich_text', rich_text: [rt(p.slug)], formula: { type: 'string', string: p.slug } },
    },
  };
}
function block(postId, i, [type, text, checked]) {
  const b = { object: 'block', id: postId.slice(0, 24) + String(i).padStart(12, '0'), type, has_children: false };
  b[type] = type === 'to_do' ? { rich_text: [rt(text)], checked } : { rich_text: [rt(text)] };
  return b;
}
const list = (results) => ({ object: 'list', results, next_cursor: null, has_more: false });

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://x');
    const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
    console.log(new Date().toISOString(), req.method, url.pathname, body ? body.slice(0, 200) : '');
    let m;
    if (req.method === 'POST' && (m = url.pathname.match(/^\/v1\/databases\/([^/]+)\/query$/))) {
      const q = body ? JSON.parse(body) : {};
      if (q.filter && q.filter.property === 'Slug') {
        const want = q.filter.formula?.string?.equals ?? q.filter.rich_text?.equals;
        return send(200, list(POSTS.filter((p) => p.slug === want).map(page)));
      }
      return send(200, list(POSTS.map(page)));
    }
    if (req.method === 'GET' && (m = url.pathname.match(/^\/v1\/pages\/([^/]+)$/))) {
      const p = POSTS.find((x) => x.id.replaceAll('-', '') === m[1].replaceAll('-', ''));
      return p ? send(200, page(p)) : send(404, { object: 'error', status: 404, code: 'object_not_found' });
    }
    if (req.method === 'GET' && (m = url.pathname.match(/^\/v1\/blocks\/([^/]+)\/children$/))) {
      const p = POSTS.find((x) => x.id.replaceAll('-', '') === m[1].replaceAll('-', ''));
      return p ? send(200, list(p.blocks.map((b, i) => block(p.id, i, b)))) : send(404, { object: 'error', status: 404, code: 'object_not_found' });
    }
    if (url.pathname === '/__health') return send(200, { ok: true, posts: POSTS.map((p) => p.slug) });
    return send(400, { object: 'error', status: 400, code: 'invalid_request', message: 'mock: unsupported ' + req.method + ' ' + url.pathname });
  });
});
server.listen(PORT, '127.0.0.1', () => console.log('mock notion on http://127.0.0.1:' + PORT));
