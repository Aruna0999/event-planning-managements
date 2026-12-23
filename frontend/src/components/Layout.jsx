import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useData } from '../store.jsx';

export default function Layout() {
  const { user } = useData();
  const admin = user.role === 'admin';
  const links = admin
    ? [['/dashboard', 'Dashboard'], ['/events', 'Events'], ['/bookings', 'Bookings'], ['/tasks', 'Tasks'], ['/overview', 'Overview']]
    : [['/dashboard', 'Dashboard'], ['/events', 'Events'], ['/bookings', 'My bookings']];
  return (
    <div className="app">
      <aside className="side">
        <div className="logo">Event Planning &amp; Management System</div>
        <nav>{links.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}</nav>
        <div className="me">
          <b>{user.name}</b>
          <small>{admin ? 'Administrator' : 'User'}</small>
          <NavLink className="logout" to="/logout">Logout</NavLink>
        </div>
      </aside>
      <main className="main"><Outlet /></main>
    </div>
  );
}
