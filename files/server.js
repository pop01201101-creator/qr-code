/**
 * server.js — Example Express API server
 *
 * This is a minimal reference implementation showing how to back
 * the QR Attendance app with a real server. Replace the in-memory
 * `db` object with PostgreSQL, SQLite, MongoDB, etc.
 *
 * Run: node server.js
 * Requires: npm install express cors
 */

const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

/* ── In-memory store (replace with a real DB) ── */
const db = {
  events: {},
};

function getEvent(id) {
  if (!db.events[id]) {
    db.events[id] = { name: id, attendance: [], roster: [], createdAt: new Date().toISOString() };
  }
  return db.events[id];
}

/* ── Event endpoints ── */

// POST /events — create a new event
app.post('/events', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const ev = getEvent(name);
  res.json({ ok: true, name: ev.name });
});

// GET /events — list all events
app.get('/events', (req, res) => {
  const list = Object.values(db.events).map((e) => ({
    name: e.name,
    attendanceCount: e.attendance.length,
    rosterCount: e.roster.length,
    createdAt: e.createdAt,
  }));
  res.json(list);
});

// DELETE /events/:id — delete an event and all its data
app.delete('/events/:id', (req, res) => {
  delete db.events[req.params.id];
  res.json({ ok: true });
});

/* ── Attendance endpoints ── */

// POST /events/:id/attendance — log a check-in
app.post('/events/:id/attendance', (req, res) => {
  const ev = getEvent(req.params.id);
  const { id, name, timestamp, source } = req.body;
  if (!id) return res.status(400).json({ error: 'id is required' });

  // Duplicate check
  const dup = ev.attendance.find((r) => r.id === id);
  if (dup) return res.status(409).json({ error: 'Already checked in', record: dup });

  const record = { id, name: name || id, timestamp: timestamp || new Date().toISOString(), source: source || 'scan' };
  ev.attendance.unshift(record);
  res.json({ ok: true, record });
});

// GET /events/:id/attendance — retrieve attendance list
app.get('/events/:id/attendance', (req, res) => {
  const ev = getEvent(req.params.id);
  res.json(ev.attendance);
});

// DELETE /events/:id/attendance — clear attendance
app.delete('/events/:id/attendance', (req, res) => {
  getEvent(req.params.id).attendance = [];
  res.json({ ok: true });
});

/* ── Roster endpoints ── */

// POST /events/:id/roster — upload / replace roster
app.post('/events/:id/roster', (req, res) => {
  const { roster } = req.body;
  if (!Array.isArray(roster)) return res.status(400).json({ error: 'roster must be an array' });
  getEvent(req.params.id).roster = roster;
  res.json({ ok: true, count: roster.length });
});

// GET /events/:id/roster — get roster
app.get('/events/:id/roster', (req, res) => {
  res.json(getEvent(req.params.id).roster);
});

/* ── Start ── */
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`QR Attendance API running on http://localhost:${PORT}`);
  console.log('Set VITE_API_BASE_URL=http://localhost:3001 in your .env to enable sync');
});
