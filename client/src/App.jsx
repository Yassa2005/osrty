import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

import Login from './pages/Login.jsx';
import FamilyRequest from './pages/FamilyRequest.jsx';
import AdminRequest from './pages/AdminRequest.jsx';
import { Activate, ForgotPassword, ResetPassword } from './pages/AccountFlows.jsx';

import AdminDashboard from './pages/AdminDashboard.jsx';
import { AdminFamilies, AdminLibrary, AdminAuditLog } from './pages/AdminExtras.jsx';

import SecretaryDashboard from './pages/SecretaryDashboard.jsx';
import ServantDashboard from './pages/ServantDashboard.jsx';
import Servants from './pages/Servants.jsx';
import Beneficiaries from './pages/Beneficiaries.jsx';
import Plans from './pages/Plans.jsx';
import { Meetings, MeetingDetail } from './pages/Meetings.jsx';
import Scanner from './pages/Scanner.jsx';

const HOME_BY_ROLE = {
  SUPER_ADMIN: '/admin',
  ADMIN: '/admin',
  FAMILY_SECRETARY: '/secretary',
  FAMILY_SERVANT: '/servant',
};

function Home() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={HOME_BY_ROLE[user.role] || '/login'} replace />;
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/family-request" element={<FamilyRequest />} />
        <Route path="/admin-request" element={<AdminRequest />} />
        <Route path="/activate" element={<Activate />} />
        <Route path="/password/forgot" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route path="/admin" element={<ProtectedRoute roles={['ADMIN']}><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/families" element={<ProtectedRoute roles={['ADMIN']}><AdminFamilies /></ProtectedRoute>} />
        <Route path="/admin/library" element={<ProtectedRoute roles={['ADMIN']}><AdminLibrary /></ProtectedRoute>} />
        <Route path="/admin/audit" element={<ProtectedRoute roles={['SUPER_ADMIN']}><AdminAuditLog /></ProtectedRoute>} />

        <Route path="/secretary" element={<ProtectedRoute roles={['FAMILY_SECRETARY']}><SecretaryDashboard /></ProtectedRoute>} />
        <Route path="/secretary/servants" element={<ProtectedRoute roles={['FAMILY_SERVANT']}><Servants /></ProtectedRoute>} />
        <Route path="/secretary/beneficiaries" element={<ProtectedRoute roles={['FAMILY_SERVANT']}><Beneficiaries /></ProtectedRoute>} />
        <Route path="/secretary/plans" element={<ProtectedRoute roles={['FAMILY_SECRETARY']}><Plans /></ProtectedRoute>} />
        <Route path="/secretary/meetings" element={<ProtectedRoute roles={['FAMILY_SERVANT']}><Meetings /></ProtectedRoute>} />
        <Route path="/secretary/meetings/:id" element={<ProtectedRoute roles={['FAMILY_SERVANT']}><MeetingDetail /></ProtectedRoute>} />

        <Route path="/servant" element={<ProtectedRoute roles={['FAMILY_SERVANT']}><ServantDashboard /></ProtectedRoute>} />

        <Route path="/scanner" element={<ProtectedRoute roles={['FAMILY_SERVANT']}><Scanner /></ProtectedRoute>} />

        <Route path="*" element={<Home />} />
      </Routes>
    </Layout>
  );
}
