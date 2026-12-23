import React, { useState } from 'react';
import { useData, fmtDate } from '../store.jsx';

const BLANK = { title: '', description: '', due: '', priority: 'Medium', status: 'Pending' };
const STATUSES = ['Pending', 'In Progress', 'Completed'];

export default function Tasks() {
  const { db, update, nextId } = useData();
  const [f, setF] = useState(BLANK);
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('All');
  const [notice, setNotice] = useState('');
  const done = db.tasks.filter((t) => t.status === 'Completed').length;
  const pct = db.tasks.length ? Math.round((done * 100) / db.tasks.length) : 0;
  const shown = filter === 'All' ? db.tasks : db.tasks.filter((t) => t.status === filter);

  const reset = () => { setF(BLANK); setEditing(null); };
  const save = (e) => {
    e.preventDefault();
    update((d) => { if (editing) d.tasks[d.tasks.findIndex((t) => t.id === editing)] = { ...f, id: editing }; else d.tasks.push({ ...f, id: nextId(d.tasks) }); });
    setNotice(editing ? 'Task updated and saved.' : 'Task added successfully.');
    reset();
  };
  const setStatus = (id, s) => update((d) => { d.tasks.find((t) => t.id === id).status = s; });
  const remove = (id) => { if (confirm('Delete this task?')) { update((d) => { d.tasks = d.tasks.filter((t) => t.id !== id); }); setNotice('Task deleted.'); } };

  return (<>
    <div className="head"><div><h1>Tasks</h1><p>Plan and track event preparation work.</p></div></div>
    {notice && <div className="success">{notice}</div>}
    <form className="card formgrid" onSubmit={save}>
      <h3 className="wide">{editing ? 'Edit task' : 'Add a new task'}</h3>
      <label>Task name<input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
      <label>Due date<input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></label>
      <label>Priority<select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label>
      <label>Status<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label className="wide">Description<textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      <div className="wide actions"><button type="submit">{editing ? 'Save task' : 'Add task'}</button>{editing && <button type="button" className="secondary" onClick={reset}>Cancel edit</button>}</div>
    </form>
    <section className="card">
      <div className="row"><h3>Task list</h3><span className="muted">{done} / {db.tasks.length} completed</span></div>
      <div className="progress"><span style={{ width: pct + '%' }} /></div>
      <div className="actions filters">{['All', ...STATUSES].map((s) => <button key={s} type="button" className={filter === s ? 'small' : 'small secondary'} onClick={() => setFilter(s)}>{s}</button>)}</div>
      {shown.map((t) => (
        <article className="row task" key={t.id}>
          <div><b>{t.title}</b> <span className={'pill ' + t.priority.toLowerCase()}>{t.priority}</span><p className="muted">{t.description || 'No description'}</p><small>Due: {fmtDate(t.due)}</small></div>
          <div className="actions">
            <select value={t.status} onChange={(e) => setStatus(t.id, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
            <button className="small secondary" onClick={() => { setEditing(t.id); setF({ ...t }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
            <button className="small danger" onClick={() => remove(t.id)}>Delete</button>
          </div>
        </article>
      ))}
      {!shown.length && <p className="muted">No tasks here.</p>}
    </section>
  </>);
}
