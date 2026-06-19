import { useCallback, useEffect, useState } from 'react';
import { Store } from '../store';
import { useToast } from '../components/Toast';
import { downloadCSV, formatAttendanceForExport } from '../utils/csv';

export default function AttendanceScreen({ event, onPickEvent }) {
  const [attendance, setAttendance] = useState([]);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState('timestamp');
  const [sortDir, setSortDir] = useState('desc');
  const toast = useToast();

  const reload = useCallback(() => {
    setAttendance(Store.getAttendance(event || ''));
  }, [event]);

  // Live-reload every 3 seconds while screen is active
  useEffect(() => {
    reload();
    const iv = setInterval(reload, 3000);
    return () => clearInterval(iv);
  }, [reload]);

  const filtered = attendance.filter((r) => {
    if (!search) return true;
    return [r.name, r.id].some((v) =>
      v?.toLowerCase().includes(search.toLowerCase())
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    let va = a[sortKey] ?? '';
    let vb = b[sortKey] ?? '';
    if (sortDir === 'desc') [va, vb] = [vb, va];
    return String(va).localeCompare(String(vb));
  });

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('asc'); }
  };

  const SortIndicator = ({ k }) => {
    if (sortKey !== k) return <span style={{ color: '#3d4470' }}>⇅</span>;
    return sortDir === 'asc'
      ? <span style={{ color: '#6c63ff' }}>↑</span>
      : <span style={{ color: '#6c63ff' }}>↓</span>;
  };

  const handleExport = () => {
    if (!sorted.length) { toast('Nothing to export', 'warning'); return; }
    downloadCSV(formatAttendanceForExport(sorted), `attendance-${event}.csv`);
    toast(`Exported ${sorted.length} records`, 'success');
  };

  const handleClear = () => {
    if (!confirm(`Clear all attendance for "${event}"? This cannot be undone.`)) return;
    Store.clearAttendance(event);
    setAttendance([]);
    toast('Attendance cleared', 'success');
  };

  if (!event) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: '16px', padding: '20px' }}>
      <div style={{ fontSize: '56px' }}>📋</div>
      <p style={{ color: '#8b90b8', textAlign: 'center' }}>Select an event to view attendance</p>
      <button onClick={onPickEvent} style={{ background: '#6c63ff', color: '#fff', borderRadius: '12px', padding: '12px 28px', fontWeight: '600' }}>
        Select Event
      </button>
    </div>
  );

  return (
    <div style={{ padding: '16px', maxWidth: '700px', margin: '0 auto', paddingBottom: '90px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <button onClick={onPickEvent} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', padding: 0, color: '#6c63ff', fontWeight: '600', fontSize: '15px' }}>
            {event} <span style={{ color: '#5a5f82', fontSize: '11px' }}>▾</span>
          </button>
          <div style={{ fontSize: '13px', color: '#5a5f82', marginTop: '2px' }}>
            {attendance.length} checked in
            {search && ` · ${filtered.length} matching`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={handleExport} style={{ background: '#22263a', border: '1px solid #2d3150', borderRadius: '10px', padding: '8px 14px', color: '#eef0ff', fontSize: '13px', fontWeight: '500' }}>
            ↓ CSV
          </button>
          <button onClick={handleClear} style={{ background: '#2d0a0a', border: '1px solid #7f1d1d', borderRadius: '10px', padding: '8px 14px', color: '#f87171', fontSize: '13px', fontWeight: '500' }}>
            Clear
          </button>
        </div>
      </div>

      {/* Search */}
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name or ID…"
        style={{
          width: '100%', background: '#22263a', border: '1px solid #2d3150',
          borderRadius: '12px', padding: '11px 16px', color: '#eef0ff',
          fontSize: '15px', outline: 'none', marginBottom: '12px',
        }}
      />

      {sorted.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: '40px', marginBottom: '12px' }}>
            {search ? '🔍' : '📭'}
          </div>
          <p style={{ color: '#5a5f82' }}>
            {search ? 'No results match your search' : 'No attendance records yet'}
          </p>
        </div>
      ) : (
        <div style={{ background: '#22263a', borderRadius: '14px', border: '1px solid #2d3150', overflow: 'hidden' }}>
          {/* Column headers */}
          <div style={{
            display: 'grid', gridTemplateColumns: '1fr 1.2fr 1fr 64px',
            padding: '10px 16px', borderBottom: '1px solid #2d3150',
          }}>
            {[['name', 'Name'], ['id', 'ID'], ['timestamp', 'Time']].map(([k, label]) => (
              <button
                key={k}
                onClick={() => toggleSort(k)}
                style={{
                  textAlign: 'left', display: 'flex', alignItems: 'center', gap: '4px',
                  color: '#5a5f82', fontSize: '11px', textTransform: 'uppercase',
                  letterSpacing: '.06em', fontFamily: 'inherit', background: 'none', border: 'none', cursor: 'pointer',
                }}
              >
                {label} <SortIndicator k={k} />
              </button>
            ))}
            <span style={{ fontSize: '11px', color: '#5a5f82', textTransform: 'uppercase', letterSpacing: '.06em' }}>Via</span>
          </div>

          {/* Rows */}
          {sorted.map((r, i) => (
            <div
              key={r.id + r.timestamp}
              style={{
                display: 'grid', gridTemplateColumns: '1fr 1.2fr 1fr 64px',
                padding: '12px 16px', alignItems: 'center', gap: '8px',
                borderBottom: i < sorted.length - 1 ? '1px solid #1a1d27' : 'none',
              }}
            >
              <span style={{ fontWeight: '500', fontSize: '14px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {r.name}
              </span>
              <span style={{ color: '#8b90b8', fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {r.id}
              </span>
              <span style={{ color: '#5a5f82', fontSize: '12px' }}>
                {new Date(r.timestamp).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
              </span>
              <span style={{
                fontSize: '10px', padding: '2px 8px', borderRadius: '6px',
                fontWeight: '600', textTransform: 'uppercase', letterSpacing: '.05em',
                background: r.source === 'manual' ? '#1c1202' : '#052e16',
                color: r.source === 'manual' ? '#fbbf24' : '#4ade80',
                border: `1px solid ${r.source === 'manual' ? '#d97706' : '#16a34a'}`,
                whiteSpace: 'nowrap',
              }}>
                {r.source === 'manual' ? 'manual' : 'scan'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
