import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api.js';

export default function AdminRequest() {
  const [form, setForm] = useState({ fullName: '', nationalId: '', phone: '', email: '', password: '', reason: '' });
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/auth/admin-requests', form);
      setStatus(res.data.messageAr || res.data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (status) {
    return (
      <div className="max-w-md mx-auto mt-16 osrty-card text-center">
        <p className="text-lg">{status}</p>
        <Link to="/login" className="osrty-btn-outline inline-block mt-4">العودة لتسجيل الدخول</Link>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto">
      <h1 className="font-display text-2xl font-bold text-deepblue mb-4">طلب صلاحية Admin</h1>
      <form onSubmit={handleSubmit} className="osrty-card space-y-3">
        <input className="osrty-input" placeholder="الاسم بالكامل" required value={form.fullName} onChange={(e) => update('fullName', e.target.value)} />
        <input className="osrty-input" placeholder="الرقم القومي" required value={form.nationalId} onChange={(e) => update('nationalId', e.target.value)} />
        <input className="osrty-input" placeholder="رقم الهاتف" required value={form.phone} onChange={(e) => update('phone', e.target.value)} />
        <input className="osrty-input" placeholder="البريد الإلكتروني" type="email" required value={form.email} onChange={(e) => update('email', e.target.value)} />
        <input className="osrty-input" placeholder="كلمة المرور" type="password" required value={form.password} onChange={(e) => update('password', e.target.value)} />
        <textarea className="osrty-input" placeholder="السبب (اختياري)" value={form.reason} onChange={(e) => update('reason', e.target.value)} />
        {error && <p className="text-burgundy text-sm">{error}</p>}
        <button className="osrty-btn-primary w-full" disabled={busy}>{busy ? '...جاري الإرسال' : 'إرسال الطلب'}</button>
      </form>
    </div>
  );
}
