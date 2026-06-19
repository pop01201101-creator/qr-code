/* ──────────────────────────────────────────────
   api.js — Optional REST API hooks

   Set VITE_API_BASE_URL in your .env file to
   enable server-side persistence alongside
   localStorage. If the env var is absent, all
   functions are no-ops.

   Example server endpoints (Express / Fastify):
   ─────────────────────────────────────────────
   POST   /events                        → create event
   GET    /events                        → list events
   DELETE /events/:id                   → delete event
   POST   /events/:id/attendance        → log check-in
   GET    /events/:id/attendance        → get full list
   DELETE /events/:id/attendance        → clear list
   POST   /events/:id/roster            → upload roster
   GET    /events/:id/roster            → get roster

   Example Express server (Node.js):
   ─────────────────────────────────────────────
   const express = require('express');
   const app = express();
   app.use(express.json());

   const db = {}; // replace with real DB

   app.post('/events', (req, res) => {
     const { name } = req.body;
     db[name] = db[name] || { attendance: [], roster: [] };
     res.json({ ok: true, name });
   });

   app.post('/events/:id/attendance', (req, res) => {
     const { id: eventId } = req.params;
     if (!db[eventId]) return res.status(404).json({ error: 'Not found' });
     const record = { ...req.body, serverTimestamp: Date.now() };
     db[eventId].attendance.unshift(record);
     res.json({ ok: true, record });
   });

   app.get('/events/:id/attendance', (req, res) => {
     res.json(db[req.params.id]?.attendance || []);
   });

   app.post('/events/:id/roster', (req, res) => {
     db[req.params.id] = db[req.params.id] || { attendance: [], roster: [] };
     db[req.params.id].roster = req.body.roster || [];
     res.json({ ok: true, count: db[req.params.id].roster.length });
   });

   app.listen(3001, () => console.log('API running on :3001'));
────────────────────────────────────────────── */

const API_BASE = import.meta.env?.VITE_API_BASE_URL;

async function apiFetch(path, options = {}) {
  if (!API_BASE) return null;
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  } catch (err) {
    console.warn('[API]', err.message);
    return null;
  }
}

export const api = {
  /** Create or register an event on the server */
  async createEvent(name) {
    return apiFetch('/events', { method: 'POST', body: { name } });
  },

  /** Log an attendance check-in */
  async logAttendance(eventId, record) {
    return apiFetch(`/events/${encodeURIComponent(eventId)}/attendance`, {
      method: 'POST',
      body: record,
    });
  },

  /** Fetch server-side attendance (for sync) */
  async fetchAttendance(eventId) {
    return apiFetch(`/events/${encodeURIComponent(eventId)}/attendance`);
  },

  /** Upload a roster to the server */
  async uploadRoster(eventId, roster) {
    return apiFetch(`/events/${encodeURIComponent(eventId)}/roster`, {
      method: 'POST',
      body: { roster },
    });
  },

  /** Fetch roster from server (for sync) */
  async fetchRoster(eventId) {
    return apiFetch(`/events/${encodeURIComponent(eventId)}/roster`);
  },
};
