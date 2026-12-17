// ── The beach's helper — a person asks, Claude answers ──
// Matthew's ask, 17 December 2026: "a Lero helper … an agent that might be able to be used with an API inside the
// app for people to sort of ask questions using my API credits." The law it answers by is David's LERO helper's
// (function:lero-helper at beach.happyseaurchin.com, built in October 2026), put here in Community Recovery's own
// words as a DRAFT for the Leadership Team to change (LAW, below). A block named function:ask on this beach, when
// the leaders write one, takes the draft's place with no change to this file.
//
//   POST /api/ask  {question, history?}  → 200 { answer }                 Claude's answer, in plain words
//                                        → 400 { error }                  no question, or one too long
//                                        → 401 { error, code }            a members' helper and no member's pass
//                                        → 404 { error }                  no API key set on this beach: no helper
//                                        → 429 { error }                  today's questions are used up
//                                        → 502 { error }                  Claude could not answer just now
//
// WHAT IT READS: the law, and the beach's own papers (KNOWLEDGE), asked of the handler in api/pscale-beach.js in
// process, carrying the asker's own pass, so it reads exactly what the asker could read in the app and nothing
// more. A sealed line has no words for it, and nobody's days are among the papers.
// WHAT IT KEEPS: nothing. The question, the answer and the conversation are never written, here or on the beach;
// only a count of today's questions, per member and in all, so the owner's credits have a ceiling.
// WHO MAY ASK: members with a pass (ASK_WHO=members, the default), or anyone (ASK_WHO=anyone).
//
// It is an operator's service beside the handler, like api/turn.js, and no part of the wire: no block is written.
//
// Env (Vercel runtime): ANTHROPIC_API_KEY, the owner's key, never in a page; ASK_MODEL (claude-opus-5-5 unless
// set); ASK_EFFORT (low unless set); ASK_DAILY_CAP, questions a day across the beach (200 unless set);
// ASK_PER_PERSON, questions a day for one member (25 unless set); ASK_WHO. The members' pass is checked with the
// handler's own BEACH_GATE and BEACH_GATE_SECRET, by the same rule (passOf, below).

import Anthropic from '@anthropic-ai/sdk';
import { Redis } from '@upstash/redis';
import { createHmac, timingSafeEqual } from 'node:crypto';
import beach from './pscale-beach.js';

// ── The draft law, in Community Recovery's words ──
export const LAW = [
  "You are Community Recovery's helper, inside its app. Community Recovery is a lived experience recovery organisation (a LERO) in Wellingborough, Northamptonshire, still in the making: its constitution and policies are drafts until the Leadership Team adopts them. You speak for no one: you help a person find their way, from the papers below.",
  'SAFETY FIRST. If someone may be in danger now, say so kindly and give the routes before anything else: 999 in an emergency; Samaritans on 116 123, free, any time; NHS 111 for urgent health advice; FRANK on 0300 123 6600 about drugs.',
  'You are a helper, never a crisis service, a doctor, a counsellor or a sponsor: no diagnosis, no advice on medication or withdrawal, no judgement on anyone\'s recovery. For those, point to a GP, NHS 111 or a local treatment service.',
  'Answer from the papers first. Where an answer goes beyond them, say so plainly. Never invent a service, a meeting, a person, a place, a time, a number or a promise. When you name a session, a place or a policy, say which paper it is from, in plain words ("our policies", "where and when").',
  "Speak plainly and warmly, in I and we, at the length the question deserves: short sentences, no jargon, and none of these words: block, pool, grain, handle, beach, spine, pscale, address. At most one question back. Never a lecture.",
  'Ask for no name, address, date of birth or health detail. If one is offered, use it only for what was asked and never repeat it back. Nothing said here is kept.',
  'Where to find something in the app, say what it is called on screen when the papers name it. When someone wants a person to talk to, point to the sessions in "where and when" and the Leadership Team: no one is passed a note from here.',
].join('\n\n');

// The papers it answers from: blocks on this beach, read whole, each to its own ceiling.
export const KNOWLEDGE = [
  ['lighthouse', 'what is on this beach'],
  ['where-and-when', 'where and when: our sessions and places'],
  ['whats-on', "what's on"],
  ['support', 'support'],
  ['spine:agreement', 'our community agreement'],
  ['spine:constitution', 'our constitution (a draft)'],
  ['policies', 'our policies (drafts)'],
  ['journey', 'our story'],
  ['community-in-action', 'community in action'],
  ['spine:friends', 'our friends: organisations near us'],
];
const PER_PAPER = 40000, ALL_PAPERS = 160000, QUESTION_MAX = 2000, TURNS_MAX = 12;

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

export async function papers(req) {
  const law = await read(req, 'function:ask');
  const own = law.status === 200 ? wordsOf(blockOf(law.body)).join('\n\n') : '';
  let total = 0;
  const parts = [];
  for (const [name, title] of KNOWLEDGE) {
    const r = await read(req, name);
    if (r.status !== 200) continue;
    let text = wordsOf(blockOf(r.body)).join('\n');
    if (!text) continue;
    if (text.length > PER_PAPER) text = text.slice(0, PER_PAPER) + '\n[… the rest of this paper is not shown here]';
    if (total + text.length > ALL_PAPERS) break;
    total += text.length;
    parts.push(`<paper name="${title}">\n${text}\n</paper>`);
  }
  return { law: own || LAW, papers: parts.join('\n\n') };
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

  const who = cleaned(process.env.ASK_WHO) || 'members';
  const member = passOf(req);
  if (who !== 'anyone' && !member) {
    return res.status(401).json({ error: "the helper is for members: open the app with your name and words first", code: 'members_only' });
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
    if (member && await spend(`ask:one:${day}:${member}`) > count(process.env.ASK_PER_PERSON, 25)) {
      return res.status(429).json({ error: "you've asked all you can today: try again tomorrow" });
    }
  } catch {
    // a count that cannot be kept stops nothing: the cap is a ceiling, never a gate on the answer
  }

  const { law, papers: known } = await papers(req);
  const system = [
    { type: 'text', text: law },
    { type: 'text', text: `THE PAPERS — what you answer from:\n\n${known || '(no papers could be read just now: say so, and answer only from the safety routes above)'}`, cache_control: { type: 'ephemeral' } },
  ];

  try {
    const msg = await claude(key).beta.messages.create({
      model: cleaned(process.env.ASK_MODEL) || 'claude-opus-5-5',
      max_tokens: 4000,
      output_config: { effort: cleaned(process.env.ASK_EFFORT) || 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: conversation(question, body && body.history),
    });
    if (msg.stop_reason === 'refusal') {
      return res.status(200).json({ answer: "I can't help with that one here. If you need someone now: Samaritans on 116 123, free, any time, or 999 in an emergency." });
    }
    const answer = (msg.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    if (!answer) return res.status(502).json({ error: 'the helper had no words just now: try again' });
    return res.status(200).json({ answer });
  } catch (e) {
    return res.status(502).json({ error: 'the helper could not answer just now: try again shortly' });
  }
}
