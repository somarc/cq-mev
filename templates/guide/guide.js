/*
 * The guide template: the guide as one route through an investigation
 * (DIRECTION.md, the guide room).
 * - The route: the nav document's Guide list, in order. Each item is a link (the station)
 *   and, after it, the question that the station answers. The header shows the links;
 *   the guide shows both.
 * - The band: the page's h1 and the paragraph after it, moved intact into a band on the
 *   field, with the station number, the reading time and the route. The landing (/guide)
 *   adds the door, "What do you see?", which hands the symptom to the capture finder
 *   (/guide/captures?q=).
 * - A side table of contents from the page's h2s; the current section is marked while
 *   scrolling.
 * - The next station, as a band at the end, and the Guide-Source stamp: the GUIDE.md
 *   commit of the page.
 * In Canvas (quick-edit) nothing moves: the route and the next station are added, and the
 * authored nodes stay where they are.
 */
import { getMetadata } from '../../scripts/aem.js';
import { FACTS_PATH, loadFacts } from '../../scripts/facts.js';

const LANDING = '/guide';
const FINDER = '/guide/captures';

function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v);
  });
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== ''));
  return e;
}

const pathOf = (href) => new URL(href, window.location).pathname.replace(/(.)\/$/, '$1');
const two = (n) => String(n).padStart(2, '0');

/* github-slugger, as the EDS pipeline uses it for heading ids */
function slug(text) {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
}

function ensureIds(main) {
  const seen = new Set([...document.querySelectorAll('[id]')].map((e) => e.id));
  main.querySelectorAll('h1, h2, h3, h4').forEach((h) => {
    if (h.id) return;
    const base = slug(h.textContent) || 'section';
    let id = base;
    for (let i = 1; seen.has(id); i += 1) id = `${base}-${i}`;
    seen.add(id);
    h.id = id;
  });
}

function buildToc(h2s) {
  const list = el('ol');
  const links = h2s.map((h) => {
    const a = el('a', { href: `#${h.id}`, class: 'guide-toc-link' }, h.textContent.trim());
    list.append(el('li', null, a));
    return a;
  });
  const toc = el(
    'nav',
    { class: 'guide-toc', 'aria-labelledby': 'guide-toc-title' },
    el('div', { class: 'guide-toc-inner' }, el('p', { class: 'guide-toc-title', id: 'guide-toc-title' }, 'On this page'), list),
  );

  /* the current section: the last h2 above a line under the header */
  let ticking = false;
  function mark() {
    ticking = false;
    const line = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 56) + 96;
    let current = -1;
    h2s.forEach((h, i) => {
      if (h.offsetParent && h.getBoundingClientRect().top <= line) current = i;
    });
    const atEnd = window.scrollY > 0
      && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atEnd && h2s.length) current = h2s.length - 1;
    links.forEach((a, i) => {
      if (i === current) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  const queue = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(mark);
    }
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  window.addEventListener('load', queue);
  queue();
  return toc;
}

/* The route: the nav document's Guide list; each station has its question after its link. */
async function guideRoute() {
  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location).pathname : '/nav';
  const resp = await fetch(`${navPath}.plain.html`);
  if (!resp.ok) return [];
  const doc = new DOMParser().parseFromString(await resp.text(), 'text/html');
  const top = [...doc.querySelectorAll('li')].find((li) => {
    const a = [...li.querySelectorAll('a')].find((x) => x.closest('li') === li);
    return a && pathOf(a.getAttribute('href')) === LANDING && li.querySelector('ul');
  });
  if (!top) return [];
  return [...top.querySelectorAll(':scope > ul > li')].map((li) => {
    const a = li.querySelector('a[href]');
    if (!a) return null;
    const label = a.textContent.trim();
    const question = li.textContent.replace(a.textContent, '')
      .replace(/^[\s:–—-]+/, '').trim();
    return { path: pathOf(a.getAttribute('href')), label, question };
  }).filter(Boolean);
}

