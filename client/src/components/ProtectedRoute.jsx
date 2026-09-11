import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Route guard with explicit role matching.
 * Do not infer that a Secretary is a Servant (or vice versa).
 * Shared pages must explicitly list both roles.
 */
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="min-h-[40vh] flex items-center justify-center text-ink/50">...جاري التحميل</div>;
  }

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  if (roles?.length && !roles.includes(user.role)) {
    return (
      <div className="page-shell animate-page-in py-10">
        <div className="mx-auto max-w-xl osrty-card text-center">
          <div className="cross-crest mx-auto mb-4">✝</div>
          <p className="eyebrow">OSRTY</p>
          <h1 className="font-display text-2xl font-bold text-deepblue mb-2">هذه الصفحة غير متاحة لحسابك</h1>
          <p className="text-sm text-ink/60 mb-6">الصلاحيات هنا مرتبطة بنوع الحساب. استخدم إحدى الصفحات المتاحة من القائمة.</p>
          <a href="/" className="osrty-btn-primary inline-block">العودة للرئيسية</a>
        </div>
      </div>
    );
  }

  return children;
}
