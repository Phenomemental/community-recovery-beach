// ── The beach's helper — a leader asks, Claude answers ──
// Matthew's ask, 17 December 2026: "a Lero helper … an agent that might be able to be used with an API inside the
// app for people to sort of ask questions using my API credits." And at 14:33 the same day: only the Leadership
// Team, the Lived Experience Leader Volunteers and their two supporters, may use it for now.
//
// A HERMIT CRAB: this file holds no law and no list of papers. Each question, a mind with no memory takes up the
// helper's shell on this beach, shell:lero-helper, and the door below compiles what the shell names:
//   shell:lero-helper 3   the manifest: slot 1 its law (function:lero-helper, Community Recovery's own words for
//                         David's helper at beach.happyseaurchin.com), slots 2 to 9 the papers it answers from,
//                         a slot holding slots of its own for more. The window carries the law whole and a MAP of
//                         the papers: each paper's opening line and each top position's first line, with its
//                         address. The mind walks only the spindles a question needs, with the tool read(block,
//                         spindle), as the asker (their pass), never pulling a paper whole (Matthew, 17 December
//                         2026 15:34: "the shell is going to become hugely bloated"; the strata's physics).
//   shell:lero-helper 4   who may ask: a colour (colour:leadership), and only a holder of a copy of its newest
//                         turn is answered. Nothing named there, any member with a pass.
//   shell:lero-helper 5   the app's places the answer may link to, 'page: what it is called', each written in
//                         an answer as [what it is called](app:page), which the app turns into a button there.
//   shell:lero-helper 6   what the app sends with each question (policies, constitution; threads, suggestions,
//                         learning: the sealed things only the asker's phone opens): the app opens
//                         them on the asker's phone, as its own pages do, and sends one line a part, how many of
//                         its lines the asker has answered and where the team is, as that page shows it to them.
//                         The mind reads them only when a question needs them, with the tool my_readings. The
//                         server holds no key to them and keeps nothing.
// The window also names who is asking, by the name their pass carries, so the law can fit the answer to them.
// The leaders change what it answers from, and how, by writing those blocks; no change here.
//
//   POST /api/ask  {question, history?}  → 200 { answer }                 Claude's answer, in plain words
//                                        → 400 { error }                  no question, or one too long
//                                        → 401 { error, code }            no member's pass
//                                        → 403 { error, code }            a member the shell does not name
//                                        → 404 { error }                  no API key set on this beach: no helper
//                                        → 429 { error }                  today's questions are used up
//                                        → 502 { error }                  Claude could not answer just now
//                                        → 503 { error }                  the helper's shell could not be read
//
// WHAT IT READS: the shell and what it names, asked of the handler in api/pscale-beach.js in process, carrying the
// asker's own pass, so it reads exactly what the asker could read in the app and nothing more.
// WHAT IT KEEPS: nothing. The question, the answer and the conversation are never written, here or on the beach;
// only a count of today's questions, per member and in all, so the owner's credits have a ceiling.
//
// It is an operator's service beside the handler, like api/turn.js, and no part of the wire: no block is written.
//
// Env (Vercel runtime): ANTHROPIC_API_KEY, the owner's key, never in a page; ASK_MODEL (claude-opus-5-5 unless
// set); ASK_EFFORT (low unless set); ASK_DAILY_CAP, questions a day across the beach (200 unless set);
// ASK_PER_PERSON, questions a day for one member (25 unless set). The members' pass is checked with the handler's
// own BEACH_GATE_SECRET, by the same rule (passOf, below).

import Anthropic from '@anthropic-ai/sdk';
import { Redis } from '@upstash/redis';
import { createHmac, timingSafeEqual } from 'node:crypto';
import beach from './pscale-beach.js';