function readingMinutes(main) {
  const words = (main.textContent || '').trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

/* The strip: every station on one line, this one stamped. */
function routeStrip(route, here) {
  const ol = el('ol');
  route.forEach((s, i) => {
    const current = s.path === here;
    const kids = [el('span', { class: 'guide-route-n', 'aria-hidden': 'true' }, two(i + 1)), el('span', { class: 'guide-route-l' }, s.label)];
    ol.append(el('li', null, el('a', {
      href: s.path, class: 'guide-route-link', title: s.question || null, 'aria-current': current ? 'page' : null,
    }, kids)));
  });
  return el('nav', { class: 'guide-route', 'aria-label': 'The guide, station by station' }, ol);
}

/* The landing's route: each station with its question, printed like a receipt. */
function routeTicket(route) {
  const ol = el('ol');
  route.forEach((s, i) => {
    if (s.path === LANDING) return;
    ol.append(el(
      'li',
      null,
      el('a', { href: s.path, class: 'guide-ticket-link' }, el('span', { class: 'guide-ticket-n', 'aria-hidden': 'true' }, two(i + 1)), el('span', { class: 'guide-ticket-l' }, s.label), el('span', { class: 'guide-ticket-q' }, s.question)),
    ));
  });
  return el(
    'nav',
    { class: 'guide-ticket', 'aria-labelledby': 'guide-ticket-title' },
    el('p', { class: 'guide-ticket-title', id: 'guide-ticket-title' }, 'The route'),
    ol,
  );
}

/* The door: a symptom, handed to the capture finder. */
function door() {
  const input = el('input', {
    id: 'guide-door-q', name: 'q', type: 'search', autocomplete: 'off', placeholder: 'For example: stale search, backlog, uninstall',
  });
  return el(
    'form',
    {
      class: 'guide-door', action: FINDER, method: 'get', role: 'search',
    },
    el('label', { for: input.id }, 'What do you see?'),
    el('div', { class: 'guide-door-row' }, input, el('button', { type: 'submit' }, 'Find the capture')),
  );
}

function nextStation(route, i) {
  const next = route[i + 1];
  const prev = route[i - 1];
  const box = el('div', { class: 'guide-next' });
  if (next) {
    box.append(el(
      'a',
      { href: next.path, class: 'guide-next-link', rel: 'next' },
      el('span', { class: 'guide-next-kicker' }, `Next station · ${two(i + 2)} of ${two(route.length)}`),
      el('span', { class: 'guide-next-label' }, next.label),
      next.question ? el('span', { class: 'guide-next-q' }, next.question) : null,
    ));
  } else {
    box.append(el(
      'a',
      { href: LANDING, class: 'guide-next-link' },
      el('span', { class: 'guide-next-kicker' }, 'End of the route'),
      el('span', { class: 'guide-next-label' }, 'Back to the start'),
    ));
  }
  if (prev) box.append(el('a', { href: prev.path, class: 'guide-prev-link', rel: 'prev' }, `Previous: ${prev.label}`));
  return box;
}

function sourceStamp(commit) {
  const p = el('p', { class: 'guide-source' }, 'Converted from ', el('code', null, 'docs/GUIDE.md'), ' at commit ', el('code', null, commit), '.');
  loadFacts().then((F) => {
    const factsAt = F.meta && F.meta.cqMevCommit;
    if (!factsAt) return;
    const a = el('a', { href: FACTS_PATH }, 'facts file');
    if (factsAt === commit) p.append(' The recipe facts in the ', a, ' come from the same commit.');
    else p.append(' The recipe facts in the ', a, ' come from commit ', el('code', null, factsAt), '.');
  }).catch(() => {});
  return p;
}

async function fillRoute(main, band, endBox) {
  let route = [];
  try {
    route = await guideRoute();
  } catch (e) {
    return; // no route without the nav document; the page reads as before
  }
  const here = pathOf(window.location.href);
  const i = route.findIndex((s) => s.path === here);
  if (i < 0) return;
  const kicker = band.querySelector('.guide-kicker');
  if (kicker) kicker.prepend(`Guide · station ${two(i + 1)} of ${two(route.length)} · `);
  const slot = band.querySelector('.guide-band-route');
  if (here === LANDING) {
    slot.append(routeTicket(route));
    /* the route replaces the landing's own list of pages, outside Canvas */
    const index = main.querySelector('#in-this-guide');
    if (index && !document.documentElement.hasAttribute('quick-edit')) {
      index.closest('.section').classList.add('guide-index-replaced');
    }
  } else {
    const strip = routeStrip(route, here);
    slot.append(strip);
    /* on a narrow screen the strip scrolls: bring this station into it */
    const current = strip.querySelector('[aria-current]');
    if (current && strip.scrollWidth > strip.clientWidth) {
      strip.scrollLeft = Math.max(0, current.offsetLeft - 24);
    }
  }
  endBox.prepend(nextStation(route, i));
}

export default async function decorate(main) {
  ensureIds(main);
  const authoring = document.documentElement.hasAttribute('quick-edit');
  const here = pathOf(window.location.href);
  const landing = here === LANDING;

  /* the band: the h1 and the paragraph after it move in, intact; in Canvas they stay */
  const kicker = el('p', { class: 'guide-kicker' }, `${readingMinutes(main)} min read`);
  const band = el('div', { class: `guide-band${landing ? ' guide-band-landing' : ''}` });
  const text = el('div', { class: 'guide-band-text' }, kicker);
  const h1 = main.querySelector('h1');
  if (h1 && !authoring) {
    const lede = h1.nextElementSibling && h1.nextElementSibling.tagName === 'P' ? h1.nextElementSibling : null;
    const from = h1.closest('.section');
    text.append(h1);
    if (lede) text.append(lede);
    /* a section that held only the title and the lede is now empty */
    if (from && ![...from.children].some((w) => w.childElementCount)) from.remove();
  }
  if (landing) text.append(door());
  band.append(text, el('div', { class: 'guide-band-route' }));
  main.prepend(band);

  const sections = [...main.querySelectorAll(':scope > .section')];
  const h2s = [...main.querySelectorAll('.default-content-wrapper > h2')]
    .filter((h) => h.id !== 'in-this-guide');
  if (h2s.length >= 2 && sections.length) {
    sections[0].before(buildToc(h2s));
    main.classList.add('guide-has-toc');
  }

  /* the end: the next station, then the source stamp. Like every section it stays hidden until
     loadSections reaches it, so the sections above never push it down after it appears. */
  const end = el('div', { class: 'guide-end' });
  const commit = getMetadata('guide-source');
  if (commit) end.append(sourceStamp(commit));
  const endSection = el('div', { class: 'section guide-end-container', 'data-section-status': 'initialized' }, end);
  endSection.style.display = 'none';
  main.append(endSection);
  main.style.setProperty('--guide-rows', String(sections.length));

  /* the route is in the band before the page appears (so the band doesn't grow after it), unless
     the nav document is slow: then it arrives late rather than holding the page */
  await Promise.race([
    fillRoute(main, band, end),
    new Promise((resolve) => { setTimeout(resolve, 1200); }),
  ]);
}
