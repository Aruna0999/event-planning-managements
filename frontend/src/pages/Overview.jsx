import React from 'react';
import { useData, inr } from '../store.jsx';

function Bars({ rows, fmt = (v) => v }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return <div>{rows.map(([label, v]) => <div className="bar" key={label}><span className="barlabel">{label}</span><div className="bartrack"><i style={{ width: (v / max) * 100 + '%' }} /></div><b>{fmt(v)}</b></div>)}</div>;
}

export default function Overview() {
  const { db, booked, resetData } = useData();
  const ok = db.bookings.filter((b) => b.status === 'Confirmed');
  const revenue = ok.reduce((a, b) => a + b.total, 0);
  const tickets = ok.reduce((a, b) => a + b.qty, 0);
  const cap = db.events.reduce((a, e) => a + e.capacity, 0);
  const perEvent = db.events.map((e) => [e.title, booked(e.id)]);
  const perCat = Object.entries(ok.reduce((m, b) => { const c = db.events.find((e) => e.id === b.eventId)?.category || 'Other'; m[c] = (m[c] || 0) + b.total; return m; }, {}));
  const tasks = ['Pending', 'In Progress', 'Completed'].map((s) => [s, db.tasks.filter((t) => t.status === s).length]);
  const kpis = [['Total revenue', inr(revenue)], ['Tickets sold', tickets], ['Seat fill rate', cap ? ((tickets * 100) / cap).toFixed(1) + '%' : '0%'], ['Registered users', db.users.filter((u) => u.role === 'user').length], ['Cancelled bookings', db.bookings.length - ok.length]];
  return (<>
    <div className="head"><div><h1>Overview</h1><p>A summary of events, sales and planning progress.</p></div></div>
    <div className="grid4">{kpis.map(([k, v]) => <div className="card stat" key={k}><small>{k}</small><h2>{v}</h2></div>)}</div>
    <div className="grid2">
      <section className="card"><h3>Tickets sold per event</h3><Bars rows={perEvent} /></section>
      <section className="card"><h3>Revenue by category</h3>{perCat.length ? <Bars rows={perCat} fmt={inr} /> : <p className="muted">No revenue yet.</p>}</section>
      <section className="card"><h3>Tasks by status</h3><Bars rows={tasks} /></section>
      <section className="card"><h3>Sample data</h3><p className="muted">Everything is stored in this browser. Reset restores the 6 sample events, sample bookings and tasks.</p><button className="danger" onClick={() => { if (confirm('Reset all data to the original demo data?')) resetData(); }}>Reset demo data</button></section>
    </div>
  </>);
}
