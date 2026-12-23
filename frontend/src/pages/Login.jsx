import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useData } from '../store.jsx';

export default function Login() {
  const { user, login, register } = useData();
  const nav = useNavigate();
  const loc = useLocation();
  const [role, setRole] = useState(loc.state?.role || 'user');
  const [signup, setSignup] = useState(false);
  const [f, setF] = useState({ name: '', email: loc.state?.email || '', password: '' });
  const [err, setErr] = useState('');
  const [ok, setOk] = useState(loc.state?.message || '');
  if (user) return <Navigate to="/dashboard" replace />;

  const submit = (e) => {
    e.preventDefault();
    setOk('');
    if (signup) {
      const msg = register(f.name, f.email, f.password, role);
      if (msg) { setErr(msg); return; }
      // Account created: go back to sign in with the email filled in.
      setErr(''); setSignup(false); setOk('Registration successful! Please sign in with your new account.');
      setF({ name: '', email: f.email, password: '' });
      return;
    }
    const msg = login(f.email, f.password, role);
    if (msg) setErr(msg); else nav('/dashboard', { replace: true });
  };
  const blank = { name: '', email: '', password: '' };
  const pick = (r) => { setRole(r); setSignup(false); setErr(''); setOk(''); setF(blank); };

  return (
    <div className="loginpage">
      <div className="loginart"><h1>Event Planning &amp; Management System</h1></div>
      <form className="card loginbox" onSubmit={submit}>
        <div className="tabs">
          <button type="button" className={role === 'user' ? 'on' : ''} onClick={() => pick('user')}>User login</button>
          <button type="button" className={role === 'admin' ? 'on' : ''} onClick={() => pick('admin')}>Admin login</button>
        </div>
        <h2>{signup ? (role === 'admin' ? 'Register as administrator' : 'Create your account') : role === 'admin' ? 'Administrator sign in' : 'Welcome back'}</h2>
        {ok && <div className="success">{ok}</div>}
        {err && <div className="error">{err}</div>}
        {signup && <label>Full name<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>}
        <label>Email<input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label>Password<input type="password" required minLength="6" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
        {!signup && <p className="center"><Link to="/forgot-password">Forgot password?</Link></p>}
        <button type="submit">{signup ? 'Register' : 'Sign in'}</button>
        <p className="center">{signup ? 'Already have an account?' : 'New here?'} <a href="#" onClick={(e) => { e.preventDefault(); setSignup(!signup); setErr(''); setOk(''); }}>{signup ? 'Sign in' : 'Create account'}</a></p>
      </form>
    </div>
  );
}
