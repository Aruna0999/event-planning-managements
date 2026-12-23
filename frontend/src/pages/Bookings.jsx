import React from 'react';
import { useLocation } from 'react-router-dom';
import { useData, inr, fmtDate } from '../store.jsx';

export default function Bookings() {
  const { db, user, update } = useData();
  const loc = useLocation();
  const admin = user.role === 'admin';
  const list = [...db.bookings].filter((b) => admin || b.userId === user.id).reverse();
  const cancel = (id) => { if (confirm('Cancel this booking?')) update((d) => { d.bookings.find((b) => b.id === id).status = 'Cancelled'; }); };
  return (<>
    <div className="head"><div><h1>{admin ? 'All bookings' : 'My bookings'}</h1><p>{list.length} booking(s)</p></div></div>
    {loc.state?.notice && <div className="success">{loc.state.notice}</div>}
    <div className="card tablewrap"><table>
      <thead><tr><th>Ref</th><th>Event</th>{admin && <th>Customer</th>}<th>Date</th><th>Tickets</th><th>Total</th><th>Status</th><th /></tr></thead>
      <tbody>{list.map((b) => {
        const e = db.events.find((x) => x.id === b.eventId);
        return <tr key={b.id}><td>{b.ref}</td><td>{e?.title || 'Deleted event'}</td>{admin && <td>{db.users.find((u) => u.id === b.userId)?.name}</td>}<td>{fmtDate(e?.date)}</td><td>{b.qty}</td><td>{inr(b.total)}</td><td><span className={'pill ' + b.status.toLowerCase()}>{b.status}</span></td><td>{b.status === 'Confirmed' && <button className="small danger" onClick={() => cancel(b.id)}>Cancel</button>}</td></tr>;
      })}</tbody>
    </table>{!list.length && <p className="muted">No bookings yet.</p>}</div>
  </>);
}