export const SHELL = 'shell:lero-helper';
// Today, as the asker's clock in the UK reads it, given fresh on every question (Matthew, 17 December 2026: "Why on
// earth can the helper not see today's date?"): a model knows no date of its own.
export function londonNow(d = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(d);
}
const READ_MAX = 24000, LINE_MAX = 200, QUESTION_MAX = 2000, TURNS_MAX = 12, MINE_MAX = 24000, STEPS_MAX = 8;

// ── Settings as pasted ──
export function cleaned(value) {
  const v = String(value == null ? '' : value).trim();
  const m = /^(['"])([\s\S]*)\1$/.exec(v);
  return (m ? m[2] : v).trim();
}
export function count(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

// ── The members' pass, by the handler's rule (api/pscale-beach.js, gateVerify): an HMAC over the kind, the handle
// and the expiry under BEACH_GATE_SECRET. Only a member's pass ('m') counts; an invite is not a member. ──
export function passOf(req, secret = process.env.BEACH_GATE_SECRET) {
  if (!secret) return null;
  const auth = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  const m = auth.match(/^Bearer\s+(\S+)$/i);
  if (!m) return null;
  const parts = m[1].split('.');
  if (parts.length !== 4 || parts[0] !== 'm') return null;
  const [kind, h, expRaw, sig] = parts;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  let handle = '';
  try { handle = Buffer.from(h, 'base64url').toString('utf8'); } catch { return null; }
  if (!handle) return null;
  const want = Buffer.from(createHmac('sha256', secret).update(`${kind}|${handle}|${exp}`).digest('base64url'));
  const got = Buffer.from(String(sig));
  return want.length === got.length && timingSafeEqual(want, got) ? handle : null;
}

// ── A block's words, flat: every line that has words, in reading order; a sealed line has none ──
function isGray(n) {
  return !!n && typeof n === 'object' && typeof n['1'] === 'string' && typeof n['2'] === 'string' && !!n['9'] && typeof n['9'] === 'object' && n['9']['_'] === 'gray';
}
export function wordsOf(node, out = []) {
  if (typeof node === 'string') { if (node.trim()) out.push(node.trim()); return out; }
  if (!node || typeof node !== 'object' || isGray(node)) return out;
  if ('_' in node) wordsOf(node._, out);
  for (let i = 1; i <= 9; i++) if (String(i) in node) wordsOf(node[String(i)], out);
  return out;
}

// The handler, asked in process with the asker's own Authorization, as the app would ask it.
function read(req, block) {
  return new Promise((resolve) => {
    const out = { status: 200, body: null };
    const res = {
      setHeader() { return res; },
      status(n) { out.status = n; return res; },
      json(b) { out.body = b; resolve(out); return res; },
      end() { resolve(out); return res; },
    };
    const auth = req.headers && (req.headers.authorization || req.headers.Authorization);
    const headers = { host: req.headers && req.headers.host };
    if (auth) headers.authorization = auth;
    const query = { block };
    const r = { method: 'GET', query, headers, url: `/.well-known/pscale-beach?block=${encodeURIComponent(block)}` };
    Promise.resolve(beach(r, res)).then(() => resolve(out), () => resolve({ status: 500, body: null }));
  });
}
function blockOf(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.content && typeof body.content === 'object') return body.content;
  if (body.block && typeof body.block === 'object') return body.block;
  return body;
}

// The same words, each line with its address (the digits walked from the root), so an answer can say where.
export function linesOf(node, at = '', out = []) {
  if (typeof node === 'string') { if (node.trim()) out.push(`${at || '0'}: ${node.trim()}`); return out; }
  if (!node || typeof node !== 'object' || isGray(node)) return out;
  if ('_' in node) linesOf(node._, at, out);
  for (let i = 1; i <= 9; i++) if (String(i) in node) linesOf(node[String(i)], at + i, out);
  return out;
}

// The manifest's names, in slot order: a slot holding slots of its own is read beneath, in its order.
export function namesOf(manifest, out = []) {
  if (!manifest || typeof manifest !== 'object') return out;
  for (let i = 1; i <= 9; i++) {
    const v = manifest[String(i)];
    if (typeof v === 'string' && v.trim()) out.push(v.trim());
    else if (v && typeof v === 'object') namesOf(v, out);
  }
  return out;
}

// The holders of a colour's newest turn: the copies at the turn's 1, each named at its underscore, more beneath.
export function holdersOf(colour) {
  if (!colour || typeof colour !== 'object') return [];
  const turns = Object.keys(colour).filter((k) => /^[1-9]$/.test(k)).sort();
  const turn = turns.length ? colour[turns[turns.length - 1]] : null;
  const out = [];
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    for (let i = 1; i <= 9; i++) {
      const c = n[String(i)];
      if (!c || typeof c !== 'object' || typeof c._ !== 'string') continue;
      if (c._.trim().toLowerCase() === 'more') walk(c);
      else out.push(c._.trim());
    }
  };
  walk(turn && turn['1']);
  return out;
}

// A position's first line: its own words, or its underscore's, cut short; a sealed one says so.
function firstLine(node) {
  if (typeof node === 'string') return node.trim();
  if (!node || typeof node !== 'object') return '';
  if (isGray(node)) return '(sealed)';
  return '_' in node ? firstLine(node._) : '';
}
function cut(t, n = LINE_MAX) { t = String(t).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
const hasBeneath = (n) => !!n && typeof n === 'object' && !isGray(n) && Object.keys(n).some((k) => /^[1-9]$/.test(k));
// A paper's map: its opening line, then each top position's first line with its address, '▸' where more lies beneath.
export function mapOf(block) {
  if (!block || typeof block !== 'object') return '';
  const out = [];
  const top = firstLine(block);
  if (top) out.push(`0: ${cut(top, 300)}`);
  for (let i = 1; i <= 9; i++) {
    const n = block[String(i)];
    if (n === undefined) continue;
    const t = firstLine(n);
    if (t || hasBeneath(n)) out.push(`${i}: ${cut(t || '(a position with more beneath)')}${hasBeneath(n) ? ' ▸' : ''}`);
  }
  return out.join('\n');
}
// One spindle of a paper the shell names, read as the asker: every line beneath it with its address.
export async function readAt(req, names, block, spindle) {
  if (!names.includes(block)) return `"${block}" is not among the papers the shell names: ${names.join(', ')}.`;
  const r = await read(req, block);
  if (r.status !== 200) return `${block} could not be read just now.`;
  const digits = String(spindle || '').replace(/[^0-9]/g, '');
  let node = blockOf(r.body);
  for (const d of digits) {
    if (!node || typeof node !== 'object' || isGray(node) || !(d in node)) return `Nothing stands at ${block} ${digits}.`;
    node = node[d];
  }
  if (isGray(node)) return `${block} ${digits || '0'} is sealed: it cannot be read here.`;
  let text = linesOf(node, digits).join('\n');
  if (!text) return `Nothing stands at ${block} ${digits || '0'}.`;
  if (text.length > READ_MAX) text = text.slice(0, READ_MAX) + '\n[… more beneath: read a deeper address for the rest]';
  return text;
}

// The door: the shell, then what its manifest names. null when the shell cannot be read.
export async function door(req) {
  const s = await read(req, SHELL);
  const shell = s.status === 200 ? blockOf(s.body) : null;
  if (!shell || !shell['3'] || typeof shell['3'] !== 'object') return null;
  const who = typeof shell['4'] === 'string' ? shell['4'].trim() : '';
  const [lawName, ...paperNames] = namesOf(shell['3']);
  let law = '';
  if (lawName) {
    const l = await read(req, lawName);
    if (l.status === 200) law = linesOf(blockOf(l.body)).join('\n');
  }
  const names = [], parts = [];
  for (const name of paperNames) {
    if (name.startsWith('*:')) continue; // a paper on another beach is not reached from here
    const r = await read(req, name);
    if (r.status !== 200) continue;
    const map = mapOf(blockOf(r.body));
    if (!map) continue;
    names.push(name);
    parts.push(`<paper name="${name}">\n${map}\n</paper>`);
  }
  const places = shell['5'] && typeof shell['5'] === 'object' ? linesOf(shell['5']).join('\n') : '';
  return { who, lawName, law, places, names, map: parts.join('\n\n') };
}

// The asker's own readings, as their app sent them: plain lines, each cut short, all of it at most MINE_MAX.
export function mineOf(value) {
  if (!Array.isArray(value)) return '';
  let out = '';
  for (const v of value) {
    if (typeof v !== 'string' || !v.trim()) continue;
    const line = v.replace(/[\r\n]+/g, ' ').trim().slice(0, 600);
    if (out.length + line.length + 1 > MINE_MAX) break;
    out += (out ? '\n' : '') + line;
  }
  return out;
}

// ── Today's count, so the owner's credits have a ceiling ──
let store = null;
function counter() {
  if (store) return store;
  if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) return null;
  store = new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
  return store;
}
export function __setStore(s) { store = s; }
async function spend(key) {
  const s = counter();
  if (!s) return 1;
  const n = await s.incr(key);
  if (n === 1) await s.expire(key, 60 * 60 * 26);
  return n;
}

// ── Claude ──
let client = null;
export function __setClient(c) { client = c; }
function claude(key) { return client || new Anthropic({ apiKey: key }); }

export function conversation(question, history) {
  const turns = (Array.isArray(history) ? history : [])
    .filter((t) => t && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string' && t.content.trim())
    .slice(-TURNS_MAX)
    .map((t) => ({ role: t.role, content: t.content.slice(0, QUESTION_MAX * 2) }));
  while (turns.length && turns[0].role !== 'user') turns.shift();
  const msgs = [];
  for (const t of turns) {
    if (msgs.length && msgs[msgs.length - 1].role === t.role) msgs[msgs.length - 1].content += '\n\n' + t.content;
    else msgs.push({ ...t });
  }
  if (msgs.length && msgs[msgs.length - 1].role === 'user') msgs.pop();
  msgs.push({ role: 'user', content: question });
  return msgs;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const key = cleaned(process.env.ANTHROPIC_API_KEY);
  if (!key) return res.status(404).json({ error: 'no helper on this beach yet' });

  const member = passOf(req);
  if (!member) {
    return res.status(401).json({ error: 'the helper is for the Leadership Team: open the app with your name and words first', code: 'members_only' });
  }
  const shell = await door(req);
  if (!shell || !shell.law) return res.status(503).json({ error: 'the helper cannot find its way in just now: try again shortly' });
  if (shell.who) {
    const c = await read(req, shell.who);
    const holders = c.status === 200 ? holdersOf(blockOf(c.body)) : [];
    if (!holders.includes(member)) {
      return res.status(403).json({ error: 'the helper is open to the Leadership Team for now', code: 'not_named' });
    }
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const question = body && typeof body.question === 'string' ? body.question.trim() : '';
  if (!question) return res.status(400).json({ error: 'ask a question' });
  if (question.length > QUESTION_MAX) return res.status(400).json({ error: 'that question is too long: try it in fewer words' });

  const day = new Date().toISOString().slice(0, 10);
  try {
    if (await spend(`ask:all:${day}`) > count(process.env.ASK_DAILY_CAP, 200)) {
      return res.status(429).json({ error: "the helper has answered all it can today: try again tomorrow" });
    }
    if (await spend(`ask:one:${day}:${member}`) > count(process.env.ASK_PER_PERSON, 25)) {
      return res.status(429).json({ error: "you've asked all you can today: try again tomorrow" });
    }
  } catch {
    // a count that cannot be kept stops nothing: the cap is a ceiling, never a gate on the answer
  }

  const mine = mineOf(body && body.mine);
  const system = [
    { type: 'text', text: `THE LAW you answer by, ${shell.lawName}, each line with its address:\n\n${shell.law}` },
    { type: 'text', text: `THE MAP of the papers you answer from (shell:lero-helper 3): each paper's opening line and each top position's first line, with its address; ▸ marks more beneath. Walk only what the question needs with the tool read, as deep as it takes.\n\n${shell.map || '(no papers could be read just now: say so, and answer only from the safety routes in the law)'}${shell.places ? `\n\nTHE APP'S PLACES you may link to (shell:lero-helper 5):\n\n${shell.places}` : ''}`, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: `NOW: ${londonNow()} in the UK (London time). Count days from here: what is before now has happened, what is after it is still to come.\n\nTHE PERSON ASKING signs in as ${member}. ${mine ? 'Their app sent what it opened for them with this question (their readings, and where the shell names them our threads, suggestions and course interest): the tool my_readings gives them.' : 'Their app sent no readings with this question.'}` },
  ];
  const tools = [
    { name: 'read', description: 'Read one spindle of a paper named on the map, as the person asking: every line beneath that address, each with its address. Omit spindle for the whole paper only when it is small; otherwise walk the address the question needs (e.g. 2, then 21).',
      input_schema: { type: 'object', properties: { block: shell.names.length ? { type: 'string', enum: shell.names } : { type: 'string' }, spindle: { type: 'string', description: 'the address, digits from the paper\'s root, e.g. 21' } }, required: ['block'] } },
    { name: 'my_readings', description: "What the person asking's own app opened on their phone and sent with this question, one plain line each, every line opening with its family (shell:lero-helper 6): policies and constitution (how many lines of each part they have read, and where the team is on it); threads (each action agreed at our meetings, whose it is, and where it stands); suggestions (what has been left for the Leadership Team and what was said back); learning (who is interested in which course or would like to learn something, and whether a leader has talked with them). Only what their own app shows them.",
      input_schema: { type: 'object', properties: {} } },
  ];

  try {
    const messages = conversation(question, body && body.history);
    let msg = null, read = 0;
    const walked = [];
    for (let step = 0; step < STEPS_MAX; step++) {
      msg = await claude(key).beta.messages.create({
        model: cleaned(process.env.ASK_MODEL) || 'claude-opus-5-5',
        max_tokens: 4000,
        output_config: { effort: cleaned(process.env.ASK_EFFORT) || 'low' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system,
        tools,
        messages,
      });
      if (msg.stop_reason !== 'tool_use') break;
      messages.push({ role: 'assistant', content: msg.content });
      const results = [];
      for (const b of msg.content || []) {
        if (b.type !== 'tool_use') continue;
        const input = b.input || {};
        const text = b.name === 'read' ? await readAt(req, shell.names, String(input.block || ''), input.spindle)
          : b.name === 'my_readings' ? (mine || 'Their app sent no readings with this question.')
          : 'No such tool.';
        walked.push(b.name === 'read' ? `${input.block} ${String(input.spindle || '').replace(/[^0-9]/g, '') || '0'}` : b.name);
        read += text.length;
        results.push({ type: 'tool_result', tool_use_id: b.id, content: text });
      }
      messages.push({ role: 'user', content: results });
    }
    if (msg.stop_reason === 'refusal') {
      return res.status(200).json({ answer: "I can't help with that one here. If you need someone now: Samaritans on 116 123, free, any time, or 999 in an emergency." });
    }
    const answer = (msg.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    if (!answer) return res.status(502).json({ error: 'the helper had no words just now: try again' });
    // what it walked, by address, and how much it read: shown to the asker's own app, never kept
    return res.status(200).json({ answer, walked, read });
  } catch (e) {
    return res.status(502).json({ error: 'the helper could not answer just now: try again shortly' });
  }
}
