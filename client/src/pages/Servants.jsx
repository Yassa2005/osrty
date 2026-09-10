import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Link } from 'react-router-dom';
import api from '../api.js';

const initialForm = {
  fullName: '', nationalId: '', phone: '', email: '', university: '', faculty: '', yearOrGrade: '', roleInFamily: '',
};

export default function Servants() {
  const { user } = useAuth();
  const [servants, setServants] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [qrFor, setQrFor] = useState(null);
  const [busy, setBusy] = useState(false);

  function load() {
    api.get(`/servants?familyId=${user.family}`).then((res) => setServants(res.data.servants)).catch((err) => setError(err.message));
  }
  useEffect(load, []);

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const res = await api.post('/servants', form);
      setMessage(res.data.messageAr || 'تمت إضافة الخادم.');
      setForm(initialForm);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function resendActivation(id) {
    setError('');
    setMessage('');
    try {
      const res = await api.post(`/servants/${id}/resend-activation`);
      setMessage(res.data.messageAr || 'تم إعادة إرسال رابط التفعيل.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRemove(id) {
    if (!confirm('هل أنت متأكد من إزالة هذا الخادم من الخدمة؟ سيتم الاحتفاظ بسجله السابق.')) return;
    try {
      await api.delete(`/servants/${id}`);
      setMessage('تمت إزالة الخادم من الخدمة مع الحفاظ على سجله السابق.');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function showQr(id) {
    try {
      const res = await api.get(`/servants/${id}/qr`);
      setQrFor(res.data.qrDataUrl);
    } catch (err) {
      setError(err.message);
    }
  }

  const isSecretary = user.role === 'FAMILY_SECRETARY';

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">الخدام</h1>

      {isSecretary && (
        <form onSubmit={handleAdd} className="osrty-card grid sm:grid-cols-2 gap-3">
          <h2 className="font-display font-semibold sm:col-span-2">إضافة خادم جديد</h2>
          <input className="osrty-input" placeholder="الاسم بالكامل" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <input className="osrty-input" placeholder="الرقم القومي" required value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
          <input className="osrty-input" placeholder="رقم الهاتف" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <input className="osrty-input" placeholder="البريد الإلكتروني" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className="osrty-input" placeholder="الجامعة" value={form.university} onChange={(e) => setForm({ ...form, university: e.target.value })} />
          <input className="osrty-input" placeholder="الكلية" value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })} />
          <input className="osrty-input" placeholder="الفرقة الدراسية" value={form.yearOrGrade} onChange={(e) => setForm({ ...form, yearOrGrade: e.target.value })} />
          <input className="osrty-input" placeholder="الدور في الأسرة" value={form.roleInFamily} onChange={(e) => setForm({ ...form, roleInFamily: e.target.value })} />
          {error && <p className="text-burgundy text-sm sm:col-span-2">{error}</p>}
          {message && <p className="text-deepblue text-sm sm:col-span-2">{message}</p>}
          <button className="osrty-btn-primary sm:col-span-2" disabled={busy}>{busy ? '...' : 'إضافة الخادم'}</button>
        </form>
      )}

      {qrFor && (
        <div className="osrty-card text-center">
          <img src={qrFor} alt="QR" className="mx-auto w-48 h-48" />
          <button className="osrty-btn-outline mt-3" onClick={() => setQrFor(null)}>إغلاق</button>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        {servants.map((s) => (
          <div key={s._id} className="osrty-card">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-display font-semibold">{s.fullName}</p>
                <p className="text-sm text-ink/60">{s.roleInFamily || 'خادم'} · {s.university}</p>
                <p className="text-xs text-ink/40 mt-1">{s.status}</p>
              </div>
              <div className="flex flex-col gap-1 items-end">
                <Link className="text-xs text-deepblue hover:underline" to={`/secretary/servants/${s._id}`}>عرض البروفايل</Link>
                <button className="text-xs text-deepblue hover:underline" onClick={() => showQr(s._id)}>عرض QR</button>
                {isSecretary && s.role === 'FAMILY_SERVANT' && s.status === 'PENDING_ACTIVATION' && (
                  <button className="text-xs text-gold hover:underline" onClick={() => resendActivation(s._id)}>إعادة إرسال التفعيل</button>
                )}
                {isSecretary && s.role === 'FAMILY_SERVANT' && (
                  <button className="text-xs text-burgundy hover:underline" onClick={() => handleRemove(s._id)}>إزالة من الخدمة</button>
                )}
              </div>
            </div>
          </div>
        ))}
        {servants.length === 0 && <p className="text-ink/50">لا يوجد خدام مسجلين بعد.</p>}
      </div>
    </div>
  );
}
