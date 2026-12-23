import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../store.jsx';

export default function Logout() {
  const { logout } = useData();
  useEffect(() => { logout(); }, []); // eslint-disable-line
  return (
    <div className="loginpage single">
      <div className="card loginbox center">
        <h2>You have been logged out</h2>
        <p>Thank you for using the Event Planning &amp; Management System. Your data is saved on this device.</p>
        <Link className="btn" to="/login">Login again</Link>
      </div>
    </div>
  );
}
