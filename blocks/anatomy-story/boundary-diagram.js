/* The boundary view (probe A's cross-section): what cq-mev reads, writes and sends. */
import { s, byId, plain } from './util.js';
import { SESSION_KIND } from './story-diagram-more.js';

const W = 1084;
const G = {
  frameX: 8,
  frameR: 910,
  frameTop: 58,
  bandLabelX: 18,
  tileLeft: 108,
  tileRight: 668,
  minSlots: 5,
  labelRight: 840,
  capture: { x: 846, w: 22 },
  ui: { x: 874, w: 12 },
  fleet: { x: 892, w: 12 },
  rightX: 922,
  rowH: 17,
  neverX: 118,
  neverR: 664,
};
const TAP = { capture: 857, ui: 880, fleet: 898 };

/* Hand placement. Slot 0 is next to the column.
   A band with more areas than minSlots gets narrower slots. */
const BAND_SPEC = {
  content: { slots: ['conf', { id: 'content-root', span: 4 }], rows: [{ recipe: 'content-architecture@1' }], padBottom: 8 },
  packages: { slots: [{ id: 'etc-packages', span: 5 }], rows: [{ recipe: 'packages@1' }], padBottom: 8 },
  sling: {
    slots: ['http', 'replication', 'scheduler', 'job-queues', 'eventing-jobs', 'workflow'],
    rows: [{ recipe: 'runtime-vitals@1' }, { recipe: 'scheduler-threads@1' }, { recipe: 'sling-jobs@1' },
      { recipe: 'workflow-instances@1' }, { recipe: 'osgi-settings@1', extra: true }, { recipe: 'replication-agents@1' }],
  },
  osgi: {
    slots: ['osgi-framework', 'configadmin', 'scr', 'service-users', 'htl-apps', 'clientlibs', 'truststore'],
    rows: [{ recipe: 'replication-agents@1', extra: true }, { recipe: 'osgi-settings@1' },
      { recipe: 'osgi-relationships@1' }, { recipe: 'htl-use-classes@1' }, { recipe: 'bundle-provenance@1' },
      { recipe: 'local-bundle-runtime-evidence@1' }, { recipe: 'client-libraries@1' }, { recipe: 'trust-store@1' },
      { recipe: 'users-and-groups@1', extra: true }],
    padBottom: 6,
  },
  oak: {
    slots: ['oak-jmx', 'observation', 'oak-index', 'blob-store', 'maintenance', 'binaries', 'principals', 'version-storage'],
    stores: 2,
    rows: [{ recipe: 'repository-vitals@1' }, { recipe: 'index-complexity@1' }, { recipe: 'blob-store@1' },
      { recipe: 'blob-integrity@1' }, { recipe: 'users-and-groups@1' }, { recipe: 'version-storage@1' }],
  },
  runtime: { slots: [{ id: 'jvm', span: 5 }], thin: true, rows: [{ kind: 'pulse' }, { recipe: 'runtime-vitals@1', extra: true }] },
};

/* The pulse tiles (facts.blocks.pulse.parts) mapped to the areas they sample. My mapping. */
const PULSE_TILES = {
  'tile-jobs': 'job-queues', 'tile-indexing': 'oak-jmx', 'tile-observation': 'observation', 'tile-jvm': 'jvm',
};

/* The three packages, drawn as columns at the right of the author. */
const STRIPS = [
  {
    id: 'pkg-fleet', key: 'x:strip:fleet', geo: G.fleet, top: 8, cls: 'disabled', sub: 'optional · installs disabled',
  },
  {
    id: 'pkg-ui', key: 'x:strip:ui', geo: G.ui, top: 24, cls: 'optional', sub: 'optional · the console',
  },
  {
    id: 'pkg-capture', key: 'x:strip:capture', geo: G.capture, top: 40, cls: 'required', sub: 'required',
  },
];

const SESSION_TEXT = {
  job: 'in the Sling job',
  'caller@submit': 'the operator’s own session, at submission',
  split: 'split: part at submission, part in the job',
  'sealed at consent': 'sealed at consent: no live read',
  pulse: 'live pulse sample',
};

