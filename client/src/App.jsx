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
import AdminFamilyDetails from './pages/AdminFamilyDetails.jsx';
import Library from './pages/Library.jsx';
import AdminReports from './pages/AdminReports.jsx';
import { AdminsManagement, RecoveryManagement } from './pages/SuperAdminExtras.jsx';

import SecretaryDashboard from './pages/SecretaryDashboard.jsx';
import ServantDashboard from './pages/ServantDashboard.jsx';
import Servants from './pages/Servants.jsx';
import ServantProfile from './pages/ServantProfile.jsx';
import Beneficiaries from './pages/Beneficiaries.jsx';
import Plans from './pages/Plans.jsx';
import PlanViewer from './pages/PlanViewer.jsx';
import { Meetings, MeetingDetail } from './pages/Meetings.jsx';
import Scanner from './pages/Scanner.jsx';

import Profile from './pages/Profile.jsx';
import FamilyProfile from './pages/FamilyProfile.jsx';
import NotificationsCenter from './pages/NotificationsCenter.jsx';
import ServantReviews from './pages/ServantReviews.jsx';
import EvaluateSecretary from './pages/EvaluateSecretary.jsx';
import { MyEvaluations, MyAttendance } from './pages/MyRecords.jsx';
import Reports from './pages/Reports.jsx';
import YearManagement from './pages/YearManagement.jsx';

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

        {/* Shared across every logged-in role */}
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><NotificationsCenter /></ProtectedRoute>} />
        <Route path="/library" element={<ProtectedRoute roles={['FAMILY_SECRETARY', 'FAMILY_SERVANT']}><Library /></ProtectedRoute>} />

        {/* Admin / Super Admin */}
        <Route path="/admin" element={<ProtectedRoute roles={['ADMIN', 'SUPER_ADMIN']}><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/families" element={<ProtectedRoute roles={['ADMIN', 'SUPER_ADMIN']}><AdminFamilies /></ProtectedRoute>} />
        <Route path="/admin/families/:id" element={<ProtectedRoute roles={['ADMIN', 'SUPER_ADMIN']}><AdminFamilyDetails /></ProtectedRoute>} />
        <Route path="/admin/library" element={<ProtectedRoute roles={['ADMIN', 'SUPER_ADMIN']}><AdminLibrary /></ProtectedRoute>} />
        <Route path="/admin/reports" element={<ProtectedRoute roles={['ADMIN', 'SUPER_ADMIN']}><AdminReports /></ProtectedRoute>} />
        <Route path="/admin/audit" element={<ProtectedRoute roles={['SUPER_ADMIN']}><AdminAuditLog /></ProtectedRoute>} />
        <Route path="/admin/admins" element={<ProtectedRoute roles={['SUPER_ADMIN']}><AdminsManagement /></ProtectedRoute>} />
        <Route path="/admin/recovery" element={<ProtectedRoute roles={['SUPER_ADMIN']}><RecoveryManagement /></ProtectedRoute>} />

        {/* Family Secretary */}
        <Route path="/secretary" element={<ProtectedRoute roles={['FAMILY_SECRETARY']}><SecretaryDashboard /></ProtectedRoute>} />
        <Route path="/secretary/servants" element={<ProtectedRoute roles={['FAMILY_SECRETARY', 'FAMILY_SERVANT']}><Servants /></ProtectedRoute>} />
        <Route path="/secretary/servants/:id" element={<ProtectedRoute roles={['FAMILY_SECRETARY', 'FAMILY_SERVANT', 'ADMIN', 'SUPER_ADMIN']}><ServantProfile /></ProtectedRoute>} />
        <Route path="/secretary/beneficiaries" element={<ProtectedRoute roles={['FAMILY_SECRETARY', 'FAMILY_SERVANT']}><Beneficiaries /></ProtectedRoute>} />
        <Route path="/secretary/plans" element={<ProtectedRoute roles={['FAMILY_SECRETARY']}><Plans /></ProtectedRoute>} />
        <Route path="/view-plans" element={<ProtectedRoute roles={['FAMILY_SECRETARY', 'FAMILY_SERVANT']}><PlanViewer /></ProtectedRoute>} />
        <Route path="/secretary/meetings" element={<ProtectedRoute roles={['FAMILY_SECRETARY', 'FAMILY_SERVANT']}><Meetings /></ProtectedRoute>} />
        <Route path="/secretary/meetings/:id" element={<ProtectedRoute roles={['FAMILY_SECRETARY', 'FAMILY_SERVANT']}><MeetingDetail /></ProtectedRoute>} />
        <Route path="/secretary/servant-reviews" element={<ProtectedRoute roles={['FAMILY_SECRETARY']}><ServantReviews /></ProtectedRoute>} />
        <Route path="/year-management" element={<ProtectedRoute roles={['FAMILY_SECRETARY']}><YearManagement /></ProtectedRoute>} />

        {/* Family Servant */}
        <Route path="/servant" element={<ProtectedRoute roles={['FAMILY_SERVANT']}><ServantDashboard /></ProtectedRoute>} />
        <Route path="/my-attendance" element={<ProtectedRoute roles={['FAMILY_SERVANT']}><MyAttendance /></ProtectedRoute>} />
        <Route path="/my-evaluations" element={<ProtectedRoute roles={['FAMILY_SERVANT']}><MyEvaluations /></ProtectedRoute>} />
        <Route path="/evaluate-secretary" element={<ProtectedRoute roles={['FAMILY_SERVANT']}><EvaluateSecretary /></ProtectedRoute>} />

        {/* Shared between Secretary + Servant */}
        <Route path="/family-profile" element={<ProtectedRoute roles={['FAMILY_SECRETARY', 'FAMILY_SERVANT']}><FamilyProfile /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute roles={['FAMILY_SECRETARY', 'FAMILY_SERVANT']}><Reports /></ProtectedRoute>} />

        <Route path="/scanner" element={<ProtectedRoute roles={['FAMILY_SECRETARY', 'FAMILY_SERVANT']}><Scanner /></ProtectedRoute>} />

        <Route path="*" element={<Home />} />
      </Routes>
    </Layout>
  );
}
