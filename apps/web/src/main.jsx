import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import Login from './pages/Login';
import Register from './pages/Register';
import ChangePassword from './pages/ChangePassword';
import Admin from './pages/Admin';
import Worker from './pages/Worker';
import Home from './pages/Home';
import './index.css';

function Protected({ role, allowMustChange, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-8">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword && !allowMustChange) return <Navigate to="/change-password" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function Landing() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  const dest = { ADMIN: '/admin', HEALTHCARE_WORKER: '/worker' }[user.role] || '/home';
  return <Navigate to={dest} replace />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/change-password" element={<Protected allowMustChange><ChangePassword /></Protected>} />
        <Route path="/admin" element={<Protected role="ADMIN"><Admin /></Protected>} />
        <Route path="/worker" element={<Protected role="HEALTHCARE_WORKER"><Worker /></Protected>} />
        <Route path="/home" element={<Protected><Home /></Protected>} />
      </Routes>
    </AuthProvider>
  </BrowserRouter>
);
