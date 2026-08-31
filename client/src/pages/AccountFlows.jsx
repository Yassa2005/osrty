import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api.js';

export function Activate() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post('/auth/activate', {
        uid: params.get('uid'),
        token: params.get('token'),
        password,
      });
      setDone(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return <div className="max-w-md mx-auto mt-16 osrty-card text-center">تم تفعيل الحساب! جاري تحويلك لتسجيل الدخول...</div>;
  }

  return (
    <div className="max-w-md mx-auto mt-16">
      <h1 className="font-display text-2xl font-bold text-deepblue mb-4 text-center">تفعيل الحساب</h1>
      <form onSubmit={handleSubmit} className="osrty-card space-y-3">
        <label className="osrty-label">اختر كلمة مرور جديدة</label>
        <input className="osrty-input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-burgundy text-sm">{error}</p>}
        <button className="osrty-btn-primary w-full" disabled={busy}>{busy ? '...' : 'تفعيل الحساب'}</button>
      </form>
    </div>
  );
}

export function ForgotPassword() {
  const [identifier, setIdentifier] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/auth/password/forgot', { identifier });
    } finally {
      setSent(true);
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto mt-16">
      <h1 className="font-display text-2xl font-bold text-deepblue mb-4 text-center">نسيت كلمة المرور</h1>
      {sent ? (
        <div className="osrty-card text-center">
          <p>في حال وجود حساب، تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.</p>
          <Link to="/login" className="osrty-btn-outline inline-block mt-4">العودة لتسجيل الدخول</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="osrty-card space-y-3">
          <label className="osrty-label">البريد الإلكتروني أو الرقم القومي</label>
          <input className="osrty-input" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
          <button className="osrty-btn-primary w-full" disabled={busy}>{busy ? '...' : 'إرسال رابط إعادة التعيين'}</button>
        </form>
      )}
    </div>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post('/auth/password/reset', {
        uid: params.get('uid'),
        token: params.get('token'),
        newPassword,
      });
      navigate('/login');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto mt-16">
      <h1 className="font-display text-2xl font-bold text-deepblue mb-4 text-center">إعادة تعيين كلمة المرور</h1>
      <form onSubmit={handleSubmit} className="osrty-card space-y-3">
        <input className="osrty-input" type="password" placeholder="كلمة المرور الجديدة" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        {error && <p className="text-burgundy text-sm">{error}</p>}
        <button className="osrty-btn-primary w-full" disabled={busy}>{busy ? '...' : 'تحديث كلمة المرور'}</button>
      </form>
    </div>
  );
}
