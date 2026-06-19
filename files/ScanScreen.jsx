import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Store } from '../store';
import { api } from '../api';
import { useToast } from '../components/Toast';

export default function ScanScreen({ event, onPickEvent }) {
  const [scanning, setScanning] = useState(false);
  const [manualId, setManualId] = useState('');
  const [recentScans, setRecentScans] = useState([]);
  const scannerRef = useRef(null);
  const toast = useToast();

  /** Record an attendance entry. Returns true on success. */
  const logEntry = useCallback(
    (rawId, source = 'scan') => {
      if (!event) {
        toast('Select an event first', 'warning');
        return false;
      }

      const id = rawId.trim();
      if (!id) return false;

      // Duplicate detection
      if (Store.isDuplicate(event, id)) {
        toast(`Already checked in: ${id}`, 'warning');
        return false;
      }

      // Roster lookup for display name
      const rosterEntry = Store.lookupRosterEntry(event, id);
      const name = rosterEntry
        ? rosterEntry.name || rosterEntry.Name || id
        : id;

      const record = { id, name, timestamp: new Date().toISOString(), source };
      Store.addAttendance(event, record);

      // Optional server sync (fire-and-forget)
      api.logAttendance(event, record).catch(() => {});

      setRecentScans((s) => [record, ...s].slice(0, 5));
      toast(`Checked in: ${name}`, 'success');
      return true;
    },
    [event, toast]
  );

  /** Start the html5-qrcode scanner */
  const startScanner = useCallback(() => {
    if (!event) {
      toast('Select an event first', 'warning');
      return;
    }
    setScanning(true);

    requestAnimationFrame(() => {
      const scanner = new Html5Qrcode('qr-reader');
      scannerRef.current = scanner;

      scanner
        .start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decoded) => logEntry(decoded.trim()),
          () => {} // suppress per-frame errors
        )
        .catch((err) => {
          toast('Camera error: ' + (err?.message || String(err)), 'error');
          setScanning(false);
          scannerRef.current = null;
        });
    });
  }, [event, logEntry, toast]);

  /** Stop the scanner */
  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch {}
      scannerRef.current = null;
    }
    setScanning(false);
  }, []);

  // Clean up on unmount
  useEffect(() => () => { stopScanner(); }, [stopScanner]);

  const handleManualEntry = () => {
    if (logEntry(manualId, 'manual')) setManualId('');
  };

  const todayCount = Store.getAttendance(event || '').filter((r) => {
    const d = new Date(r.timestamp);
    const t = new Date();
    return (
      d.getFullYear() === t.getFullYear() &&
      d.getMonth() === t.getMonth() &&
      d.getDate() === t.getDate()
    );
  }).length;

  return (
    <div style={{ padding: '16px', maxWidth: '600px', margin: '0 auto', paddingBottom: '90px' }}>
      {/* Event + counter header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <div style={{ fontSize: '11px', color: '#5a5f82', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '4px' }}>Event</div>
          <button onClick={onPickEvent} style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            background: '#22263a', border: '1px solid #2d3150',
            borderRadius: '10px', padding: '8px 14px',
            color: '#eef0ff', fontWeight: '600', fontSize: '15px',
          }}>
            {event || <span style={{ color: '#5a5f82' }}>Select event…</span>}
            <span style={{ color: '#5a5f82', fontSize: '11px' }}>▾</span>
          </button>
        </div>
        {event && (
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '32px', fontWeight: '700', color: '#6c63ff', lineHeight: 1 }}>{todayCount}</div>
            <div style={{ fontSize: '11px', color: '#5a5f82' }}>today</div>
          </div>
        )}
      </div>

      {/* Camera viewport */}
      <div style={{
        position: 'relative', background: '#22263a',
        borderRadius: '20px', border: '1px solid #2d3150',
        overflow: 'hidden', marginBottom: '16px', minHeight: '300px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <div id="qr-reader" style={{ width: '100%', display: scanning ? 'block' : 'none' }} />
        {!scanning && (
          <div style={{ textAlign: 'center', padding: '40px 20px' }}>
            <div style={{ fontSize: '64px', marginBottom: '16px', lineHeight: 1 }}>📷</div>
            <p style={{ color: '#8b90b8', fontSize: '15px', marginBottom: '8px' }}>Point camera at a QR code</p>
            <p style={{ color: '#5a5f82', fontSize: '13px' }}>Works with any QR code containing an attendee ID</p>
          </div>
        )}
      </div>

      {/* Start / Stop button */}
      <button
        onClick={scanning ? stopScanner : startScanner}
        style={{
          width: '100%', padding: '16px', borderRadius: '14px',
          fontWeight: '700', fontSize: '16px', marginBottom: '16px',
          background: scanning ? 'transparent' : 'linear-gradient(135deg,#6c63ff,#4ecdc4)',
          border: scanning ? '2px solid #ef4444' : 'none',
          color: scanning ? '#ef4444' : '#fff',
          letterSpacing: '.02em',
        }}
      >
        {scanning ? '⏹  Stop Camera' : '▶  Start Camera Scan'}
      </button>

      {/* Manual entry */}
      <div style={{ background: '#22263a', borderRadius: '14px', border: '1px solid #2d3150', padding: '16px', marginBottom: '16px' }}>
        <div style={{ fontSize: '11px', color: '#5a5f82', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '.08em' }}>
          Manual Entry Fallback
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            value={manualId}
            onChange={(e) => setManualId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleManualEntry()}
            placeholder="Type or paste attendee ID…"
            style={{
              flex: 1, background: '#0f1117', border: '1px solid #2d3150',
              borderRadius: '10px', padding: '10px 14px',
              color: '#eef0ff', fontSize: '15px', outline: 'none',
            }}
          />
          <button
            onClick={handleManualEntry}
            style={{
              background: '#6c63ff', color: '#fff',
              borderRadius: '10px', padding: '10px 20px',
              fontWeight: '600', fontSize: '14px', whiteSpace: 'nowrap',
            }}
          >
            Check In
          </button>
        </div>
      </div>

      {/* Recent scans feed */}
      {recentScans.length > 0 && (
        <div style={{ background: '#22263a', borderRadius: '14px', border: '1px solid #2d3150', padding: '16px' }}>
          <div style={{ fontSize: '11px', color: '#5a5f82', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '.08em' }}>
            Recent Scans
          </div>
          {recentScans.map((r, i) => (
            <div
              key={r.id + r.timestamp}
              style={{
                display: 'flex', alignItems: 'center', gap: '12px',
                padding: '8px 0',
                borderBottom: i < recentScans.length - 1 ? '1px solid #1a1d27' : 'none',
              }}
            >
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#22c55e', flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: '500', fontSize: '14px' }}>{r.name}</div>
                {r.id !== r.name && (
                  <div style={{ fontSize: '12px', color: '#5a5f82' }}>{r.id}</div>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                <span style={{ fontSize: '12px', color: '#5a5f82' }}>
                  {new Date(r.timestamp).toLocaleTimeString()}
                </span>
                {r.source === 'manual' && (
                  <span style={{ fontSize: '10px', color: '#d97706', background: '#1c1202', border: '1px solid #d97706', borderRadius: '4px', padding: '1px 5px' }}>
                    manual
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
