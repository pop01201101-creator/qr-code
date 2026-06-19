import { useState } from 'react';
import { ToastProvider } from './components/Toast';
import ScanScreen from './screens/ScanScreen';
import AttendanceScreen from './screens/AttendanceScreen';
import RosterScreen from './screens/RosterScreen';
import { Store } from './store';

/* ── Event Selection Modal ── */
function EventModal({ current, onSelect, onClose }) {
  const [events, setEvents] = useState(Store.getEvents());
  const [newName, setNewName] = useState('');

  const create = () => {
    const n = newName.trim();
    if (!n) return;
    Store.saveEvent(n);
    setEvents(Store.getEvents());
    setNewName('');
    onSelect(n);
    onClose();
  };

  const remove = (e, ev) => {
    e.stopPropagation();
    if (!confirm(`Delete "${ev}" and all its data?`)) return;
    Store.deleteEvent(ev);
    setEvents(Store.getEvents());
    if (current === ev) onSelect('');
  };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.75)', zIndex: 500, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#1a1d27', borderRadius: '20px 20px 0 0', border: '1px solid #2d3150', width: '100%', maxWidth: '600px', padding: '24px', maxHeight: '80vh', overflowY: 'auto' }}
      >
        <div style={{ width: '40px', height: '4px', background: '#2d3150', borderRadius: '2px', margin: '0 auto 20px' }} />
        <h2 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '20px', color: '#eef0ff' }}>Events</h2>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && create()}
            placeholder="New event name…"
            autoFocus
            style={{ flex: 1, background: '#22263a', border: '1px solid #2d3150', borderRadius: '10px', padding: '10px 14px', color: '#eef0ff', fontSize: '15px', outline: 'none' }}
          />
          <button onClick={create} style={{ background: '#6c63ff', color: '#fff', borderRadius: '10px', padding: '10px 20px', fontWeight: '600', fontSize: '14px', cursor: 'pointer' }}>
            Create
          </button>
        </div>

        {events.length === 0 && (
          <p style={{ color: '#5a5f82', textAlign: 'center', padding: '24px 0' }}>No events yet. Create one above.</p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {events.map((ev) => (
            <div
              key={ev}
              onClick={() => { onSelect(ev); onClose(); }}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: ev === current ? '#2a2560' : '#22263a',
                border: `1px solid ${ev === current ? '#6c63ff' : '#2d3150'}`,
                borderRadius: '12px', padding: '12px 16px', cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {ev === current && (
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#6c63ff', flexShrink: 0, boxShadow: '0 0 8px #6c63ff' }} />
                )}
                <span style={{ fontWeight: '500', color: '#eef0ff' }}>{ev}</span>
                <span style={{ fontSize: '12px', color: '#5a5f82' }}>
                  {Store.getAttendance(ev).length} checked in
                </span>
              </div>
              <button
                onClick={(e) => remove(e, ev)}
                style={{ color: '#5a5f82', padding: '4px 8px', borderRadius: '6px', fontSize: '13px', cursor: 'pointer', background: 'none', border: 'none' }}
                onMouseEnter={(e) => (e.target.style.color = '#ef4444')}
                onMouseLeave={(e) => (e.target.style.color = '#5a5f82')}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Bottom Navigation ── */
function NavBar({ active, onChange }) {
  const tabs = [
    { id: 'scan', label: 'Scan', icon: '⬛' },
    { id: 'attendance', label: 'Attendance', icon: '📋' },
    { id: 'roster', label: 'Roster & QR', icon: '🗂' },
  ];
  return (
    <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#1a1d27', borderTop: '1px solid #2d3150', display: 'flex', zIndex: 100 }}>
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          style={{
            flex: 1, padding: '12px 8px 16px',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
            borderTop: active === t.id ? '2px solid #6c63ff' : '2px solid transparent',
            color: active === t.id ? '#6c63ff' : '#5a5f82',
            background: 'none', border: 'none',
            borderTopColor: active === t.id ? '#6c63ff' : 'transparent',
            borderTopWidth: '2px', borderTopStyle: 'solid',
            cursor: 'pointer', fontFamily: 'inherit',
          }}
        >
          <span style={{ fontSize: '20px', lineHeight: 1 }}>{t.icon}</span>
          <span style={{ fontSize: '10px', fontWeight: '600', letterSpacing: '.06em', textTransform: 'uppercase' }}>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

/* ── App Root ── */
export default function App() {
  const [screen, setScreen] = useState('scan');
  const [event, setEvent] = useState(() => Store.getEvents()[0] || '');
  const [showModal, setShowModal] = useState(false);

  return (
    <ToastProvider>
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: '#0f1117', color: '#eef0ff', fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>
        {/* App header */}
        <header style={{ background: '#1a1d27', borderBottom: '1px solid #2d3150', padding: '12px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 50 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '28px', height: '28px', background: 'linear-gradient(135deg,#6c63ff,#4ecdc4)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px' }}>📸</div>
            <span style={{ fontWeight: '700', fontSize: '16px', letterSpacing: '-.01em' }}>QR Attendance</span>
          </div>
          <button
            onClick={() => setShowModal(true)}
            style={{ background: '#22263a', border: '1px solid #2d3150', borderRadius: '10px', padding: '6px 14px', fontSize: '13px', fontWeight: '500', color: event ? '#eef0ff' : '#6c63ff', display: 'flex', alignItems: 'center', gap: '6px', maxWidth: '200px', overflow: 'hidden', cursor: 'pointer' }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {event || 'No event selected'}
            </span>
            <span style={{ flexShrink: 0, color: '#5a5f82' }}>▾</span>
          </button>
        </header>

        {/* Screen content */}
        <main style={{ flex: 1 }}>
          {screen === 'scan' && <ScanScreen event={event} onPickEvent={() => setShowModal(true)} />}
          {screen === 'attendance' && <AttendanceScreen event={event} onPickEvent={() => setShowModal(true)} />}
          {screen === 'roster' && <RosterScreen event={event} onPickEvent={() => setShowModal(true)} />}
        </main>

        <NavBar active={screen} onChange={setScreen} />

        {showModal && (
          <EventModal current={event} onSelect={setEvent} onClose={() => setShowModal(false)} />
        )}
      </div>
    </ToastProvider>
  );
}
