/* ──────────────────────────────────────────────
   utils/csv.js — CSV export helpers
────────────────────────────────────────────── */

/**
 * Convert an array of objects to a CSV string.
 * Values are quoted and internal quotes are escaped.
 */
export function toCSV(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  return [
    headers.map(escape).join(','),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(',')),
  ].join('\n');
}

/**
 * Trigger a browser download of a CSV file.
 * @param {Array<object>} rows
 * @param {string} filename — e.g. "attendance-2024.csv"
 */
export function downloadCSV(rows, filename) {
  if (!rows.length) return;
  const csv = toCSV(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Format an attendance record for export.
 * Flattens the timestamp into human-readable fields.
 */
export function formatAttendanceForExport(records) {
  return records.map((r) => {
    const d = new Date(r.timestamp);
    return {
      id: r.id,
      name: r.name,
      date: d.toLocaleDateString('en-US'),
      time: d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      source: r.source,
      timestamp_iso: r.timestamp,
    };
  });
}
