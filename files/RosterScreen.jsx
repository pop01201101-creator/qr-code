import { useCallback, useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Store } from '../store';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { batchGenerateQR, generateQRDataURL } from '../utils/qr';
import { downloadQRZip } from '../utils/zip';

export default function RosterScreen({ event, onPickEvent }) {
  const [step, setStep] = useState('upload'); // 'upload' | 'map' | 'ready'
  const [rawData, setRawData] = useState(null);
  const [columns, setColumns] = useState([]);
  const [mapping, setMapping] = useState({ id: '', name: '' });
  const [roster, setRoster] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'present' | 'absent'
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileRef = useRef();
  const toast = useToast();

  // Load saved roster when event changes
  useEffect(() => {
    if (!event) return;
    const saved = Store.getRoster(event);
    if (saved.length) { setRoster(saved); setStep('ready'); }
    else { setRoster([]); setStep('upload'); }
  }, [event]);

  /* ── File parsing ── */
  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(ev.target.result, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws, { defval: '' });
        if (!data.length) { toast('File appears to be empty', 'error'); return; }

        setRawData(data);
        const cols = Object.keys(data[0]);
        setColumns(cols);

        // Auto-guess ID and name columns from common patterns
        const idGuess = cols.find((c) => /^(id|student_?id|emp(loyee)?_?id|code|badge|number|no\.?)$/i.test(c)) || cols[0];
        const nameGuess = cols.find((c) => /^(name|full_?name|student_?name|employee_?name|display_?name)$/i.test(c)) || cols[1] || cols[0];
        setMapping({ id: idGuess, name: nameGuess });
        setStep('map');
      } catch (err) {
        toast('Failed to parse file: ' + err.message, 'error');
      }
    };
    reader.readAsBinaryString(file);
  };

  /* ── Apply column mapping ── */
  const applyMapping = () => {
    if (!mapping.id) { toast('Select an ID column', 'error'); return; }
    if (!rawData) return;

    const mapped = rawData.map((row) => ({
      ...row,
      id: String(row[mapping.id] ?? '').trim(),
      name: String(row[mapping.name] ?? row[mapping.id] ?? '').trim(),
    }));

    // Deduplicate by ID
    const seen = new Set();
    const deduped = [];
    mapped.forEach((r) => {
      if (!seen.has(r.id)) { seen.add(r.id); deduped.push(r); }
    });

    const dupeCount = mapped.length - deduped.length;
    if (dupeCount) toast(`${dupeCount} duplicate IDs removed`, 'warning');

    Store.saveRoster(event, deduped);
    api.uploadRoster(event, deduped).catch(() => {}); // optional sync

    setRoster(deduped);
    setStep('ready');
    toast(`Roster imported: ${deduped.length} entries`, 'success');
  };

  /* ── Bulk QR generation + ZIP download ── */
  const handleDownloadAll = useCallback(async () => {
    if (!roster.length || generating) return;
    setGenerating(true);
    setProgress(0);

    try {
      const results = await batchGenerateQR(roster, (done, total) =>
        setProgress(Math.round((done / total) * 100))
      );
      await downloadQRZip(results, `qr-codes-${event}.zip`);
      toast(`Downloaded ${roster.length} QR codes`, 'success');
    } catch (err) {
      toast('ZIP error: ' + err.message, 'error');
    }

    setGenerating(false);
    setProgress(0);
  }, [roster, event, generating, toast]);

  /* ── Single QR download ── */
  const downloadSingle = async (entry) => {
    try {
      const url = await generateQRDataURL(entry.id);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${entry.id}_${entry.name.replace(/[^a-z0-9]/gi, '_')}.png`;
      a.click();
    } catch (err) {
      toast('Error: ' + err.message, 'error');
    }
  };

  const resetRoster = () => {
    if (!confirm('Clear this roster and start over?')) return;
    Store.saveRoster(event, []);
    setRoster([]); setRawData(null); setColumns([]); setMapping({ id: '', name: '' });
    setStep('upload');
    if (fileRef.current) fileRef.current.value = '';
  };

  // Compute presence stats
  const attendance = Store.getAttendance(event || '');
  const checkedIds = new Set(attendance.map((r) => r.id));

  const filtered = roster.filter((r) => {
    const matchSearch = !search || [r.id, r.name].some((v) => v?.toLowerCase().includes(search.toLowerCase()));
    const matchFilter = filter === 'all'
      || (filter === 'present' && checkedIds.has(r.id))
      || (filter === 'absent' && !checkedIds.has(r.id));
    return matchSearch && matchFilter;
  });

  if (!event) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: '16px', padding: '20px' }}>
      <div style={{ fontSize: '56px' }}>🗂</div>
      <p style={{ color: '#8b90b8', textAlign: 'center' }}>Select an event to manage its roster</p>
      <button onClick={onPickEvent} style={{ background: '#6c63ff', color: '#fff', borderRadius: '12px', padding: '12px 28px', fontWeight: '600' }}>
        Select Event
      </button>
    </div>
  );

  return (
    <div style={{ padding: '16px', maxWidth: '700px', margin: '0 auto', paddingBottom: '90px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
        <button onClick={onPickEvent} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', padding: 0, color: '#6c63ff', fontWeight: '600', fontSize: '15px' }}>
          {event} <span style={{ color: '#5a5f82', fontSize: '11px' }}>▾</span>
        </button>
        {step === 'ready' && (
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={resetRoster} style={{ background: '#2d0a0a', border: '1px solid #7f1d1d', borderRadius: '10px', padding: '8px 14px', color: '#f87171', fontSize: '13px' }}>
              Replace
            </button>
            <button
              onClick={handleDownloadAll}
              disabled={generating}
              style={{
                background: generating ? '#22263a' : 'linear-gradient(135deg,#6c63ff,#4ecdc4)',
                color: '#fff', borderRadius: '10px', padding: '8px 16px',
                fontWeight: '600', fontSize: '13px', opacity: generating ? 0.7 : 1,
              }}
            >
              {generating ? `Generating… ${progress}%` : `↓ ZIP All (${roster.length})`}
            </button>
          </div>
        )}
      </div>

      {/* Progress bar (during generation) */}
      {generating && (
        <div style={{ background: '#22263a', borderRadius: '12px', border: '1px solid #2d3150', padding: '16px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#8b90b8', marginBottom: '8px' }}>
            <span>Generating QR codes…</span>
            <span>{progress}%</span>
          </div>
          <div style={{ height: '6px', background: '#0f1117', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${progress}%`, background: 'linear-gradient(90deg,#6c63ff,#4ecdc4)', transition: 'width .1s', borderRadius: '3px' }} />
          </div>
        </div>
      )}

      {/* ── STEP: UPLOAD ── */}
      {step === 'upload' && (
        <div style={{ textAlign: 'center' }}>
          <div
            style={{ background: '#22263a', border: '2px dashed #2d3150', borderRadius: '20px', padding: '60px 24px', cursor: 'pointer' }}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = '#6c63ff'; }}
            onDragLeave={(e) => { e.currentTarget.style.borderColor = '#2d3150'; }}
            onDrop={(e) => {
              e.preventDefault();
              e.currentTarget.style.borderColor = '#2d3150';
              handleFile({ target: { files: e.dataTransfer.files } });
            }}
          >
            <div style={{ fontSize: '56px', marginBottom: '16px' }}>📂</div>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px', color: '#eef0ff' }}>Upload Roster</h3>
            <p style={{ color: '#8b90b8', marginBottom: '16px', fontSize: '14px' }}>Drag & drop or click to browse</p>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
              {['Excel (.xlsx / .xls)', 'CSV (.csv)'].map((t) => (
                <span key={t} style={{ background: '#1a1d27', border: '1px solid #2d3150', borderRadius: '8px', padding: '4px 12px', fontSize: '12px', color: '#8b90b8' }}>{t}</span>
              ))}
            </div>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} style={{ display: 'none' }} />
          </div>
          <p style={{ color: '#5a5f82', fontSize: '13px', marginTop: '16px' }}>
            Your file must have columns for attendee ID and optionally a display name
          </p>
        </div>
      )}

      {/* ── STEP: COLUMN MAPPING ── */}
      {step === 'map' && rawData && (
        <div>
          <div style={{ background: '#22263a', borderRadius: '14px', border: '1px solid #2d3150', padding: '20px', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '4px', color: '#eef0ff' }}>Map Columns</h3>
            <p style={{ color: '#8b90b8', fontSize: '13px', marginBottom: '20px' }}>Match your spreadsheet columns to the fields below</p>
            {[
              { field: 'id', label: 'ID / Badge Number *', desc: 'Required — used for QR code value and check-in matching' },
              { field: 'name', label: 'Display Name', desc: 'Shown on the attendance list; falls back to ID if unset' },
            ].map(({ field, label, desc }) => (
              <div key={field} style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#eef0ff', marginBottom: '6px' }}>{label}</label>
                <select
                  value={mapping[field]}
                  onChange={(e) => setMapping((m) => ({ ...m, [field]: e.target.value }))}
                  style={{ width: '100%', background: '#0f1117', border: '1px solid #2d3150', borderRadius: '10px', padding: '10px 14px', color: '#eef0ff', fontSize: '14px', outline: 'none' }}
                >
                  <option value="">— Select column —</option>
                  {columns.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <p style={{ fontSize: '12px', color: '#5a5f82', marginTop: '4px' }}>{desc}</p>
              </div>
            ))}
          </div>

          {/* Preview */}
          <div style={{ background: '#1a1d27', borderRadius: '12px', border: '1px solid #2d3150', padding: '16px', marginBottom: '16px', overflowX: 'auto' }}>
            <div style={{ fontSize: '11px', color: '#5a5f82', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '.08em' }}>Preview (first 5 rows)</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr>
                  {columns.slice(0, 6).map((c) => (
                    <th key={c} style={{ textAlign: 'left', padding: '6px 10px', color: '#5a5f82', borderBottom: '1px solid #2d3150', whiteSpace: 'nowrap', fontWeight: '500' }}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rawData.slice(0, 5).map((row, i) => (
                  <tr key={i}>
                    {columns.slice(0, 6).map((c) => (
                      <td key={c} style={{ padding: '6px 10px', borderBottom: '1px solid #0f1117', color: '#8b90b8', whiteSpace: 'nowrap', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {String(row[c] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={() => setStep('upload')} style={{ flex: 1, padding: '12px', borderRadius: '12px', background: '#22263a', border: '1px solid #2d3150', color: '#8b90b8', fontWeight: '500', fontSize: '15px' }}>
              ← Back
            </button>
            <button onClick={applyMapping} style={{ flex: 2, padding: '12px', borderRadius: '12px', background: 'linear-gradient(135deg,#6c63ff,#4ecdc4)', color: '#fff', fontWeight: '700', fontSize: '15px' }}>
              Import {rawData.length} Records →
            </button>
          </div>
        </div>
      )}

      {/* ── STEP: READY ── */}
      {step === 'ready' && (
        <div>
          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '10px', marginBottom: '16px' }}>
            {[
              ['Total', roster.length, '#6c63ff'],
              ['Present', checkedIds.size, '#22c55e'],
              ['Absent', Math.max(0, roster.length - checkedIds.size), '#ef4444'],
            ].map(([label, val, color]) => (
              <div key={label} style={{ background: '#22263a', borderRadius: '12px', border: '1px solid #2d3150', padding: '14px', textAlign: 'center' }}>
                <div style={{ fontSize: '28px', fontWeight: '700', color, lineHeight: 1 }}>{val}</div>
                <div style={{ fontSize: '12px', color: '#5a5f82', marginTop: '4px' }}>{label}</div>
              </div>
            ))}
          </div>

          {/* Search + filter */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search roster…"
              style={{ flex: 1, background: '#22263a', border: '1px solid #2d3150', borderRadius: '10px', padding: '10px 14px', color: '#eef0ff', fontSize: '14px', outline: 'none' }}
            />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              style={{ background: '#22263a', border: '1px solid #2d3150', borderRadius: '10px', padding: '10px 12px', color: '#eef0ff', fontSize: '14px', outline: 'none' }}
            >
              <option value="all">All</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
            </select>
          </div>

          {/* Roster list */}
          <div style={{ background: '#22263a', borderRadius: '14px', border: '1px solid #2d3150', overflow: 'hidden' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#5a5f82' }}>No results</div>
            ) : (
              filtered.slice(0, 150).map((entry, i) => {
                const present = checkedIds.has(entry.id);
                return (
                  <div
                    key={entry.id}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '12px',
                      padding: '12px 16px',
                      borderBottom: i < Math.min(filtered.length, 150) - 1 ? '1px solid #1a1d27' : 'none',
                    }}
                  >
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0, background: present ? '#22c55e' : '#3d4470' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: '500', fontSize: '14px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.name}</div>
                      <div style={{ fontSize: '12px', color: '#5a5f82' }}>{entry.id}</div>
                    </div>
                    <button
                      onClick={() => downloadSingle(entry)}
                      title="Download QR code"
                      style={{ background: '#1a1d27', border: '1px solid #2d3150', borderRadius: '8px', padding: '6px 12px', color: '#8b90b8', fontSize: '12px', flexShrink: 0, cursor: 'pointer' }}
                    >
                      QR ↓
                    </button>
                  </div>
                );
              })
            )}
            {filtered.length > 150 && (
              <div style={{ padding: '12px', textAlign: 'center', color: '#5a5f82', fontSize: '13px', borderTop: '1px solid #1a1d27' }}>
                Showing 150 of {filtered.length} — use search to narrow down
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
