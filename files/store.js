/* ──────────────────────────────────────────────
   store.js — localStorage persistence layer
   All data is keyed by event name so events
   never bleed into each other.
────────────────────────────────────────────── */

const PREFIX = 'qra_';

export const Store = {
  /* ── Events ── */
  getEvents() {
    try {
      return JSON.parse(localStorage.getItem(`${PREFIX}events`) || '[]');
    } catch {
      return [];
    }
  },

  saveEvent(name) {
    const events = this.getEvents();
    if (!events.includes(name)) {
      events.unshift(name);
      localStorage.setItem(`${PREFIX}events`, JSON.stringify(events));
    }
  },

  deleteEvent(name) {
    const events = this.getEvents().filter((e) => e !== name);
    localStorage.setItem(`${PREFIX}events`, JSON.stringify(events));
    localStorage.removeItem(`${PREFIX}attendance_${name}`);
    localStorage.removeItem(`${PREFIX}roster_${name}`);
  },

  /* ── Attendance ── */
  getAttendance(event) {
    try {
      return JSON.parse(localStorage.getItem(`${PREFIX}attendance_${event}`) || '[]');
    } catch {
      return [];
    }
  },

  addAttendance(event, record) {
    const list = this.getAttendance(event);
    list.unshift(record);
    localStorage.setItem(`${PREFIX}attendance_${event}`, JSON.stringify(list));
  },

  clearAttendance(event) {
    localStorage.removeItem(`${PREFIX}attendance_${event}`);
  },

  isDuplicate(event, id) {
    return this.getAttendance(event).some((r) => r.id === id);
  },

  /* ── Roster ── */
  getRoster(event) {
    try {
      return JSON.parse(localStorage.getItem(`${PREFIX}roster_${event}`) || '[]');
    } catch {
      return [];
    }
  },

  saveRoster(event, roster) {
    localStorage.setItem(`${PREFIX}roster_${event}`, JSON.stringify(roster));
  },

  lookupRosterEntry(event, id) {
    return this.getRoster(event).find((r) => String(r.id) === String(id)) || null;
  },
};
