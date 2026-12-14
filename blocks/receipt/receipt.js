/*
 * receipt: one insight and what became of it, printed on thermal paper (DIRECTION.md).
 * Authored as a table of up to three columns:
 *   first row   the title | the seal or source line | a tag (optional)
 *   a line      date | stage | text   (an empty date and stage continue the line above)
 *   a total     label | (empty) | value, or two cells   (the last total prints large)
 *   a note      one filled cell
 * The variant names the stamp: cleared, product, prevented or open.
 * Cells keep their authored nodes; this only adds role classes (Canvas edits them in place).
 */
const STAMPS = {
  cleared: 'Cleared',
  product: 'In the product',
  prevented: 'Prevented',
  open: 'Open',
};

const CELL_NAMES = {
  head: ['title', 'seal', 'tag'],
  line: ['date', 'stage', 'text'],
  total: ['label', 'gap', 'value'],
  note: ['note', 'gap', 'gap'],
};

const filled = (cell) => !!cell && (cell.textContent.trim() !== '' || !!cell.querySelector('img'));

function roleOf(index, cells) {
  if (index === 0) return 'head';
  const f = cells.map(filled);
  if (cells.length === 1 || (f[0] && !f.slice(1).some(Boolean))) return 'note';
  if (cells.length === 2 || (f[0] && !f[1] && f[2])) return 'total';
  return 'line';
}

export default function decorate(block) {
  [...block.querySelectorAll(':scope > div')].forEach((row, i) => {
    const cells = [...row.querySelectorAll(':scope > div')];
    const role = roleOf(i, cells);
    row.classList.add(`receipt-${role}`);
    if (role === 'total' && cells.length === 2) {
      cells[0].classList.add('receipt-label');
      cells[1].classList.add('receipt-value');
    } else {
      cells.forEach((c, j) => c.classList.add(`receipt-${CELL_NAMES[role][j] || 'gap'}`));
    }
    if (role === 'line' && !filled(cells[0]) && !filled(cells[1])) row.classList.add('receipt-more');
  });

  const totals = block.querySelectorAll(':scope > .receipt-total');
  if (totals.length) {
    totals[0].classList.add('receipt-first-total');
    totals[totals.length - 1].classList.add('receipt-grand');
  }

  const stamp = Object.keys(STAMPS).find((k) => block.classList.contains(k));
  if (stamp) {
    const p = document.createElement('p');
    p.className = 'receipt-stamp';
    p.textContent = STAMPS[stamp];
    block.append(p);
  }

  /* the one motion: print once, top to bottom, then stamp.
     Never in Canvas, never with reduced motion. */
  if (document.documentElement.hasAttribute('quick-edit')) return;
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  block.classList.add('receipt-will-print');
  let io;
  /* a page that never paints never reports: show the receipt printed, with no motion */
  const fallback = setTimeout(() => {
    block.classList.add('receipt-printed', 'receipt-still');
    io.disconnect();
  }, 1500);
  io = new IntersectionObserver((entries) => {
    clearTimeout(fallback);
    if (!entries.some((e) => e.isIntersecting)) return;
    block.classList.add('receipt-printed');
    io.disconnect();
  }, { threshold: 0.2 });
  /* watch the parent: the clip on the receipt itself would hide it from the observer */
  io.observe(block.parentElement || block);
}
