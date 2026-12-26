const $ = (id) => document.getElementById(id);
const rows = JSON.parse($('records').textContent);
const months = [...new Set(rows.map((r) => r.month))];
const label = (m) => new Date(m + '-15').toLocaleString('en-US', { month: 'short' });
for (const d of new Set(rows.map((r) => r.department))) $('dept').add(new Option(d, d));
for (const m of months) $('month').add(new Option(label(m) + ' 2025', m));
$('month').value = months.at(-1);
const selected = () =>
  rows.filter(
    (r) => (!$('dept').value || r.department === $('dept').value) && r.month <= $('month').value,
  );
const signed = (n) => (n > 0 ? '+' + n : String(n));
const pct = (n) => (n == null ? '—' : n.toFixed(2) + '%');

function summarize(group) {
  const totals = {};
  for (const key of [
    'opening',
    'closing',
    'fte',
    'hires',
    'separations',
    'inbound',
    'outbound',
    'difference',
  ])
    totals[key] = group.reduce((n, r) => n + r[key], 0);
  totals.turnover_pct =
    totals.opening + totals.closing
      ? (200 * totals.separations) / (totals.opening + totals.closing)
      : null;
  return totals;
}

function plot(series) {
  const metric = $('measure').value;
  const values = series.map((r) => r[metric]);
  const valid = values.filter((v) => v != null);
  const low = Math.max(0, Math.floor(Math.min(...valid, valid[0] ?? 0)) - 1);
  const step = Math.max(1, Math.ceil((Math.max(...valid, low) - low + 1) / 4));
  const x = (i) => 43 + i * 51.5;
  const y = (v) => 179 - ((v - low) / step) * 39;
  let svg =
    '<svg viewBox="0 0 640 211" role="img" aria-label="Monthly trend"><g font-family="Arial" font-size="12" fill="#597183">';
  for (let i = 0; i <= 4; i++) {
    const v = low + step * i;
    svg += `<path d="M40 ${y(v)}H624" stroke="#e1e9ed"/><text x="30" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  }
  months.forEach(
    (m, i) => (svg += `<text x="${x(i)}" y="201" text-anchor="middle">${label(m)}</text>`),
  );
  values.forEach((v, i) => {
    if (v == null) return;
    const prev = values[i - 1];
    if (prev != null)
      svg += `<path d="M${x(i - 1)} ${y(prev)}L${x(i)} ${y(v)}V179H${x(i - 1)}Z" fill="#e1f5f2"/><path d="M${x(i - 1)} ${y(prev)}L${x(i)} ${y(v)}" stroke="#078477" stroke-width="3"/>`;
  });
  values.forEach((v, i) => {
    if (v == null) return;
    const n = +v.toFixed(2);
    svg += `<circle cx="${x(i)}" cy="${y(v)}" r="4" stroke="white" stroke-width="1.5" fill="#078477"><title>${label(months[i])} · ${n}</title></circle><text x="${x(i)}" y="${y(v) - 10}" fill="#164e54" text-anchor="middle">${n}</text>`;
  });
  $('chart').innerHTML = svg + '</g></svg>';
}

function render() {
  const data = selected();
  const period = $('month').value;
  const current = data.filter((r) => r.month === period);
  const history = months
    .filter((m) => m <= period)
    .map((m) => summarize(data.filter((r) => r.month === m)));
  const s = history.at(-1);
  const change = s.closing - s.opening;
  const cards = [
    ['Headcount', s.closing, signed(change) + ' vs. prior month'],
    ['Full-time equivalents', s.fte.toFixed(2), 'Month-end FTE'],
    ['Hires', s.hires, 'New to university'],
    ['Separations', s.separations, 'Left university'],
    ['Turnover', pct(s.turnover_pct), 'Monthly rate'],
  ];
  $('cards').innerHTML = cards
    .map(([k, v, n]) => `<div class="card">${k}<strong>${v}</strong><small>${n}</small></div>`)
    .join('');
  $('bridge').innerHTML = [
    ['Opening', s.opening],
    ['Hires', signed(s.hires)],
    ['Separations', signed(-s.separations)],
    ['Transfers in', signed(s.inbound)],
    ['Transfers out', signed(-s.outbound)],
    ['Closing', s.closing],
  ]
    .map(([k, v]) => `<div>${k}<b>${v}</b></div>`)
    .join('');
  $('title').textContent = label(period) + ' 2025 · Department detail';
  $('status').textContent =
    data.filter((r) => !r.difference).length + ' of ' + data.length + ' reports balanced';
  const tbody = document.querySelector('tbody');
  tbody.replaceChildren();
  for (const r of current) {
    const row = tbody.insertRow();
    for (const v of [
      r.department,
      r.opening,
      r.hires,
      r.separations,
      r.inbound,
      r.outbound,
      r.closing,
      r.fte.toFixed(2),
      pct(r.turnover_pct),
      r.difference,
    ])
      row.insertCell().textContent = v;
  }
  plot(history);
}

$('export').onclick = () => {
  const data = selected(),
    keys = Object.keys(data[0]);
  const quote = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const lines = [keys.join(','), ...data.map((r) => keys.map((k) => quote(r[k])).join(','))];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
  a.download = 'workforce-' + $('month').value + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
for (const id of ['dept', 'month', 'measure']) $(id).onchange = render;
render();