let measureLayer = null;
function measure(text, cls) {
  const t = s('text', { class: cls, x: 0, y: -100 }, measureLayer, text);
  const w = t.getComputedTextLength();
  t.remove();
  return w;
}
function wrapPx(text, cls, maxW) {
  const words = [];
  text.split(' ').forEach((w) => {
    if (measure(w, cls) <= maxW) {
      words.push(w);
      return;
    }
    let cur = '';
    w.split(/(?=\/)|(?<=[a-z])(?=[A-Z])/).forEach((p) => {
      if (cur && measure(cur + p, cls) > maxW) {
        words.push(cur);
        cur = p;
      } else cur += p;
    });
    if (cur) words.push(cur);
  });
  const out = [];
  let cur = '';
  words.forEach((w) => {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(next, cls) > maxW) {
      out.push(cur);
      cur = w;
    } else cur = next;
  });
  if (cur) out.push(cur);
  return out;
}
function fitText(t, maxW) {
  const w = t.getComputedTextLength();
  if (w <= maxW) return;
  if (w <= maxW * 1.12) {
    t.setAttribute('textLength', maxW);
    t.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    return;
  }
  const full = t.textContent;
  let lo = 0;
  let hi = full.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    t.textContent = `${full.slice(0, mid)}…`;
    if (t.getComputedTextLength() <= maxW) lo = mid; else hi = mid - 1;
  }
  t.textContent = `${full.slice(0, lo).replace(/[\s,;]+$/, '')}…`;
}

export function mark(parent, session, x, y) {
  const g = s('g', { class: 'mark' }, parent);
  if (session === 'job') {
    s('rect', {
      class: 'mark-job', x: x - 3.6, y: y - 3.6, width: 7.2, height: 7.2,
    }, g);
  } else if (session === 'caller@submit') {
    s('circle', {
      class: 'mark-caller', cx: x, cy: y, r: 3.7,
    }, g);
  } else if (session === 'split') {
    s('circle', {
      class: 'mark-caller', cx: x, cy: y, r: 3.7,
    }, g);
    s('path', { class: 'mark-half', d: `M ${x} ${y - 3.7} A 3.7 3.7 0 0 0 ${x} ${y + 3.7} Z` }, g);
  } else if (session === 'sealed at consent') {
    s('path', { class: 'mark-caller', d: `M ${x} ${y - 4.6} L ${x + 4.6} ${y} L ${x} ${y + 4.6} L ${x - 4.6} ${y} Z` }, g);
  } else {
    s('circle', {
      class: 'mark-pulse', cx: x, cy: y, r: 2.8,
    }, g);
  }
  return g;
}

/* One red write into one of cq-mev's own folders:
   a box in the Oak band and a heavy line from a package's tap. */
function storeBox(R, L, w, o) {
  const st = L(o.key, `Write: ${w.to}`);
  st.classList.add('xd');
  s('rect', {
    class: 'x-store', x: o.x, y: o.y, width: o.w, height: o.h, rx: 3,
  }, st);
  s('text', { class: 'x-path mono', x: o.x + 7, y: o.y + 15 }, st, w.to);
  s('text', { class: 'x-sub', x: o.x + 7, y: o.y + 29 }, st, o.sub);
  s('text', { class: 'x-test mono', x: o.x + 7, y: o.y + 42 }, st, (w.enforcedBy || '').split('.')[0]);
  const my = o.y + o.h / 2;
  s('line', {
    class: 'write heavy', x1: o.tap, x2: o.x + o.w + 8, y1: my, y2: my,
  }, st);
  s('path', { class: 'write-head', d: `M ${o.x + o.w} ${my} l 10 -6 l 0 12 Z` }, st);
  s('circle', {
    class: 'write-tap', cx: o.tap, cy: my, r: 3.6,
  }, st);
  R.focusable(st, {
    title: `Write: ${w.to}`,
    lines: [`${w.what}. Who: ${w.who}.`, ...(o.also || [])],
    evidence: w.enforcedBy,
    proof: w.proof === 'test' ? 'test' : 'docs',
  });
  return my;
}

