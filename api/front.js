// ── The front door ──
// The beach's own page at its root, for a person who arrives with a browser and no client: vercel.json rewrites
// GET / here. It is built on every request from the beach's own blocks, and it asks for them from the handler in
// api/pscale-beach.js itself, in process, exactly as a stranger with no key and no pass asks the wire: the same
// storage, the same index, the same gate. So it shows only what a stranger is shown. On a members' beach that is
// the blocks the keepers mark beyond, and a block that is not beyond never reaches this page.
//
//   GET|HEAD /  → 200 text/html   the page: the lighthouse, each entry in its own words; the blocks the index
//                                 lists, each with its stored size, linked to its own page; one line on reading
//                                 any block
//               → 503 text/html   the blocks could not be read just now
//   GET|HEAD /block/<name>  (vercel.json rewrites it to /api/front?block=<name>)
//               → 200 text/html   one block as a page: its opening line and every entry beside the place that
//                                 reads it, the same words the wire gives a stranger, with a link to that read
//               → 404 text/html   no block a stranger may read by that name (absent, gated or not a name)
//   GET|HEAD /sitemap.xml  (vercel.json rewrites it to /api/front?sitemap=1)
//               → 200 application/xml   the front page and every block page a stranger may read, each with the
//                                 day it last changed where the index gives one, so a search engine finds them all
//   anything else → 405
//
// The read-a-block tool: the front page carries one form, a WebMCP tool by its labels alone (toolname,
// tooldescription, toolparamdescription; Chrome's Declarative API), with no script. It is the bsp tool's read,
// copied: block, spindle and pscale go to the wire at /.well-known/pscale-beach as a GET, exactly as the bsp
// connector reads, so an AI in the browser gets the same answer the connector gets. Its block list is the
// blocks a stranger may read. It reads and never writes: no write, key or lock reaches it. Beside it the page loads
// one script of its own, /read-block.js, which registers the same read as bsp_read for browser AIs that call only
// tools registered from script (the Imperative API); the page's policy lets in that origin's scripts and fetches
// and nothing from anywhere else.
//
// The block pages are for readers that take web pages and not data: the wire's answer is JSON, and some AI
// readers open a page and stop at JSON. Each page is the block as the wire gives it, in HTML, and nothing more.
//
// The page carries no script, no form, no image and nothing fetched from anywhere else, and its
// Content-Security-Policy refuses all of them. It says nothing of what the blocks mean: every word under the
// title and the first line is the lighthouse's own, or a block's name and size. It writes nothing; the index it
// reads weighs its blocks as every read of the index does. An operator's page beside the handler, like
// api/turn.js, and no part of the wire. Proven by npm run smoke:front.

import { createHash } from 'node:crypto';
import beach from './pscale-beach.js';

const TITLE = "Community Recovery's beach";
const HOME = 'https://www.communityrecovery.life';

const CSS = [
  ':root{color-scheme:light}',
  'body{margin:0;background:#fbfaf7;color:#1f2328;font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
  'main{max-width:46rem;margin:0 auto;padding:2.5rem 1.25rem 4rem}',
  'h1{font-size:1.8rem;line-height:1.25;margin:0 0 .4rem}',
  'h2{font-size:1.15rem;margin:2.5rem 0 .75rem;padding-top:1.25rem;border-top:1px solid #e3dfd5}',
  'h2 a{font-weight:400;font-size:.85rem;margin-left:.5rem}',
  'a{color:#1d5c8a}',
  'p{margin:.5rem 0}',
  'ul{list-style:none;margin:0;padding:0}',
  '.compass li{display:grid;grid-template-columns:3.25rem 1fr;margin:.7rem 0}',
  '.compass li li{grid-template-columns:3rem 1fr;margin:.4rem 0}',
  '.compass li p{margin:0}',
  '.compass div{min-width:0;overflow-wrap:anywhere}',
  '.compass ul ul{margin-top:.4rem}',
  '.at{color:#767a80;font:.85rem/1.55rem ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}',
  '.blocks li{display:flex;justify-content:space-between;gap:1rem;padding:.35rem 0;border-bottom:1px solid #ece8df}',
  '.size{color:#767a80;font-variant-numeric:tabular-nums;white-space:nowrap}',
  '.blocks+p{margin-top:1rem}',
  '.tool{margin-top:1.5rem;padding:1rem 1.1rem;border:1px solid #e3dfd5;border-radius:6px;background:#f6f4ee}',
  '.tool p{margin:0 0 .6rem}',
  '.tool label{display:block;margin:.6rem 0 .2rem;font-weight:600}',
  '.tool select,.tool input{font:inherit;padding:.35rem .5rem;border:1px solid #c9c4b8;border-radius:4px;background:#fff;max-width:100%}',
  '.tool button{margin-top:.9rem;font:inherit;padding:.4rem .9rem;border:1px solid #1d5c8a;border-radius:4px;background:#1d5c8a;color:#fff;cursor:pointer}',
  'code{font:.88em ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:#f0ede6;padding:.1em .3em;border-radius:3px;overflow-wrap:anywhere}',
].join('');

