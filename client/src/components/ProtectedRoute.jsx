import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();

  if (loading) return <div className="text-center py-20 text-ink/50">...جاري التحميل</div>;
  if (!user) return <Navigate to="/login" replace />;

  const effectiveRoles = roles ? [...roles] : null;
  if (effectiveRoles) {
    if (effectiveRoles.includes('ADMIN')) effectiveRoles.push('SUPER_ADMIN');
    if (effectiveRoles.includes('FAMILY_SERVANT')) effectiveRoles.push('FAMILY_SECRETARY');
    if (!effectiveRoles.includes(user.role)) return <Navigate to="/" replace />;
  }

  return children;
}
