import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import NotificationBell from './NotificationBell.jsx';

const ROLE_LABEL = {
  SUPER_ADMIN: 'Super Admin · مشرف عام',
  ADMIN: 'Admin · إدارة',
  FAMILY_SECRETARY: 'أمين الأسرة · Secretary',
  FAMILY_SERVANT: 'خادم · Servant',
};

function useNavItems(t) {
  return {
    SUPER_ADMIN: [
      { to: '/admin', label: t('dashboard') },
      { to: '/admin/families', label: t('families'), permission: 'viewFamilies' },
      { to: '/admin/library', label: t('library'), permission: 'viewLibrary' },
      { to: '/admin/reports', label: t('reports'), permission: 'viewReports' },
      { to: '/admin/audit', label: t('auditLog') },
      { to: '/admin/admins', label: t('admins') },
      { to: '/admin/recovery', label: t('recovery') },
    ],
    ADMIN: [
      { to: '/admin', label: t('dashboard') },
      { to: '/admin/families', label: t('families'), permission: 'viewFamilies' },
      { to: '/admin/library', label: t('library') },
      { to: '/admin/reports', label: t('reports') },
    ],
    FAMILY_SECRETARY: [
      { to: '/secretary', label: t('dashboard') },
      { to: '/library', label: t('library') },
      { to: '/family-profile', label: t('familyProfile') },
      { to: '/secretary/servants', label: t('servants') },
      { to: '/secretary/beneficiaries', label: t('beneficiaries') },
      { to: '/secretary/plans', label: t('plans') },
      { to: '/view-plans', label: t('viewPlans') },
      { to: '/secretary/meetings', label: t('meetings') },
      { to: '/secretary/servant-reviews', label: t('servantReviews') },
      { to: '/reports', label: t('reports') },
      { to: '/year-management', label: t('yearManagement') },
      { to: '/scanner', label: t('scanner') },
    ],
    FAMILY_SERVANT: [
      { to: '/servant', label: t('dashboard') },
      { to: '/library', label: t('library') },
      { to: '/family-profile', label: t('familyProfile') },
      { to: '/secretary/beneficiaries', label: t('beneficiaries') },
      { to: '/secretary/meetings', label: t('meetings') },
      { to: '/view-plans', label: t('viewPlans') },
      { to: '/scanner', label: t('scanner') },
      { to: '/my-attendance', label: t('myAttendance') },
      { to: '/my-evaluations', label: t('myEvaluations') },
      { to: '/evaluate-secretary', label: t('evaluateSecretary') },
      { to: '/reports', label: t('reports') },
    ],
  };
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const NAV_BY_ROLE = useNavItems(t);
  const items = user ? (NAV_BY_ROLE[user.role] || []).filter(item => user.role !== 'ADMIN' || !item.permission || user.adminPermissions?.[item.permission] !== false) : [];

  return (
    <div className="min-h-screen bg-cream">
      <header className="bg-deepblue text-white sticky top-0 z-10 shadow">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="font-display font-extrabold text-xl tracking-wide text-gold shrink-0 inline-flex items-center gap-2">
              <span className="text-gold/80 text-sm" aria-hidden="true">✝</span> osrty
            </Link>
            {user && (
              <div className="hidden sm:block min-w-0 border-r border-white/15 pr-3 mr-1">
                <p className="text-sm font-medium truncate">{user.fullName}</p>
                <p className="text-[11px] text-white/60 truncate">
                  {ROLE_LABEL[user.role]}
                  {user.familyName && ` · ${user.familyName}`}
                </p>
              </div>
            )}
          </div>

          {user && (
            <div className="flex items-center gap-1">
              <NotificationBell />
              <Link to="/profile" className="p-2 rounded-full hover:bg-white/10 transition-colors hidden sm:flex items-center gap-2" aria-label="Profile">
                {user.profileImageUrl ? <img src={user.profileImageUrl} alt="" className="w-7 h-7 rounded-full object-cover ring-1 ring-gold/50" /> : null}<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6" />
                </svg>
              </Link>
              <button
                onClick={() => { logout(); navigate('/login'); }}
                className="text-sm text-white/80 hover:text-white px-2 hidden sm:block"
              >
                {t('logout')}
              </button>
              <button className="sm:hidden p-2" onClick={() => setMenuOpen((o) => !o)} aria-label="Menu">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h18M3 12h18M3 18h18" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {user && items.length > 0 && (
          <nav className="max-w-6xl mx-auto px-4 hidden sm:flex gap-1 overflow-x-auto pb-2">
            {items.map((item) => (
              <Link
                key={`${item.to}-${item.label}`}
                to={item.to}
                className={`whitespace-nowrap text-sm px-3 py-1.5 rounded-lg transition-colors ${
                  location.pathname === item.to ? 'bg-gold text-deepblue-dark font-semibold' : 'text-white/85 hover:bg-white/10'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        {user && menuOpen && (
          <div className="sm:hidden bg-deepblue-dark border-t border-white/10 px-4 py-3 space-y-1">
            <div className="pb-2 mb-2 border-b border-white/10">
              <p className="text-sm font-medium">{user.fullName}</p>
              <p className="text-[11px] text-white/60">{ROLE_LABEL[user.role]}</p>
            </div>
            {items.map((item) => (
              <Link
                key={`${item.to}-${item.label}`}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className={`block text-sm px-3 py-2 rounded-lg ${location.pathname === item.to ? 'bg-gold text-deepblue-dark font-semibold' : 'text-white/85 hover:bg-white/10'}`}
              >
                {item.label}
              </Link>
            ))}
            <Link to="/profile" onClick={() => setMenuOpen(false)} className="block text-sm px-3 py-2 rounded-lg text-white/85 hover:bg-white/10">
              {t('profile')}
            </Link>
            <button
              onClick={() => { setMenuOpen(false); logout(); navigate('/login'); }}
              className="block w-full text-right text-sm px-3 py-2 rounded-lg text-white/85 hover:bg-white/10"
            >
              {t('logout')}
            </button>
          </div>
        )}
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
