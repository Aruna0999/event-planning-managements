import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useData, imgOf } from '../store.jsx';
import { GALLERY } from '../gallery.js';

const BLANK = { title: '', category: 'Conference', description: '', date: '', time: '10:00', venue: '', city: '', capacity: 100, price: 0, image: '', status: 'published' };

export default function EventEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const { db, update, nextId } = useData();
  const isNew = !id;
  const existing = isNew ? null : db.events.find((e) => e.id === Number(id));
  const [f, setF] = useState(() => (existing ? { ...existing } : BLANK));
  if (!isNew && !existing) return <div className="card"><h2>Event not found</h2><Link className="btn" to="/events">Back to events</Link></div>;

  const [imgErr, setImgErr] = useState('');
  const onFile = (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setImgErr('Please choose an image file (JPG, PNG, WEBP...).'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 900 / img.width);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        setF((p) => ({ ...p, image: c.toDataURL('image/jpeg', 0.82) }));
        setImgErr('');
      };
      img.onerror = () => setImgErr('Could not read this image.');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = (e) => {
    e.preventDefault();
    const clean = { ...f, capacity: Number(f.capacity), price: Number(f.price) };
    update((d) => {
      if (isNew) d.events.push({ ...clean, id: nextId(d.events) });
      else d.events[d.events.findIndex((x) => x.id === existing.id)] = clean;
    });
    nav('/events', { state: { notice: isNew ? 'Event created and saved.' : 'Event changes saved successfully.' } });
  };

  return (<>
    <div className="head"><div><h1>{isNew ? 'Create event' : 'Edit event'}</h1><p>{isNew ? 'Fill in the details and publish.' : f.title}</p></div><Link className="btn secondary" to="/events">Back</Link></div>
    <form className="card formgrid" onSubmit={save}>
      <img className="preview wide" src={imgOf(f)} alt="Preview" />
      <label>Event title<input required value={f.title} onChange={set('title')} /></label>
      <label>Category<select value={f.category} onChange={set('category')}>{['Conference', 'Wedding', 'Corporate', 'Concert', 'Festival', 'Birthday', 'Other'].map((c) => <option key={c}>{c}</option>)}</select></label>
      <label>Date<input type="date" required value={f.date} onChange={set('date')} /></label>
      <label>Time<input type="time" required value={f.time} onChange={set('time')} /></label>
      <label>Venue<input required value={f.venue} onChange={set('venue')} /></label>
      <label>City<input required value={f.city} onChange={set('city')} /></label>
      <label>Capacity<input type="number" min="1" required value={f.capacity} onChange={set('capacity')} /></label>
      <label>Ticket price (₹)<input type="number" min="0" required value={f.price} onChange={set('price')} /></label>
      <label>Status<select value={f.status} onChange={set('status')}><option value="published">Published</option><option value="draft">Draft</option><option value="cancelled">Cancelled</option></select></label>
      <div className="wide imgpick">
        <b>Event image</b>
        <div className="imgactions">
          <label className="btn small uploadbtn">Upload your image<input type="file" accept="image/*" onChange={onFile} hidden /></label>
          <button type="button" className={f.image === '' ? 'small' : 'small secondary'} onClick={() => setF({ ...f, image: '' })}>Auto (match title)</button>
          <input className="urlbox" type="url" placeholder="…or paste an image URL" value={/^https?:/.test(f.image) ? f.image : ''} onChange={(e) => setF({ ...f, image: e.target.value })} />
        </div>
        {imgErr && <div className="error">{imgErr}</div>}
        <div className="gallery">{GALLERY.map((g) => <button type="button" key={g.key} className={'thumb' + (f.image === g.key ? ' on' : '')} onClick={() => setF({ ...f, image: g.key })}><img src={g.src} alt={g.label} /><span>{g.label}</span></button>)}</div>
      </div>
      <label className="wide">Description<textarea value={f.description} onChange={set('description')} /></label>
      <div className="wide actions"><button type="submit">{isNew ? 'Create event' : 'Save changes'}</button><Link className="btn secondary" to="/events">Cancel</Link></div>
    </form>
  </>);
}
