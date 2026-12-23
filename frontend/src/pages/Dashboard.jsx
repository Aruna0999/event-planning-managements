import React from 'react';
import { Link } from 'react-router-dom';
import { useData, inr, fmtDate, imgOf } from '../store.jsx';

export default function Dashboard() {
  const { db, user } = useData();
  const admin = user.role === 'admin';
  const title = (id) => db.events.find((e) => e.id === id)?.title || 'Deleted event';
  const confirmed = db.bookings.filter((b) => b.status === 'Confirmed');
  const mine = db.bookings.filter((b) => b.userId === user.id);
  const upcoming = db.events.filter((e) => e.status === 'published').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);

  if (admin) {
    const stats = [
      ['Events', db.events.length], ['Confirmed bookings', confirmed.length],
      ['Revenue', inr(confirmed.reduce((a, b) => a + b.total, 0))], ['Open tasks', db.tasks.filter((t) => t.status !== 'Completed').length],
    ];
    return (<>
      <div className="head"><div><h1>Dashboard</h1><p>Welcome back, {user.name}. Here is what is happening today.</p></div><Link className="btn" to="/events/new">+ New event</Link></div>
      <div className="grid4">{stats.map(([k, v]) => <div className="card stat" key={k}><small>{k}</small><h2>{v}</h2></div>)}</div>
      <div className="grid2">
        <section className="card"><h3>Upcoming events</h3>{upcoming.map((e) => <div className="row" key={e.id}><div><b>{e.title}</b><small>{fmtDate(e.date)} · {e.city}</small></div><Link className="btn small secondary" to={`/events/${e.id}/edit`}>Edit</Link></div>)}</section>
        <section className="card"><h3>Recent bookings</h3>{[...db.bookings].reverse().slice(0, 5).map((b) => <div className="row" key={b.id}><div><b>{title(b.eventId)}</b><small>{db.users.find((u) => u.id === b.userId)?.name} · {b.ref}</small></div><span>{inr(b.total)}</span></div>)}{!db.bookings.length && <p className="muted">No bookings yet.</p>}</section>
      </div>
    </>);
  }
  return (<>
    <div className="head"><div><h1>Hello, {user.name}</h1><p>Discover events and manage your tickets.</p></div><Link className="btn" to="/events">Browse events</Link></div>
    <div className="grid4"><div className="card stat"><small>My bookings</small><h2>{mine.filter((b) => b.status === 'Confirmed').length}</h2></div><div className="card stat"><small>Total spent</small><h2>{inr(mine.filter((b) => b.status === 'Confirmed').reduce((a, b) => a + b.total, 0))}</h2></div></div>
    <h3>Upcoming events</h3>
    <div className="cards">{upcoming.map((e) => <article className="card event" key={e.id}><img src={imgOf(e)} alt={e.title} /><span className="tag">{e.category}</span><h3>{e.title}</h3><small>{fmtDate(e.date)} · {e.city}</small><Link className="btn small" to="/events">View & book</Link></article>)}</div>
  </>);
}