// The page's whole policy: its own inline style, and nothing else, from anywhere.
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "connect-src 'self'",
  `style-src 'sha256-${createHash('sha256').update(CSS).digest('base64')}'`,
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

// ── Asking the handler, as a stranger asks the wire ──
// A GET with no Authorization header, no world and no body, at the Host the visitor came in by: the request the
// handler would get from anyone who reads ?block=<name> with no pass. Its answer is taken as the wire gives it.
function ask(host, query) {
  return new Promise((resolve, reject) => {
    const out = { status: 200, body: null };
    const res = {
      setHeader() { return res; },
      status(n) { out.status = n; return res; },
      json(b) { out.body = b; resolve(out); return res; },
      end() { resolve(out); return res; },
    };
    const qs = new URLSearchParams(query).toString();
    const req = { method: 'GET', query, headers: { host }, url: `/.well-known/pscale-beach${qs ? `?${qs}` : ''}` };
    Promise.resolve(beach(req, res)).then(() => resolve(out), reject);
  });
}

// ── Words, places and names, escaped ──
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

// A web address standing in the lighthouse's words is made a link; the words themselves are as they stand.
const URL_RE = /https?:\/\/[^\s<>"'`]+/g;
function linked(text) {
  let html = '', last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const url = m[0].replace(/[.,;:!?)\]]+$/, '');
    html += esc(text.slice(last, m.index)) + `<a href="${esc(url)}">${esc(url)}</a>`;
    last = m.index + url.length;
  }
  return html + esc(text.slice(last));
}

// A node's own words: a string as it is, else the end of its underscore chain (the handler's semanticOf).
function wordsOf(node) {
  if (typeof node === 'string') return node;
  if (typeof node === 'number' || typeof node === 'boolean') return JSON.stringify(node);
  while (node && typeof node === 'object' && '_' in node) node = node._;
  return typeof node === 'string' ? node : null;
}

// A sealed (gray) node has no words for a stranger; its ciphertext is not shown.
function isGray(n) {
  return !!n && typeof n === 'object' && typeof n['1'] === 'string' && typeof n['2'] === 'string' && !!n['9'] && typeof n['9'] === 'object' && n['9']['_'] === 'gray';
}

// Where an entry stands, written as the spindle that reads it: the handler's floorDepth and fullWidthAddressOf.
function floorOf(block) {
  let node = block, depth = 0;
  while (node && typeof node === 'object' && '_' in node) {
    depth++;
    node = node._;
    if (typeof node === 'string') return depth;
  }
  return depth;
}
function placeOf(digits, floor) {
  if (digits.length <= floor) return digits.join('').padEnd(floor, '0');
  return digits.slice(0, floor).join('') + '.' + digits.slice(floor).join('');
}

