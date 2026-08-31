import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const HOME_BY_ROLE = {
  SUPER_ADMIN: '/admin',
  ADMIN: '/admin',
  FAMILY_SECRETARY: '/secretary',
  FAMILY_SERVANT: '/servant',
};

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(identifier, password);
      navigate(HOME_BY_ROLE[user.role] || '/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto mt-10">
      <div className="text-center mb-8">
        <h1 className="font-display text-3xl font-extrabold text-deepblue">osrty</h1>
        <p className="text-ink/60 mt-1">منصة إدارة أسر الخدمة الجامعية</p>
      </div>
      <form onSubmit={handleSubmit} className="osrty-card space-y-4">
        <div>
          <label className="osrty-label">البريد الإلكتروني أو الرقم القومي</label>
          <input className="osrty-input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
        </div>
        <div>
          <label className="osrty-label">كلمة المرور</label>
          <input className="osrty-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p className="text-burgundy text-sm">{error}</p>}
        <button className="osrty-btn-primary w-full" disabled={busy}>
          {busy ? '...جاري الدخول' : 'تسجيل الدخول'}
        </button>
        <div className="text-center text-sm text-ink/60">
          <Link to="/password/forgot" className="text-deepblue hover:underline">نسيت كلمة المرور؟</Link>
        </div>
      </form>
      <div className="mt-6 flex flex-col gap-2 text-center text-sm">
        <Link to="/family-request" className="text-deepblue hover:underline">طلب إنشاء أسرة جديدة</Link>
        <Link to="/admin-request" className="text-deepblue hover:underline">طلب صلاحية Admin</Link>
      </div>
    </div>
  );
}
