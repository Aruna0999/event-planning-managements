import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useData, inr, fmtDate, imgOf } from '../store.jsx';
import { RAZORPAY_KEY_ID } from '../razorpay.js';

function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) { resolve(true); return; }
    const sc = document.createElement('script');
    sc.src = 'https://checkout.razorpay.com/v1/checkout.js';
    sc.onload = () => resolve(true);
    sc.onerror = () => resolve(false);
    document.body.appendChild(sc);
  });
}

function Card({ e }) {
  const { user, db, update, nextId, booked } = useData();
  const nav = useNavigate();
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const admin = user.role === 'admin';
  const left = e.capacity - booked(e.id);

  const confirmBooking = (paymentId) => {
    update((d) => {
      const id = nextId(d.bookings);
      d.bookings.push({ id, ref: 'EVT-' + (1000 + id), eventId: e.id, userId: user.id, qty, total: qty * e.price, status: 'Confirmed', date: new Date().toISOString().slice(0, 10), paymentId: paymentId || null });
    });
    nav('/bookings', { state: { notice: 'Booking confirmed for ' + e.title + (paymentId ? '. Payment ID: ' + paymentId : '.') } });
  };

  const book = async () => {
    if (qty > left) { setMsg('Only ' + left + ' tickets left.'); return; }
    if (!(qty * e.price)) { setMsg('This event has no ticket price, so it cannot be booked through Razorpay.'); return; }
    const key = import.meta.env.VITE_RAZORPAY_KEY_ID || RAZORPAY_KEY_ID;
    if (!key) { setMsg('Razorpay key missing. Add VITE_RAZORPAY_KEY_ID to the .env file and restart npm run dev.'); return; }
    setBusy(true); setMsg('');
    const ok = await loadRazorpay();
    if (!ok) { setBusy(false); setMsg('Could not load Razorpay. Check your internet connection.'); return; }
    const rzp = new window.Razorpay({
      key,
      amount: Math.round(qty * e.price * 100), // paise
      currency: 'INR',
      name: 'Event Planning & Management System',
      description: qty + ' x ' + e.title,
      prefill: { name: user.name, email: user.email },
      theme: { color: '#4f46e5' },
      handler: (res) => { setBusy(false); confirmBooking(res.razorpay_payment_id); },
      modal: { ondismiss: () => setBusy(false) },
    });
    rzp.on('payment.failed', (r) => { setBusy(false); setMsg('Payment failed: ' + (r.error?.description || 'please try again.')); });
    rzp.open();
  };
  const remove = () => {
    if (!confirm('Delete "' + e.title + '" and its bookings?')) return;
    update((d) => { d.events = d.events.filter((x) => x.id !== e.id); d.bookings = d.bookings.filter((b) => b.eventId !== e.id); });
  };

  return (
    <article className="card event">
      <img src={imgOf(e)} alt={e.title} />
      <div className="tagrow"><span className="tag">{e.category}</span>{e.status !== 'published' && <span className="tag grey">{e.status}</span>}</div>
      <h3>{e.title}</h3>
      <p className="muted">{e.description}</p>
      <small><b>{fmtDate(e.date)}</b> · {e.time} · {e.venue}, {e.city}</small>
      <div className="price">{e.price ? inr(e.price) : 'Free'} <small>{left} left of {e.capacity}</small></div>
      {admin ? (
        <div className="actions"><Link className="btn small" to={`/events/${e.id}/edit`}>Edit</Link><button className="small danger" onClick={remove}>Delete</button></div>
      ) : e.status === 'published' && left > 0 ? (
        <div className="actions"><input type="number" min="1" max="10" value={qty} onChange={(x) => { setQty(Math.max(1, Math.min(10, Number(x.target.value) || 1))); setMsg(''); }} /><button className="small" disabled={busy || !e.price} onClick={book}>{busy ? 'Processing…' : 'Book & pay ' + inr(qty * e.price)}</button></div>
      ) : <p className="muted">Not available</p>}
      {msg && <div className="error">{msg}</div>}
    </article>
  );
}

export default function Events() {
  const { db, user } = useData();
  const loc = useLocation();
  const [q, setQ] = useState('');
  const admin = user.role === 'admin';
  const list = db.events.filter((e) => (admin || e.status === 'published') && (e.title + e.city + e.category).toLowerCase().includes(q.toLowerCase()));
  return (<>
    <div className="head"><div><h1>Events</h1><p>{admin ? 'Create, edit and manage all events.' : 'Pick an event and book your tickets.'}</p></div>{admin && <Link className="btn" to="/events/new">+ New event</Link>}</div>
    {loc.state?.notice && <div className="success">{loc.state.notice}</div>}
    <input className="search" placeholder="Search by title, city or category…" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="cards">{list.map((e) => <Card e={e} key={e.id} />)}</div>
    {!list.length && <p className="muted">No events found.</p>}
  </>);
}