function entries(node, path, floor) {
  if (!node || typeof node !== 'object') return '';
  const items = [];
  for (const k of Object.keys(node).filter((key) => /^[1-9]$/.test(key)).sort()) {
    const child = node[k];
    if (isGray(child)) continue;
    const at = path.concat(k);
    const text = wordsOf(child);
    const inner = entries(child, at, floor);
    if (text == null && !inner) continue;
    items.push(`<li><span class="at">${esc(placeOf(at, floor))}</span><div>${text != null ? `<p>${linked(text)}</p>` : ''}${inner}</div></li>`);
  }
  return items.length ? `<ul>${items.join('')}</ul>` : '';
}

// ── The page ──
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9:._-]{0,199}$/;
const pageUrl = (origin, name) => `https://${origin}/block/${encodeURIComponent(name).replace(/%3A/gi, ':')}`;
const readUrl = (origin, name) => `https://${origin}/.well-known/pscale-beach?block=${encodeURIComponent(name).replace(/%3A/gi, ':')}`;
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

function page(body, title = TITLE, heading = TITLE) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>${CSS}</style>
</head>
<body>
<main>
<h1>${esc(heading)}</h1>
<p>It belongs to <a href="${esc(HOME)}">${esc(HOME.replace(/^https:\/\//, ''))}</a>.</p>
${body}
</main>
${body.includes('class="tool"') ? '<script src="/read-block.js" defer></script>\n' : ''}
</body>
</html>
`;
}

function compass(origin, lighthouse) {
  if (!lighthouse || typeof lighthouse !== 'object') return '';
  const floor = Math.max(1, floorOf(lighthouse));
  const opening = wordsOf(lighthouse);
  const list = entries(lighthouse, [], floor);
  if (opening == null && !list) return '';
  return `<section class="compass">
<h2>The compass <a href="${esc(readUrl(origin, 'lighthouse'))}">lighthouse</a></h2>
${opening != null ? `<p>${linked(opening)}</p>\n` : ''}${list}
</section>`;
}

// The bsp tool's read, as a form any browser AI can call (WebMCP, Declarative API).
function readTool(names) {
  const options = names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
  return `<form class="tool" method="get" action="/.well-known/pscale-beach" toolname="read_block" toolautosubmit
 tooldescription="${esc("Read a pscale block on Community Recovery's beach, live: the same read the bsp tool makes. Choose a block; give a place to read one part of it, and a depth to choose how much of the tree comes back. Reads only.")}">
<p>Read a block, as the bsp tool reads it.</p>
<label for="read-block">Block</label>
<select id="read-block" name="block" required toolparamdescription="${esc('The block to read: one of the public blocks on this beach. Start with lighthouse, the compass, which says what every other block holds.')}">${options}</select>
<label for="read-spindle">Place (optional)</label>
<input id="read-spindle" name="spindle" type="text" inputmode="decimal" pattern="[0-9]+(\\.[0-9]+)?\\*?" placeholder="for example 2 or 1.3" toolparamdescription="${esc('A place in the block, written as a number with at most one decimal point: 2 is part two, 1.3 is part three of part one. Leave empty for the whole block.')}">
<label for="read-pscale">Depth (optional)</label>
<input id="read-pscale" name="pscale" type="number" step="1" placeholder="for example 0" toolparamdescription="${esc('Optional. A whole number choosing the shape of the answer, as the bsp tool\'s pscale_attention does: empty for the place as it is stored; 0 with no place for every part\'s opening line; with a place, a number below that place\'s own to see the parts beneath it.')}">
<button type="submit">Read</button>
</form>`;
}

function blocks(origin, index) {
  const names = Array.isArray(index.blocks) ? index.blocks : [];
  const bytes = index.bytes && typeof index.bytes === 'object' ? index.bytes : {};
  const items = names.map((name) => {
    const size = Number.isFinite(bytes[name]) ? `${thousands(bytes[name])} bytes` : '';
    return `<li><a href="${esc(pageUrl(origin, name))}">${esc(name)}</a><span class="size">${size}</span></li>`;
  });
  return `<section>
<h2>Public blocks</h2>
<ul class="blocks">${items.join('')}</ul>
${readTool(names)}
<p>Each block above opens as a page. Read any block as data at <code>${esc(`https://${origin}/.well-known/pscale-beach?block=<name>`)}</code>, with <code>${esc('&spindle=<place>')}</code> for one part.</p>
</section>`;
}

function blockPage(origin, name, block) {
  const floor = Math.max(1, floorOf(block));
  const opening = isGray(block) ? null : wordsOf(block);
  const list = isGray(block) ? '' : entries(block, [], floor);
  const words = opening != null || list
    ? `<section class="compass">\n${opening != null ? `<p>${linked(opening)}</p>\n` : ''}${list}\n</section>`
    : '<p>This block holds no words a visitor can read.</p>';
  return `<p>A block on this beach: <code>${esc(name)}</code>. Each line stands beside the place that reads it. As data: <a href="${esc(readUrl(origin, name))}">${esc(readUrl(origin, name))}</a>.</p>
${words}
<p><a href="https://${esc(origin)}/">Back to the beach’s front page</a></p>`;
}

function sitemap(origin, index) {
  const names = Array.isArray(index.blocks) ? index.blocks.filter((n) => NAME_RE.test(n)) : [];
  const touched = index.touched && typeof index.touched === 'object' ? index.touched : {};
  const day = (iso) => (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null);
  const days = names.map((n) => day(touched[n])).filter(Boolean).sort();
  const url = (loc, d) => `<url><loc>${esc(loc)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`;
  const urls = [url(`https://${origin}/`, days.length ? days[days.length - 1] : null)]
    .concat(names.map((n) => url(pageUrl(origin, n), day(touched[n]))));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

function send(res, method, status, html) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(method === 'HEAD' ? undefined : html);
}

export default async function handler(req, res) {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.end('This page is read only.\n');
  }
  const host = String((req.headers && req.headers.host) || '');
  if (req.query && req.query.sitemap != null) {
    try {
      const index = await ask(host, {});
      if (index.status !== 200 || !index.body || !Array.isArray(index.body.blocks)) throw new Error(`the index answered ${index.status}`);
      const xml = sitemap(String(index.body.origin || host), index.body);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.end(method === 'HEAD' ? undefined : xml);
    } catch (e) {
      console.error('[front] the sitemap could not be built:', e?.stack || e);
      res.statusCode = 503;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.end('The sitemap could not be built just now.\n');
    }
  }
  const asked = req.query && typeof req.query.block === 'string' ? req.query.block : null;
  if (asked != null) {
    const notFound = () => send(res, method, 404, page('<p>There is no block a visitor can read by that name. <a href="/">The beach’s front page</a> lists every one.</p>', `Not found — ${TITLE}`));
    if (!NAME_RE.test(asked)) return notFound();
    try {
      const got = await ask(host, { block: asked });
      if (got.status !== 200 || got.body == null || (typeof got.body === 'object' && got.body.error)) return notFound();
      return send(res, method, 200, page(blockPage(host, asked, got.body), `${asked} — ${TITLE}`, asked));
    } catch (e) {
      console.error('[front] a block could not be read:', e?.stack || e);
      return send(res, method, 503, page('<p>The beach’s blocks could not be read just now.</p>'));
    }
  }
  try {
    const [index, light] = await Promise.all([ask(host, {}), ask(host, { block: 'lighthouse' })]);
    if (index.status !== 200 || !index.body || !Array.isArray(index.body.blocks)) {
      throw new Error(`the index answered ${index.status}${index.body && index.body.error ? `: ${index.body.error}` : ''}`);
    }
    const origin = String(index.body.origin || host);
    const listed = index.body.blocks.includes('lighthouse') && light.status === 200;
    return send(res, method, 200, page(`${listed ? compass(origin, light.body) : ''}\n${blocks(origin, index.body)}`));
  } catch (e) {
    console.error('[front] the blocks could not be read:', e?.stack || e);
    return send(res, method, 503, page('<p>The beach’s blocks could not be read just now.</p>'));
  }
}
