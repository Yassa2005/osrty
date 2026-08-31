import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_BY_ROLE = {
  SUPER_ADMIN: [
    { to: '/admin', label: 'الرئيسية · Dashboard' },
    { to: '/admin/families', label: 'الأسر · Families' },
    { to: '/admin/library', label: 'المكتبة · Library' },
    { to: '/admin/audit', label: 'سجل النشاط · Audit Log' },
  ],
  ADMIN: [
    { to: '/admin', label: 'الرئيسية · Dashboard' },
    { to: '/admin/families', label: 'الأسر · Families' },
    { to: '/admin/library', label: 'المكتبة · Library' },
  ],
  FAMILY_SECRETARY: [
    { to: '/secretary', label: 'الرئيسية · Dashboard' },
    { to: '/secretary/servants', label: 'الخدام · Servants' },
    { to: '/secretary/beneficiaries', label: 'المخدومين · Beneficiaries' },
    { to: '/secretary/plans', label: 'خطة الخدمة · Plans' },
    { to: '/secretary/meetings', label: 'الاجتماعات · Meetings' },
    { to: '/scanner', label: 'QR Scanner' },
  ],
  FAMILY_SERVANT: [
    { to: '/servant', label: 'الرئيسية · Dashboard' },
    { to: '/secretary/beneficiaries', label: 'المخدومين · Beneficiaries' },
    { to: '/secretary/meetings', label: 'الاجتماعات · Meetings' },
    { to: '/scanner', label: 'QR Scanner' },
  ],
};

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const items = user ? NAV_BY_ROLE[user.role] || [] : [];

  return (
    <div className="min-h-screen bg-cream">
      <header className="bg-deepblue text-white sticky top-0 z-10 shadow">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" className="font-display font-extrabold text-xl tracking-wide text-gold">
            osrty
          </Link>
          {user && (
            <button
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="text-sm text-white/80 hover:text-white"
            >
              تسجيل الخروج · Logout
            </button>
          )}
        </div>
        {user && items.length > 0 && (
          <nav className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto pb-2">
            {items.map((item) => (
              <Link
                key={item.to}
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
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