export function buildBoundary(svg, F, R) {
  measureLayer = s('g', { 'aria-hidden': 'true' }, svg);
  const area = Object.fromEntries(F.aemAreas.map((a) => [a.id, a]));
  const recipe = Object.fromEntries(F.recipes.map((r) => [r.id, r]));
  const layer = Object.fromEntries(F.layers.items.map((l) => [l.id, l]));
  const bp = byId(F.blocks, 'pulse') || { parts: [] };
  const pulseAreas = (bp.parts || []).map((p) => PULSE_TILES[p]).filter((a) => area[a]);
  const lit = {};
  const L = (key, label, parent) => R.reg(key, s('g', { role: 'group', 'aria-label': label, 'data-label': label }, parent || svg));

  const readers = {};
  F.aemAreas.forEach((a) => { readers[a.id] = []; });
  F.recipes.forEach((r) => (r.areas || []).forEach((a) => readers[a] && readers[a].push(r.id)));
  pulseAreas.forEach((a) => readers[a].push('live pulse'));
  const nRead = F.aemAreas.filter((a) => readers[a.id].length).length;
  const repoWrites = F.writes.filter((w) => w.kind === 'repository');
  const nWrite = repoWrites.length;

  /* Band layout. */
  const bands = [];
  let y = G.frameTop;
  F.layers.stackOrder.forEach((lid, bi) => {
    const spec = BAND_SPEC[lid];
    if (!spec || !layer[lid]) return;
    const slots = spec.slots.map((x) => (typeof x === 'string' ? { id: x } : x)).filter((x) => area[x.id]);
    const totalSpan = slots.reduce((n, x) => n + (x.span || 1), 0);
    const slotW = (G.tileRight - G.tileLeft) / Math.max(G.minSlots, totalSpan);
    const pad = slotW < 84 ? 5 : 7;
    let slotAt = 0;
    const tiles = slots.map((x) => {
      const span = x.span || 1;
      const right = G.tileRight - slotAt * slotW;
      slotAt += span;
      const wide = span > 1;
      return {
        id: x.id,
        wide,
        pad,
        x: right - span * slotW + 3,
        w: span * slotW - 6,
        cx: right - slotW / 2,
        lines: (spec.thin || wide) ? [area[x.id].label] : wrapPx(area[x.id].label, 'tile-measure', slotW - 2 * pad),
      };
    });
    const nLines = Math.max(1, ...tiles.map((t) => t.lines.length));
    const rows = spec.rows.filter((r) => !r.recipe || recipe[r.recipe]).map((r) => ({ ...r }));
    let height;
    if (spec.thin) {
      rows.forEach((r, i) => { r.y = y + 20 + i * G.rowH; });
      height = 19 + rows.length * G.rowH;
    } else {
      const headH = 12 + nLines * 12 + 6;
      rows.forEach((r, i) => { r.y = y + headH + 10 + i * G.rowH; });
      const last = rows.length ? rows[rows.length - 1].y : y + headH;
      const storesH = spec.stores ? spec.stores * 58 + 8 : 0;
      height = Math.max(50, last - y + 10 + (spec.padBottom || 0) + storesH);
    }
    bands.push({
      id: lid, idx: bi, y, height, tiles, rows, spec, layer: layer[lid],
    });
    y += height;
  });
  const frameBottom = y;

  const rowsByKey = {};
  bands.forEach((b) => b.rows.forEach((r) => {
    r.band = b.id;
    if (r.recipe) {
      const rc = recipe[r.recipe];
      r.key = `x:row:${rc.id}`;
      r.session = SESSION_KIND(rc);
      r.reads = (rc.areas || []).filter((a) => area[a] && area[a].layer === b.id);
      r.proof = 'test';
    } else {
      r.key = 'x:row:pulse';
      r.session = 'pulse';
      r.reads = pulseAreas.filter((a) => area[a].layer === b.id);
      r.proof = 'docs';
    }
    (rowsByKey[r.key] = rowsByKey[r.key] || []).push(r);
  }));
  const tileOf = (aid) => bands.flatMap((b) => b.tiles).find((t) => t.id === aid);

  /* Background: title, bands, frame. */
  const bg = L('x:frame', 'One AEM author, cut through its layers');
  s('text', { class: 'x-title', x: G.frameX, y: 20 }, bg, 'AEM author');
  s('text', { class: 'x-sum', x: G.frameX, y: 38 }, bg, `Reads ${nRead} areas · writes ${nWrite} repository ${nWrite === 1 ? 'folder' : 'folders'}, its own · sends one sealed file a day, only after consent`);
  bands.forEach((b) => {
    s('rect', {
      class: `x-band ${b.spec.thin ? 'base' : `b${b.idx % 2}`}`, x: G.frameX, y: b.y, width: G.frameR - G.frameX, height: b.height,
    }, bg);
    if (b.idx > 0) {
      s('line', {
        class: 'x-rule', x1: G.frameX, x2: G.frameR, y1: b.y, y2: b.y,
      }, bg);
    }
  });
  s('rect', {
    class: 'frame', x: G.frameX, y: G.frameTop, width: G.frameR - G.frameX, height: frameBottom - G.frameTop, rx: 4,
  }, bg);

  /* The cq-mev columns: three packages. */
  STRIPS.forEach((st) => {
    const p = byId(F.packages, st.id);
    if (!p) return;
    const g = L(st.key, p.name);
    s('line', {
      class: 'leader', x1: G.labelRight + 4, x2: st.geo.x, y1: st.top + 1, y2: st.top + 1,
    }, g);
    const tx = s('text', {
      class: 'strip-label', x: G.labelRight, y: st.top + 5, 'text-anchor': 'end',
    }, g);
    s('tspan', { class: 'mono' }, tx, p.name.replace('adobe/mev:', ''));
    s('tspan', { class: 'strip-sub', dx: 6 }, tx, st.sub);
    s('rect', {
      class: `strip ${st.cls}`, x: st.geo.x, y: st.top, width: st.geo.w, height: frameBottom - st.top,
    }, g);
    const bundles = F.bundles.filter((x) => x.package === st.id).map((x) => x.bsn);
    R.focusable(g, {
      title: `${p.name} (${p.required ? 'required' : 'optional'})`,
      lines: [p.note, `Bundles: ${bundles.join(', ')}.`, `Filter roots: ${p.filterRoots.join(', ')}.`].filter(Boolean),
      evidence: (F.edges || []).filter((e) => e.from === st.id && e.kind === 'hosts').map((e) => e.evidence).join('; '),
      proof: 'docs',
    });
  });

  /* Bands: head, tiles, rows. */
  bands.forEach((b) => {
    const hd = L(`x:band:${b.id}`, `${b.layer.label} band`);
    s('rect', {
      class: 'x-hit', x: G.frameX + 3, y: b.y + 3, width: 96, height: b.height - 6, rx: 3,
    }, hd);
    if (b.spec.thin) {
      s('text', { class: 'x-band-name', x: G.bandLabelX, y: b.rows[0].y + 4.5 }, hd, b.layer.label);
    } else {
      s('text', { class: 'x-band-name', x: G.bandLabelX, y: b.y + 19 }, hd, b.layer.label);
      if (b.layer.consoleGroup) s('text', { class: 'x-band-group', x: G.bandLabelX, y: b.y + 32 }, hd, b.layer.consoleGroup);
    }
    R.focusable(hd, {
      title: `${b.layer.label} band${b.layer.consoleGroup ? ` (console group “${b.layer.consoleGroup}”)` : ''}`,
      lines: b.tiles.map((t) => `${area[t.id].label}: ${area[t.id].detail}.`),
      evidence: 'data/cq-mev-facts.json layers, aemAreas',
    });
    lit[`x:band:${b.id}`] = [`x:band:${b.id}`, ...b.tiles.map((t) => `x:tile:${t.id}`),
      ...F.recipes.filter((r) => r.layer === b.id).map((r) => `x:row:${r.id}`)];

    b.tiles.forEach((t) => {
      const a = area[t.id];
      const tg = L(`x:tile:${t.id}`, a.label);
      tg.classList.add('xd');
      const top = b.y + (b.spec.thin ? 5 : 6);
      const bottom = b.y + b.height - (b.spec.thin ? 5 : 6);
      s('rect', {
        class: 'x-tile', x: t.x, y: top, width: t.w, height: bottom - top, rx: 3,
      }, tg);
      if (b.spec.thin) {
        const tt = s('text', { x: t.x + t.pad, y: b.rows[0].y + 4 }, tg);
        s('tspan', { class: 'tile-name' }, tt, t.lines[0]);
        s('tspan', { class: 'tile-detail', dx: 8 }, tt, a.detail);
      } else {
        t.lines.forEach((ln, i) => s('text', { x: t.x + t.pad, y: top + 14 + i * 12, class: `tile-text${t.wide ? ' tile-name' : ''}` }, tg, ln));
      }
      if (t.wide && !b.spec.thin) {
        wrapPx(a.detail, 'tile-detail', t.cx - 24 - (t.x + t.pad)).forEach((ln, i) => s('text', {
          class: 'tile-detail', x: t.x + t.pad, y: top + 30 + i * 12,
        }, tg, ln));
      }
      if (pulseAreas.includes(t.id) && !b.spec.thin) {
        s('circle', {
          class: 'mark-pulse', cx: t.x + t.w - 7, cy: top + 9, r: 2.6,
        }, tg);
      }
      R.focusable(tg, {
        title: a.label,
        lines: [`${a.detail}.`, `Read by: ${readers[t.id].join(', ') || 'nothing'}.`],
        evidence: 'data/cq-mev-facts.json aemAreas, recipes[].areas',
      });
      lit[`x:tile:${t.id}`] = [`x:tile:${t.id}`, ...F.recipes.filter((r) => (r.areas || []).includes(t.id)).map((r) => `x:row:${r.id}`)]
        .concat(pulseAreas.includes(t.id) ? ['x:row:pulse'] : []);
    });

    b.rows.forEach((r) => {
      const rc = recipe[r.recipe];
      const label = rc ? rc.id : 'live pulse and run conditions';
      const g = L(r.key, label);
      g.classList.add('xd');
      s('rect', {
        class: 'x-hit', x: G.neverX - 6, y: r.y - 12, width: G.capture.x + G.capture.w + 2 - (G.neverX - 6), height: 16, rx: 2,
      }, g);
      if (r.reads.length) {
        const minX = Math.min(...r.reads.map((a) => tileOf(a).cx));
        s('line', {
          class: `rail ${r.proof}`, x1: minX, x2: TAP.capture, y1: r.y, y2: r.y,
        }, g);
        r.reads.forEach((a) => mark(g, r.session, tileOf(a).cx, r.y));
      }
      if (r.extra) {
        const home = rowsByKey[r.key].find((x) => !x.extra);
        if (home && home.y < r.y) {
          s('line', {
            class: 'jog', x1: TAP.capture, x2: TAP.capture, y1: home.y, y2: r.y,
          }, g);
        } else if (home) {
          s('path', { class: 'jog', d: `M ${TAP.capture} ${home.y} H ${TAP.capture + 8} V ${r.y} H ${TAP.capture}` }, g);
        }
      }
      s('circle', {
        class: 'tap', cx: TAP.capture, cy: r.y, r: 3,
      }, g);
      const lt = s('text', {
        class: `row-label${rc ? ' mono' : ''}${r.extra ? ' extra' : ''}`, x: G.labelRight, y: r.y - 4, 'text-anchor': 'end',
      }, g, label);
      fitText(lt, G.labelRight - G.tileRight - 6);
      if (rc && !r.extra) {
        const nt = s('text', { class: 'never-text', x: G.neverX, y: r.y + 3.5 }, g, plain(rc.neverReads));
        r.neverEl = nt;
      }
      if (r.extra) return;
      const readNames = (rc ? rc.areas || [] : pulseAreas).map((a) => area[a].label).join(', ');
      R.focusable(g, rc ? {
        title: `${rc.id}: ${rc.name}`,
        lines: [`Reads: ${readNames || 'no live area'}. Session: ${SESSION_TEXT[r.session]}.`,
          `Cost: ${plain(rc.cost)}.`, `Never reads: ${plain(rc.neverReads)}.`],
        evidence: (rc.guard || []).join(', '),
        proof: 'test',
      } : {
        title: 'Live pulse and run conditions',
        lines: [bp.summary, `Samples: ${readNames}.`, ((byId(F.gates, 'conditions') || {}).rule || '')].filter(Boolean),
        evidence: 'RunConditionsTest; pulse tiles mapped to areas by this page',
        proof: 'docs',
      });
      lit[r.key] = [r.key, ...(rc ? rc.areas || [] : pulseAreas).map((a) => `x:tile:${a}`)];
    });
  });
  /* Fit never-reads text while it is displayed. */
  svg.classList.add('show-never');
  bands.forEach((b) => b.rows.forEach((r) => {
    if (r.neverEl) fitText(r.neverEl, G.neverR - G.neverX);
  }));
  svg.classList.remove('show-never');

  /* The two red writes, both into cq-mev's own folders in the Oak band. */
  const oak = bands.find((b) => b.id === 'oak');
  const wj = byId(F.writes, 'w-jobs');
  const wo = byId(F.writes, 'w-outbox');
  const others = F.writes.filter((w) => w.kind !== 'repository')
    .map((w) => `Also written, not into the repository: ${w.what} (${w.who}; ${w.proof}).`);
  let outY = null;
  if (oak && wj) {
    const sx = G.tileRight + 12;
    const sTop = (oak.rows.length ? oak.rows[oak.rows.length - 1].y : oak.y + 40) + 14;
    storeBox(R, L, wj, {
      key: 'x:store', x: sx, y: sTop, w: 154, h: 50, tap: TAP.capture, sub: 'sealed: SHA-256, one save', also: others,
    });
    lit['x:store'] = ['x:store', 'x:strip:capture'];
    if (wo) {
      outY = storeBox(R, L, wo, {
        key: 'x:outbox-store', x: sx, y: sTop + 58, w: 154, h: 50, tap: TAP.fleet, sub: 'day records and consent',
      });
      lit['x:outbox-store'] = ['x:outbox-store', 'x:strip:fleet'];
    }
  }

  /* The one outbound path: the outbox file, past the consent gate, to a reader outside AEM. */
  let bottom = frameBottom + 14;
  if (outY != null && F.outbound) {
    const gy = outY;
    const gx = G.rightX + 12;
    const ob = L('x:outbox', 'The one outbound path: the outbox file, after consent');
    ob.classList.add('xd');
    s('line', {
      class: 'outbound', x1: TAP.fleet, x2: gx + 40, y1: gy, y2: gy,
    }, ob);
    s('circle', {
      class: 'tap', cx: TAP.fleet, cy: gy, r: 3,
    }, ob);
    s('text', { class: 'zone-title', x: G.rightX, y: gy - 40 }, ob, 'OUTBOUND · 1 PATH');
    s('text', { class: 'gate-closed', x: gx - 2, y: gy - 17 }, ob, 'CONSENT');
    s('rect', {
      class: 'x-post', x: gx, y: gy - 11, width: 3, height: 22,
    }, ob);
    s('rect', {
      class: 'x-bar', x: gx, y: gy - 3, width: 21, height: 6,
    }, ob);
    s('rect', {
      class: 'x-post', x: gx + 18, y: gy - 11, width: 3, height: 22,
    }, ob);
    s('path', { class: 'x-file', d: `M ${gx + 42} ${gy - 8} h 9 l 4 4 v 12 h -13 Z` }, ob);
    s('text', { class: 'provider-t', x: gx + 60, y: gy - 1 }, ob, 'outbox file');
    s('text', { class: 'provider-t', x: gx + 60, y: gy + 11 }, ob, '→ csme-workspace');
    ['installs disabled', 'a listed admin consents', 'AEM opens no connection'].forEach((t, i) => {
      s('rect', {
        class: 'x-bar', x: G.rightX, y: gy + 22 + i * 14, width: 5, height: 5,
      }, ob);
      s('text', { class: 'gate-why', x: G.rightX + 10, y: gy + 28 + i * 14 }, ob, t);
    });
    bottom = Math.max(bottom, gy + 28 + 2 * 14 + 10);
    const consent = byId(F.gates, 'consent') || {};
    R.focusable(ob, {
      title: `Outbound: ${F.outbound.to} (${F.outbound.state})`,
      lines: F.outbound.why.map((w) => `${w}.`).concat(consent.rule ? [consent.rule] : []),
      evidence: consent.evidence,
      proof: 'test',
    });
    lit['x:outbox'] = ['x:outbox', 'x:strip:fleet', 'x:outbox-store'];
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${Math.ceil(bottom)}`);
  lit['x:strip:capture'] = ['x:strip:capture', 'x:store', ...Object.keys(rowsByKey)];
  lit['x:strip:ui'] = ['x:strip:ui', 'x:strip:capture'];
  lit['x:strip:fleet'] = ['x:strip:fleet', 'x:outbox-store', 'x:outbox'];
  return lit;
}
