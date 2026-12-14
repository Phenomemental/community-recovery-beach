// read-block.js — the bsp tool's read as a WebMCP tool registered from script (the Imperative API), for browser AIs
// that call only tools a page registers in JavaScript. The front page (api/front.js) carries it beside its labelled
// form, the same read without a script. Both read only.
//
// Where the browser offers document.modelContext (or navigator.modelContext, its older name), this registers one
// tool, bsp_read: block, spindle and pscale, sent by GET to this beach's own /.well-known/pscale-beach exactly as the
// bsp connector reads, with no pass and no key, so it gets what a stranger gets. Its block list is the front page's
// own, which is what a stranger's index lists. It writes nothing, holds no key and changes nothing on the page.
// Where the browser offers no such thing, it does nothing at all.
(() => {
  'use strict';
  const mc = (typeof document !== 'undefined' && document.modelContext) || (typeof navigator !== 'undefined' && navigator.modelContext);
  if (!mc || typeof mc.registerTool !== 'function') return;

  const select = document.getElementById('read-block');
  const names = select ? Array.from(select.options, (o) => o.value).filter(Boolean) : [];
  const ADDRESS = /^[0-9]+(\.[0-9]+)?\*?$/;
  const origin = location.origin;

  const block = { type: 'string', description: 'The block to read: one of the public blocks on this beach. Start with lighthouse, the compass, which says what every other block holds.' };
  if (names.length) block.enum = names;

  const tool = {
    name: 'bsp_read',
    title: 'Read a block on this beach',
    description: "Read a pscale block on Community Recovery's beach, live: the same read the bsp tool makes. Choose a block; give a place to read one part of it, and a depth to choose how much of the tree comes back. The answer is the block as JSON, with the address it was read at first, so it can be cited. Reads only.",
    inputSchema: {
      type: 'object',
      properties: {
        block,
        spindle: { type: 'string', description: 'Optional. A place in the block, written as a number with at most one decimal point: 2 is part two, 1.3 is part three of part one. Leave out for the whole block.' },
        pscale: { type: 'integer', description: "Optional. A whole number choosing the shape of the answer, as the bsp tool's pscale_attention does: left out for the place as it is stored; 0 with no place for every part's opening line; with a place, a number below that place's own to see the parts beneath it." },
      },
      required: ['block'],
    },
    annotations: { readOnlyHint: true },
    async execute(args, signal) {
      const a = args || {};
      const text = (t) => ({ content: [{ type: 'text', text: t }] });
      if (typeof a.block !== 'string' || !a.block || (names.length && !names.includes(a.block))) {
        return text(`No public block is named ${JSON.stringify(a.block)}. The public blocks are: ${names.join(', ')}.`);
      }
      const q = new URLSearchParams({ block: a.block });
      if (a.spindle != null && String(a.spindle) !== '') {
        if (!ADDRESS.test(String(a.spindle))) return text(`${JSON.stringify(a.spindle)} is not a place: write a number with at most one decimal point, such as 2 or 1.3.`);
        q.set('spindle', String(a.spindle));
      }
      if (a.pscale != null && String(a.pscale) !== '') {
        if (!/^-?[0-9]+$/.test(String(a.pscale))) return text(`${JSON.stringify(a.pscale)} is not a whole number.`);
        q.set('pscale', String(a.pscale));
      }
      const at = `${origin}/.well-known/pscale-beach?${q.toString().replace(/%3A/gi, ':')}`;
      try {
        const res = await fetch(at, { method: 'GET', credentials: 'omit', cache: 'no-store', signal: signal instanceof AbortSignal ? signal : undefined });
        const body = await res.text();
        if (!res.ok) return text(`Read at ${at}\nThe beach answered ${res.status}: ${body.slice(0, 500)}`);
        return text(`Read at ${at}\n${body}`);
      } catch (e) {
        return text(`Read at ${at}\nThe beach could not be reached just now.`);
      }
    },
  };

  try { mc.registerTool(tool); } catch (e) { /* a browser that refuses the tool leaves the page as it is */ }
})();
