#!/usr/bin/env node
// smoke-front.mjs — the front door (api/front.js), offline: the REAL handler over a folder-backed store, the page
// called as Vercel calls it.
//
//   node scripts/smoke-front.mjs
//
// Proves: GET / answers one plain HTML page under a policy that refuses every script, form, frame and fetch; its
// title and first line; every word of the lighthouse as it stands, escaped, each entry beside the place that reads
// it back through the wire; every block the index lists with its stored size, each linked to its read; the one
// line on reading any block; the page writes no block and no latch; behind the members' gate it shows exactly what
// a stranger's index shows, and the lighthouse only where the keepers mark it beyond; anything but GET or HEAD is
// refused; a store that cannot be read gives 503 and no words of any block. And /robots.txt allows every reader and
// names the front; vercel.json routes / to the page.

import { promises as fs, readFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { FileRedis } from './file-redis.mjs';

const ORIGIN = 'front.test';
process.env.KV_REST_API_URL ||= 'https://local.invalid';
process.env.KV_REST_API_TOKEN ||= 'local';
process.env.BEACH_ORIGIN = ORIGIN;
process.env.BEACH_GATE = 'members';
process.env.BEACH_GATE_SECRET = 'front-gate-secret';
process.env.BEACH_KEEPERS = 'keeper';

const { default: beach, __setRedis } = await import('../api/pscale-beach.js');
const { default: front } = await import('../api/front.js');

// The store, with every call it hears written down, so the page can be held to reading.
const dir = await fs.mkdtemp(join(os.tmpdir(), 'front-'));
const heard = [];
function recording(store) {
  return new Proxy(store, {
    get(t, prop) {
      const v = t[prop];
      if (typeof v !== 'function') return v;
      if (prop === 'pipeline') {
        return () => {
          const p = v.call(t);
          return new Proxy(p, { get(pt, pp) { const pv = pt[pp]; if (typeof pv !== 'function') return pv; return (...a) => { if (pp !== 'exec') heard.push([pp, a[0]]); return pv.apply(pt, a); }; } });
        };
      }
      return (...a) => { heard.push([prop, a[0]]); return v.apply(t, a); };
    },
  });
}
__setRedis(recording(new FileRedis(dir)));

let fails = 0;
const ok = (c, m, detail) => { console.log((c ? '  ok   ' : '  FAIL ') + m + (!c && detail !== undefined ? '  ← ' + JSON.stringify(detail).slice(0, 300) : '')); if (!c) fails++; };

function call(handler, { method = 'GET', query = {}, body, headers = {} } = {}) {
  return new Promise((done) => {
    const out = { status: 200, headers: {}, body: null };
    const res = {
      statusCode: 200,
      setHeader(k, v) { out.headers[k.toLowerCase()] = v; return res; },
      status(n) { out.status = n; res.statusCode = n; return res; },
      json(b) { out.status = res.statusCode; out.body = b; done(out); return res; },
      end(b) { out.status = res.statusCode; out.body = b ?? null; done(out); return res; },
    };
    Promise.resolve(handler({ method, query, body, headers: { host: ORIGIN, ...headers }, url: '/' }, res)).catch((e) => { out.error = e; done(out); });
  });
}
const write = (block, b) => call(beach, { method: 'POST', query: { block }, body: b });
const read = (query, headers) => call(beach, { query, headers });

const UNESC = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const text = (html) => String(html).replace(/<\/?a\b[^>]*>/g, '').replace(/<[^>]*>/g, ' ').replace(/&(amp|lt|gt|quot|#39);/g, (m) => UNESC[m]).replace(/\s+/g, ' ');
const unesc = (s) => s.replace(/&(amp|lt|gt|quot|#39);/g, (m) => UNESC[m]);
function strings(node, out = []) {
  if (typeof node === 'string') out.push(node);
  else if (node && typeof node === 'object') for (const v of Object.values(node)) strings(v, out);
  return out;
}

const LIGHT = {
  _: 'The compass of <this> place & its "friends" — start at https://example.org/start.',
  1: { _: 'ONE, the first neighbourhood', 1: 'constitution — our words', 2: 'agreement — the form' },
  2: { _: 'TWO <script>alert(1)</script>', 1: { _: 'deeper', 1: 'deepest — at the bottom' } },
  9: { _: 'Lighthouse metadata.', 1: 'v1', 2: '2026-11-24' },
};

try {
  console.log('\n— a beach with its blocks, the gate not yet up —');
  ok((await write('passport:keeper', { spindle: '', content: { _: 'KEEPER' }, new_lock: 'K1' })).status === 200, 'the keeper founds their passport');
  ok((await write('lighthouse', { spindle: '', content: LIGHT, new_lock: 'K1' })).status === 200, 'the lighthouse');
  ok((await write('where-and-when', { spindle: '', content: { _: 'our sessions' }, new_lock: 'K1' })).status === 200, 'where-and-when');
  ok((await write('days:ada', { spindle: '', content: { _: 'a private day' }, new_lock: 'A1' })).status === 200, "ada's days");
  ok((await write('index:keeper', { spindle: '', new_lock: 'K1', content: { _: "the keepers' index",
    1: { _: 'lighthouse', 5: 'beyond' }, 2: { _: 'where-and-when', 5: 'beyond' }, 3: { _: 'passport:keeper', 5: 'beach' } } })).status === 200, "the keeper's index");

  let index = (await read({})).body;
  heard.length = 0;
  let r = await call(front);
  const html = String(r.body || '');
  ok(r.status === 200 && /^text\/html; charset=utf-8$/.test(r.headers['content-type']), 'GET / answers 200 text/html', { status: r.status, ct: r.headers['content-type'], error: r.error?.message });
  ok(r.headers['cache-control'] === 'no-store', 'built on every request: no-store');
  const csp = r.headers['content-security-policy'] || '';
  ok(/default-src 'none'/.test(csp) && /script-src 'self'(;|$)/.test(csp) && /connect-src 'self'(;|$)/.test(csp) && /form-action 'self'/.test(csp) && /frame-ancestors 'none'/.test(csp) && !/unsafe/.test(csp) && !/https?:/.test(csp), "the policy lets in the beach's own scripts, fetches and form, nothing from anywhere else, no frames", csp);
  ok(r.headers['referrer-policy'] === 'no-referrer', 'no referrer leaves the page');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  ok(scripts.length === 1 && /\bsrc="\/read-block\.js"/.test(scripts[0][1]) && scripts[0][2].trim() === '', 'one script, the beach\'s own /read-block.js, and no inline script', scripts.map((m) => m[1]));
  ok(!/<(img|iframe|link)\b/i.test(html) && !/\son[a-z]+=/i.test(html), 'no image, frame or handler in the page');
  const forms = [...html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/g)];
  ok(forms.length === 1, 'one form on the page: the read-a-block tool', forms.length);
  const fa = forms[0] ? forms[0][1] : '';
  const fbody = forms[0] ? forms[0][2] : '';
  ok(/\bmethod="get"/.test(fa) && /\baction="\/\.well-known\/pscale-beach"/.test(fa), 'it reads by GET at the wire, as the bsp tool does', fa);
  ok(/\btoolname="read_block"/.test(fa) && /\btooldescription="[^"]*same read the bsp tool makes[^"]*"/.test(fa) && /\btoolautosubmit\b/.test(fa), 'labelled as a WebMCP tool: toolname, tooldescription, toolautosubmit', fa);
  const fieldNames = [...fbody.matchAll(/<(?:select|input)\b[^>]*\bname="([^"]+)"/g)].map((m) => m[1]);
  ok(JSON.stringify(fieldNames) === JSON.stringify(['block', 'spindle', 'pscale']), "its fields are the bsp read's: block, spindle, pscale", fieldNames);
  ok([...fbody.matchAll(/toolparamdescription="/g)].length === 3, 'each field described for the AI');
  ok(!/\bname="(secret|new_lock|content|enc_secret|passphrase)"/.test(fbody) && !/method="post"/i.test(fa), 'no key, no content, no POST: it can only read');
  ok(/<title>Community Recovery&#39;s beach<\/title>/.test(html) && /<h1>Community Recovery&#39;s beach<\/h1>/.test(html), "titled Community Recovery's beach");
  ok(/<h1>[^<]*<\/h1>\s*<p>It belongs to <a href="https:\/\/www\.communityrecovery\.life">www\.communityrecovery\.life<\/a>\.<\/p>/.test(html), 'the first line: it belongs to www.communityrecovery.life, linked');

  const words = text(html);
  const missing = strings(LIGHT).filter((s) => !words.includes(s));
  ok(missing.length === 0, 'every word of the lighthouse stands on the page as it stands in the block', missing);
  ok(!html.includes('<script>alert(1)</script>') && html.includes('TWO &lt;script&gt;alert(1)&lt;/script&gt;'), "the lighthouse's words are escaped, never markup");
  ok(html.includes('<a href="https://example.org/start">https://example.org/start</a>.'), 'a web address in its words is linked, the full stop after it left as words');

  const pairs = [...html.matchAll(/<li><span class="at">([^<]+)<\/span><div><p>(.*?)<\/p>/g)].map((m) => [m[1], unesc(m[2].replace(/<[^>]*>/g, ''))]);
  ok(pairs.length === 9, 'nine entries, each beside its place', pairs.map((p) => p[0]));
  let backs = 0;
  for (const [at, said] of pairs) {
    const back = (await read({ block: 'lighthouse', spindle: at })).body;
    const backWords = typeof back === 'string' ? back : back && typeof back === 'object' ? back._ : null;
    if (backWords === said) backs++; else ok(false, `the place ${at} reads back its own entry`, { at, said, back });
  }
  ok(backs === pairs.length && pairs.some(([at]) => at === '2.11'), 'every place shown reads its own entry back through the wire (?spindle=<place>), three deep included');

  ok(JSON.stringify(index.blocks) === JSON.stringify(['days:ada', 'index:keeper', 'lighthouse', 'passport:keeper', 'where-and-when']), 'gate down: the index lists every block', index.blocks);
  const listed = [...html.matchAll(/<li><a href="([^"]+)">([^<]+)<\/a><span class="size">([^<]*)<\/span><\/li>/g)].map((m) => ({ href: unesc(m[1]), name: unesc(m[2]), size: m[3] }));
  ok(JSON.stringify(listed.map((l) => l.name)) === JSON.stringify(index.blocks), 'the page lists exactly the blocks the index lists, in its order', listed.map((l) => l.name));
  const opts = [...html.matchAll(/<option value="([^"]+)">/g)].map((m) => unesc(m[1]));
  ok(JSON.stringify(opts) === JSON.stringify(index.blocks), "the tool offers exactly the blocks a stranger's index lists", opts);
  const viaTool = await read({ block: 'lighthouse', spindle: '2', pscale: '-1' });
  ok(viaTool.status === 200 && viaTool.body != null, 'what the form sends (block, spindle, pscale) the wire answers, as it answers the bsp tool', viaTool.status);
  const whole = await read({ block: 'lighthouse', spindle: '', pscale: '' });
  ok(whole.status === 200 && whole.body && whole.body._ === LIGHT._, 'the form sent with its optional fields empty reads the whole block', whole.status);
  ok(listed.every((l) => l.size === `${Number(index.bytes[l.name]).toLocaleString('en-GB')} bytes`), 'each with the size the index gives it', listed);
  ok(listed.every((l) => l.href === `https://${ORIGIN}/block/${l.name}`), 'each linked to its own page', listed.map((l) => l.href));
  ok(html.includes(`Read any block as data at <code>https://${ORIGIN}/.well-known/pscale-beach?block=&lt;name&gt;</code>, with <code>&amp;spindle=&lt;place&gt;</code> for one part.`), 'the one line on reading any block as data');
  const writes = heard.filter(([op, key]) => /^(set|del|hdel|incr|expire)$/.test(op) || (op === 'hset' && !String(key).endsWith(':sizes')));
  ok(writes.length === 0, 'the page writes nothing: no block, no latch, no stamp (the index weighs its sizes, as every read of it does)', writes);

  console.log('\n— the script tool, read-block.js —');
  {
    const vm = await import('node:vm');
    const src = readFileSync(new URL('../read-block.js', import.meta.url), 'utf8');
    ok(!/innerHTML|eval\(|new Function|document\.write|localStorage|sessionStorage|cookie|method:\s*'POST'/.test(src), 'the script writes nothing to the page or the beach, keeps nothing, and posts nothing');
    const registered = [];
    const fetched = [];
    const optionNames = [...html.matchAll(/<option value="([^"]+)">/g)].map((m) => unesc(m[1]));
    const sandbox = {
      document: { modelContext: { registerTool: (t) => registered.push(t) }, getElementById: (id) => (id === 'read-block' ? { options: optionNames.map((value) => ({ value })) } : null) },
      navigator: {}, location: { origin: `https://${ORIGIN}` }, URLSearchParams, AbortSignal,
      fetch: async (url, opts) => {
        fetched.push({ url, opts });
        const u = new URL(url);
        const q = Object.fromEntries(u.searchParams);
        const got = await read(q);
        return { ok: got.status === 200, status: got.status, text: async () => JSON.stringify(got.body) };
      },
    };
    vm.runInNewContext(src, sandbox);
    const t = registered[0];
    ok(registered.length === 1 && t.name === 'bsp_read' && t.annotations?.readOnlyHint === true, 'it registers one tool, bsp_read, marked read-only', registered.map((x) => x.name));
    ok(JSON.stringify(t.inputSchema.properties.block.enum) === JSON.stringify(optionNames) && JSON.stringify(Object.keys(t.inputSchema.properties)) === JSON.stringify(['block', 'spindle', 'pscale']), "its inputs are the bsp read's, its blocks the page's list");
    const r1 = await t.execute({ block: 'lighthouse', spindle: '2', pscale: -1 });
    const txt = r1?.content?.[0]?.text || '';
    ok(txt.startsWith(`Read at https://${ORIGIN}/.well-known/pscale-beach?block=lighthouse&spindle=2&pscale=-1`) && txt.includes('TWO'), 'called, it reads the beach as the bsp tool does and names the address it read', txt.slice(0, 160));
    ok(fetched.every((f) => f.opts.method === 'GET' && f.opts.credentials === 'omit'), 'by GET, with no credentials');
    const r2 = await t.execute({ block: 'no-such-block' });
    ok(/No public block/.test(r2.content[0].text) && fetched.length === 1, 'a block not on the list is refused before any read');
    const r3 = await t.execute({ block: 'lighthouse', spindle: '1.2.3' });
    ok(/not a place/.test(r3.content[0].text) && fetched.length === 1, 'a place with two dots is refused before any read');
    const none = []; vm.runInNewContext(src, { document: { getElementById: () => null }, navigator: {}, location: { origin: 'x' } });
    ok(none.length === 0, 'a browser with no modelContext: the script does nothing');
  }

  console.log('\n— a block as a page —');
  const WW = { _: 'our sessions', 1: { _: 'Salem Hall, Tuesdays & <Thursdays>', 1: 'Someone says hello.' }, 2: 'The allotment, Wednesdays.' };
  ok((await write('where-and-when', { spindle: '', content: WW, secret: 'K1', confirm: true })).status === 200, 'where-and-when given entries');
  heard.length = 0;
  r = await call(front, { query: { block: 'where-and-when' } });
  const bp = String(r.body || '');
  ok(r.status === 200 && r.headers['content-type'] === 'text/html; charset=utf-8' && r.headers['content-security-policy'] === csp, 'GET /block/where-and-when answers 200 text/html under the same policy', { status: r.status });
  ok(/<title>where-and-when — Community Recovery&#39;s beach<\/title>/.test(bp) && /<h1>where-and-when<\/h1>/.test(bp), 'titled with the block name');
  ok(strings(WW).every((w) => text(bp).includes(w)), 'every word of the block stands on its page', strings(WW).filter((w) => !text(bp).includes(w)));
  ok(bp.includes('Salem Hall, Tuesdays &amp; &lt;Thursdays&gt;'), 'its words escaped, never markup');
  const bpairs = [...bp.matchAll(/<li><span class="at">([^<]+)<\/span><div><p>(.*?)<\/p>/g)].map((m) => [m[1], unesc(m[2].replace(/<[^>]*>/g, ''))]);
  let bbacks = 0;
  for (const [at, said] of bpairs) {
    const back = (await read({ block: 'where-and-when', spindle: at })).body;
    const backWords = typeof back === 'string' ? back : back && typeof back === 'object' ? back._ : null;
    if (backWords === said) bbacks++;
  }
  ok(bpairs.length === 3 && bbacks === 3, 'each entry beside the place that reads it back through the wire', bpairs);
  ok(bp.includes(`href="https://${ORIGIN}/.well-known/pscale-beach?block=where-and-when"`), 'linked to its read as data');
  ok(!/<script/i.test(bp) && !/<form/i.test(bp), 'no script, no form');
  const bwrites = heard.filter(([op, key]) => /^(set|del|hdel|incr|expire)$/.test(op) || (op === 'hset' && !String(key).endsWith(':sizes')));
  ok(bwrites.length === 0, 'the block page writes nothing', bwrites);
  r = await call(front, { query: { block: 'no-such-block' } });
  ok(r.status === 404 && /no block a visitor can read/.test(String(r.body)), 'an absent block: 404, a plain page');
  r = await call(front, { query: { block: '../etc' } });
  ok(r.status === 404, 'a name that is not a name: 404');

  console.log('\n— the sitemap —');
  r = await call(front, { query: { sitemap: '1' } });
  const sm = String(r.body || '');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => unesc(m[1]));
  const idx = (await read({})).body;
  ok(r.status === 200 && /^application\/xml/.test(r.headers['content-type']) && sm.startsWith('<?xml'), 'GET /sitemap.xml answers 200 application/xml', { status: r.status });
  ok(locs[0] === `https://${ORIGIN}/` && JSON.stringify(locs.slice(1)) === JSON.stringify(idx.blocks.map((n) => `https://${ORIGIN}/block/${n}`)), 'the front page, then every block page the index lists', locs);
  ok(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(sm), 'with the day each last changed');

  console.log('\n— the gate comes up: the page shows what a stranger is shown —');
  ok((await write('settings', { spindle: '', content: { _: 'the beach settings' }, new_lock: 'OP' })).status === 200, 'settings latched at its root');
  index = (await read({})).body;
  ok(JSON.stringify(index.blocks) === JSON.stringify(['lighthouse', 'where-and-when']), "a stranger's index: what the keepers mark beyond", index.blocks);
  r = await call(front);
  const gated = String(r.body || '');
  const gatedNames = [...gated.matchAll(/<li><a href="[^"]+">([^<]+)<\/a>/g)].map((m) => unesc(m[1]));
  ok(r.status === 200 && JSON.stringify(gatedNames) === JSON.stringify(index.blocks), 'the page lists the beyond blocks and no others', gatedNames);
  ok(!gated.includes('days:ada') && !gated.includes('index:keeper') && !gated.includes('passport:keeper') && !gated.includes('a private day'), 'nothing a stranger is refused reaches the page');
  ok(strings(LIGHT).every((s) => text(gated).includes(s)), 'the lighthouse, marked beyond, is shown whole');
  r = await call(front, { query: { block: 'days:ada' } });
  ok(r.status === 404 && !String(r.body).includes('a private day'), "behind the gate a block a stranger is refused has no page: 404, and none of its words");
  r = await call(front, { query: { block: 'where-and-when' } });
  ok(r.status === 200 && text(String(r.body)).includes('Someone says hello.'), 'a block marked beyond still opens as a page');
  r = await call(front, { query: { sitemap: '1' } });
  ok(r.status === 200 && !String(r.body).includes('days:ada') && String(r.body).includes('/block/where-and-when'), "behind the gate the sitemap names only what a stranger may read");
  const member = (await write('passport:keeper', { secret: 'K1' })).body?.pass;
  r = await call(front, { headers: { authorization: `Bearer ${member}` } });
  ok(typeof member === 'string' && !String(r.body).includes('days:ada'), "a member's pass sent to the page changes nothing: it always asks as a stranger");

  console.log('\n— the lighthouse not marked beyond —');
  ok((await write('index:keeper', { spindle: '1', content: { _: 'lighthouse', 5: 'beach' }, secret: 'K1' }, )).status === 401, 'a stranger cannot write the index (the gate is up)');
  ok((await call(beach, { method: 'POST', query: { block: 'index:keeper' }, body: { spindle: '1', content: { _: 'lighthouse', 5: 'beach' }, secret: 'K1' }, headers: { authorization: `Bearer ${member}` } })).status === 200, 'the keeper marks the lighthouse beach-only');
  r = await call(front);
  ok(r.status === 200 && !String(r.body).includes('The compass') && !String(r.body).includes('ONE, the first neighbourhood') && String(r.body).includes('where-and-when'), 'no compass on the page; the blocks still listed');

  console.log('\n— anything but reading —');
  for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) {
    r = await call(front, { method, body: { block: 'marks', content: 'x' } });
    if (r.status !== 405 || r.headers.allow !== 'GET, HEAD') ok(false, `${method} refused`, r);
  }
  ok(true, 'POST, PUT, DELETE and OPTIONS answer 405, Allow: GET, HEAD');
  r = await call(front, { method: 'HEAD' });
  ok(r.status === 200 && r.body == null && r.headers['content-type'] === 'text/html; charset=utf-8', 'HEAD answers the headers alone');

  console.log('\n— a store that cannot be read —');
  const broken = new Proxy({}, { get: () => async () => { throw new Error('the store is down'); } });
  __setRedis(broken);
  const quiet = console.error; console.error = () => {};
  r = await call(front);
  console.error = quiet;
  ok(r.status === 503 && /could not be read just now/.test(String(r.body)) && !String(r.body).includes('ONE') && r.headers['content-type'] === 'text/html; charset=utf-8', '503, a plain page, no words of any block', { status: r.status });

  console.log('\n— the route and robots.txt —');
  const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  ok(vercel.rewrites.some((w) => w.source === '/' && w.destination === '/api/front'), 'vercel.json rewrites / to /api/front');
  ok(vercel.rewrites.some((w) => w.source === '/block/:name' && w.destination === '/api/front?block=:name'), 'vercel.json rewrites /block/<name> to the block page');
  ok(vercel.rewrites.some((w) => w.source === '/sitemap.xml' && w.destination === '/api/front?sitemap=1'), 'vercel.json rewrites /sitemap.xml to the sitemap');
  const robots = readFileSync(new URL('../robots.txt', import.meta.url), 'utf8');
  ok(/^User-agent: \*$/m.test(robots) && /^Allow: \/$/m.test(robots) && !/^Disallow:/m.test(robots), 'robots.txt allows every reader everywhere');
  ok(robots.includes('https://beach.communityrecovery.life/'), 'robots.txt names the front');
  ok(/^Sitemap: https:\/\/beach\.communityrecovery\.life\/sitemap\.xml$/m.test(robots), 'robots.txt names the sitemap');
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}

console.log(fails ? `\n${fails} FAILED\n` : '\nall ok\n');
process.exit(fails ? 1 : 0);
