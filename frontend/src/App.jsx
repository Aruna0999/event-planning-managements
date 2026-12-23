import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useData } from './store.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Events from './pages/Events.jsx';
import EventEdit from './pages/EventEdit.jsx';
import Bookings from './pages/Bookings.jsx';
import Tasks from './pages/Tasks.jsx';
import Overview from './pages/Overview.jsx';
import Logout from './pages/Logout.jsx';

function Protected() {
  const { user } = useData();
  const loc = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <Layout />;
}
function AdminOnly({ children }) {
  const { user } = useData();
  return user?.role === 'admin' ? children : <Navigate to="/dashboard" replace />;
}

export default function App() {
  const { user } = useData();
  return (
    <Routes>
      <Route path="/" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/logout" element={<Logout />} />
      <Route element={<Protected />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/new" element={<AdminOnly><EventEdit /></AdminOnly>} />
        <Route path="/events/:id/edit" element={<AdminOnly><EventEdit /></AdminOnly>} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/tasks" element={<AdminOnly><Tasks /></AdminOnly>} />
        <Route path="/overview" element={<AdminOnly><Overview /></AdminOnly>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
