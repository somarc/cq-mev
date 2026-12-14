/*
 * rail: the order rail. Every insight hangs here as a ticket until it has an impact (DIRECTION.md).
 * Authored as a table, one row per ticket:
 *   number | case (a link to its receipt) | what happened | i2i time | status
 * Status is cleared, prevented, in the product or open. The rail counts its own tickets,
 * so the i2i rate it prints cannot drift from the tickets it shows.
 * Cells keep their authored nodes; this only adds role classes and a generated tally.
 */
const STATUSES = ['cleared', 'prevented', 'product', 'open'];
const CELLS = ['no', 'case', 'detail', 'time', 'status'];

function statusOf(cell) {
  const t = cell ? cell.textContent.trim().toLowerCase() : '';
  return STATUSES.find((s) => t.includes(s)) || 'open';
}

export default function decorate(block) {
  const tickets = [...block.querySelectorAll(':scope > div')];
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));

  tickets.forEach((row) => {
    const cells = [...row.querySelectorAll(':scope > div')];
    cells.forEach((c, i) => c.classList.add(`rail-${CELLS[i] || 'extra'}`));
    const status = statusOf(cells[4]);
    counts[status] += 1;
    row.classList.add('rail-ticket', `is-${status}`);
    if (row.querySelector('.rail-case a[href]')) row.classList.add('has-link');
  });

  if (!tickets.length) return;
  const reached = counts.cleared + counts.prevented + counts.product;
  const tally = document.createElement('p');
  tally.className = 'rail-tally';
  const parts = [
    `${tickets.length} receipts`,
    `${reached} of ${tickets.length} reached an impact`,
    `${counts.cleared} cleared`,
    `${counts.prevented} prevented`,
    `${counts.product} in the product`,
    `${counts.open} open`,
  ];
  parts.forEach((t, i) => {
    if (i) {
      const sep = document.createElement('span');
      sep.className = 'rail-sep';
      sep.textContent = ', ';
      tally.append(sep);
    }
    const span = document.createElement('span');
    if (i === 1) span.className = 'rail-rate';
    span.textContent = t;
    tally.append(span);
  });
  block.prepend(tally);
}
