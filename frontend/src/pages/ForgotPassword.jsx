import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useData } from '../store.jsx';

const newCode = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));

export default function ForgotPassword() {
  const { db, hasAccount, resetPassword } = useData();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(null); // { code, expires }
  const [f, setF] = useState({ code: '', password: '', confirm: '' });
  const [err, setErr] = useState('');

  const sendCode = () => {
    if (!hasAccount(email)) return setErr('No account found with this email.');
    setErr('');
    setF({ code: '', password: '', confirm: '' });
    setSent({ code: newCode(), expires: Date.now() + 10 * 60 * 1000 });
  };

  const submit = (e) => {
    e.preventDefault();
    if (!sent) return sendCode();
    if (Date.now() > sent.expires) return setErr('Code expired. Please request a new one.');
    if (f.code.trim() !== sent.code) return setErr('Incorrect code.');
    if (f.password !== f.confirm) return setErr('Passwords do not match.');
    const msg = resetPassword(email, f.password);
    if (msg) return setErr(msg);
    const role = db?.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())?.role;
    nav('/login', { replace: true, state: { email: email.trim(), role, message: 'Password changed. Please sign in with your new password.' } });
  };

  const field = (key, label, props) => (
    <label>{label}<input required value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} {...props} /></label>
  );

  return (
    <div className="loginpage">
      <div className="loginart"><h1>Event Planning &amp; Management System</h1><p>Reset your password and get back to planning.</p></div>
      <form className="card loginbox" onSubmit={submit}>
        <h2>Forgot password</h2>
        {err && <div className="error">{err}</div>}
        {sent && <div className="success">Demo mode (no email is sent). Your code is <b>{sent.code}</b>, valid for 10 minutes.</div>}
        <label>Email<input type="email" required readOnly={!!sent} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {sent && field('code', '6-digit code', { inputMode: 'numeric', maxLength: 6 })}
        {sent && field('password', 'New password', { type: 'password', minLength: 6 })}
        {sent && field('confirm', 'Confirm new password', { type: 'password', minLength: 6 })}
        <button type="submit">{sent ? 'Reset password' : 'Get reset code'}</button>
        {sent && <button type="button" className="secondary" onClick={sendCode}>Get a new code</button>}
        <p className="center"><Link to="/login">Back to sign in</Link></p>
      </form>
    </div>
  );
}
