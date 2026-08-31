import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

const initialForm = {
  fullName: '', nationalId: '', phone: '', dateOfBirth: '', university: '', faculty: '', academicYear: '', gender: '',
};

// Optional fields: an empty string means "not provided" and should never be
// sent to the API (e.g. gender has a strict MALE/FEMALE enum server-side).
function toPayload(form) {
  const payload = {};
  for (const [key, value] of Object.entries(form)) {
    payload[key] = value === '' ? undefined : value;
  }
  return payload;
}

export default function Beneficiaries() {
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [birthdays, setBirthdays] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [qrFor, setQrFor] = useState(null);
  const [busy, setBusy] = useState(false);

  function load() {
    api.get(`/beneficiaries?familyId=${user.family}`).then((res) => setList(res.data.beneficiaries)).catch((err) => setError(err.message));
    api.get('/beneficiaries/birthdays/upcoming').then((res) => setBirthdays(res.data.upcoming)).catch(() => {});
  }
  useEffect(load, []);

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    setWarning('');
    setBusy(true);
    try {
      const res = await api.post('/beneficiaries', toPayload(form));
      if (res.data.warning) setWarning(res.data.warning);
      setForm(initialForm);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function showQr(id) {
    try {
      const res = await api.get(`/beneficiaries/${id}/qr`);
      setQrFor(res.data.qrDataUrl);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">المخدومين</h1>

      {birthdays.length > 0 && (
        <div className="osrty-card border-gold/50 bg-gold/5">
          <h2 className="font-display font-semibold text-deepblue mb-2">🎂 أعياد ميلاد قريبة (خلال 14 يوم)</h2>
          <ul className="text-sm space-y-1">
            {birthdays.map((b) => (
              <li key={b.beneficiary._id}>{b.beneficiary.fullName} — بعد {b.daysUntil} يوم</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleAdd} className="osrty-card grid sm:grid-cols-2 gap-3">
        <h2 className="font-display font-semibold sm:col-span-2">إضافة مخدوم</h2>
        <input className="osrty-input" placeholder="الاسم بالكامل" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <input className="osrty-input" placeholder="الرقم القومي" required value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
        <input className="osrty-input" placeholder="رقم الهاتف" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input className="osrty-input" type="date" required value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
        <input className="osrty-input" placeholder="الجامعة (اختياري)" value={form.university} onChange={(e) => setForm({ ...form, university: e.target.value })} />
        <input className="osrty-input" placeholder="الكلية (اختياري)" value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })} />
        <select className="osrty-input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
          <option value="">النوع (اختياري)</option>
          <option value="MALE">ذكر</option>
          <option value="FEMALE">أنثى</option>
        </select>
        {error && <p className="text-burgundy text-sm sm:col-span-2">{error}</p>}
        {warning && <p className="text-gold-light bg-deepblue text-sm sm:col-span-2 px-3 py-2 rounded-lg">{warning}</p>}
        <button className="osrty-btn-primary sm:col-span-2" disabled={busy}>{busy ? '...' : 'إضافة'}</button>
      </form>

      {qrFor && (
        <div className="osrty-card text-center">
          <img src={qrFor} alt="QR" className="mx-auto w-48 h-48" />
          <button className="osrty-btn-outline mt-3" onClick={() => setQrFor(null)}>إغلاق</button>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        {list.map((b) => (
          <div key={b._id} className="osrty-card flex justify-between items-start">
            <div>
              <p className="font-display font-semibold">{b.fullName}</p>
              <p className="text-sm text-ink/60">{b.university} {b.faculty && `· ${b.faculty}`}</p>
            </div>
            <button className="text-xs text-deepblue hover:underline" onClick={() => showQr(b._id)}>عرض QR</button>
          </div>
        ))}
        {list.length === 0 && <p className="text-ink/50">لا يوجد مخدومين مسجلين بعد.</p>}
      </div>
    </div>
  );
}
