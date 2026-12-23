import React, { createContext, useContext, useState, useCallback } from 'react';
import { pictureFor } from './gallery.js';

const KEY = 'eventora_v4_data';

export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
export const fmtDate = (d) => (d ? new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const imgOf = pictureFor;

const ev = (id, title, category, description, date, time, venue, city, capacity, price, image) =>
  ({ id, title, category, description, date, time, venue, city, capacity, price, image, status: 'published' });

const seed = () => ({
  sessionId: null,
  users: [
    { id: 1, name: 'Admin', email: 'admin@eventora.com', password: 'admin123', role: 'admin' },
    { id: 2, name: 'Demo User', email: 'user@eventora.com', password: 'user123', role: 'user' },
  ],
  events: [
    ev(1, 'Tech Innovation Conference 2027', 'Conference', 'A full-day conference with keynotes, live demos and networking for developers and founders.', '2027-01-24', '09:30', 'HICC Convention Centre', 'Hyderabad', 500, 1499, 'conference'),
    ev(2, 'Royal Wedding Expo', 'Wedding', 'Meet top planners, decorators, photographers and caterers under one roof.', '2027-02-07', '11:00', 'Palace Grounds', 'Bengaluru', 800, 299, 'wedding'),
    ev(3, 'Sunset Live Music Concert', 'Concert', 'An open-air evening of live bands, food stalls and a spectacular light show.', '2027-02-20', '18:00', 'Beach Road Arena', 'Visakhapatnam', 2000, 999, 'concert'),
    ev(4, 'Corporate Annual Gala Night', 'Corporate', 'An elegant dinner and awards evening celebrating the year’s achievements.', '2027-03-06', '19:30', 'The Grand Ballroom', 'Chennai', 300, 2499, 'gala'),
    ev(5, 'Startup Pitch Summit', 'Conference', 'Twenty early-stage startups pitch to investors, followed by mentoring and networking.', '2027-03-19', '10:00', 'T-Hub Auditorium', 'Hyderabad', 250, 499, 'startup'),
    ev(6, 'Spring Cultural Festival', 'Festival', 'Dance, music, crafts and street food celebrating regional culture.', '2027-04-03', '16:00', 'City Central Park', 'Vijayawada', 1500, 199, 'festival'),
  ],
  bookings: [
    { id: 1, ref: 'EVT-1001', eventId: 1, userId: 2, qty: 2, total: 2998, status: 'Confirmed', date: '2026-12-10' },
    { id: 2, ref: 'EVT-1002', eventId: 3, userId: 2, qty: 3, total: 2997, status: 'Confirmed', date: '2026-12-14' },
  ],
  tasks: [
    { id: 1, title: 'Confirm venue for Tech Conference', description: 'Sign agreement with HICC.', due: '2027-01-05', priority: 'High', status: 'In Progress' },
    { id: 2, title: 'Book sound and lighting vendor', description: 'Concert on 20 Feb.', due: '2027-01-30', priority: 'Medium', status: 'Pending' },
    { id: 3, title: 'Send invitations for Gala Night', description: '', due: '2026-12-28', priority: 'Low', status: 'Completed' },
  ],
});

function load() {
  // Always start signed out so the login page opens first; saved data is kept.
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.events && s.users) { s.sessionId = null; return s; } } catch { /* ignore */ }
  return seed();
}

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);

export function DataProvider({ children }) {
  const [db, setDb] = useState(load);
  const update = useCallback((fn) => setDb((prev) => {
    const n = JSON.parse(JSON.stringify(prev));
    fn(n);
    try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* ignore */ }
    return n;
  }), []);

  const user = db.users.find((u) => u.id === db.sessionId) || null;
  const nextId = (list) => list.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  const booked = (eventId) => db.bookings.filter((b) => b.eventId === eventId && b.status === 'Confirmed').reduce((a, b) => a + b.qty, 0);

  const login = (email, password, role) => {
    const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password && x.role === role);
    if (!u) return `Invalid email or password for ${role} login.`;
    update((d) => { d.sessionId = u.id; });
    return null;
  };
  const hasAccount = (email) => db.users.some((x) => x.email.toLowerCase() === email.trim().toLowerCase());
  const resetPassword = (email, password) => {
    if (!hasAccount(email)) return 'No account found with this email.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    update((d) => { d.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase()).password = password; });
    return null;
  };
  const register = (name, email, password, role = 'user') => {
    if (db.users.some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) return 'This email is already registered.';
    // Registering only creates the account - the person then signs in separately.
    update((d) => { const id = nextId(d.users); d.users.push({ id, name: name.trim(), email: email.trim(), password, role }); d.sessionId = null; });
    return null;
  };
  const logout = () => update((d) => { d.sessionId = null; });
  const resetData = () => { localStorage.removeItem(KEY); setDb(seed()); };

  return <Ctx.Provider value={{ db, user, update, nextId, booked, login, hasAccount, resetPassword, register, logout, resetData }}>{children}</Ctx.Provider>;
}
