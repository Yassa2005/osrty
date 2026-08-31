import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

const DAYS = [
  ['SUN', 'الأحد'], ['MON', 'الاثنين'], ['TUE', 'الثلاثاء'], ['WED', 'الأربعاء'],
  ['THU', 'الخميس'], ['FRI', 'الجمعة'], ['SAT', 'السبت'],
];

export default function Plans() {
  const { user } = useAuth();
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({ type: 'QUARTERLY', startDate: '', endDate: '', meetingDay: 'FRI', startTime: '18:00', durationMinutes: 90 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function load() {
    api.get(`/plans?familyId=${user.family}`).then((res) => setPlans(res.data.plans)).catch((err) => setError(err.message));
  }
  useEffect(load, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setResult(null);
    setBusy(true);
    try {
      const res = await api.post('/plans', form);
      setResult(res.data);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">خطة الخدمة</h1>

      <form onSubmit={handleSubmit} className="osrty-card grid sm:grid-cols-2 gap-3">
        <h2 className="font-display font-semibold sm:col-span-2">إنشاء خطة جديدة</h2>
        <select className="osrty-input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          <option value="QUARTERLY">خطة ربع سنوية</option>
          <option value="HALF_YEAR">خطة نصف سنوية</option>
          <option value="ANNUAL">خطة سنوية</option>
        </select>
        <select className="osrty-input" value={form.meetingDay} onChange={(e) => setForm({ ...form, meetingDay: e.target.value })}>
          {DAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <div>
          <label className="osrty-label">تاريخ البداية</label>
          <input className="osrty-input" type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
        </div>
        <div>
          <label className="osrty-label">تاريخ النهاية</label>
          <input className="osrty-input" type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
        </div>
        <div>
          <label className="osrty-label">وقت الاجتماع</label>
          <input className="osrty-input" type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
        </div>
        <div>
          <label className="osrty-label">مدة الاجتماع (دقيقة)</label>
          <input className="osrty-input" type="number" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} />
        </div>
        {error && <p className="text-burgundy text-sm sm:col-span-2">{error}</p>}
        <button className="osrty-btn-primary sm:col-span-2" disabled={busy}>{busy ? '...جاري الإنشاء' : 'إنشاء الخطة وتوليد الاجتماعات'}</button>
      </form>

      {result && (
        <div className="osrty-card border-gold/50 bg-gold/5">
          تم إنشاء الخطة وتوليد <strong>{result.meetingsGenerated}</strong> اجتماع تلقائيًا.
        </div>
      )}

      <div className="space-y-3">
        {plans.map((p) => (
          <div key={p._id} className="osrty-card flex justify-between items-center">
            <div>
              <p className="font-display font-semibold">{p.type} — {new Date(p.startDate).toLocaleDateString('ar-EG')} إلى {new Date(p.endDate).toLocaleDateString('ar-EG')}</p>
              <p className="text-sm text-ink/60">يوم الاجتماع: {DAYS.find(([v]) => v === p.meetingDay)?.[1]}</p>
            </div>
            <span className="text-xs px-2 py-1 rounded-full bg-deepblue/10 text-deepblue">{p.status}</span>
          </div>
        ))}
        {plans.length === 0 && <p className="text-ink/50">لا توجد خطط بعد.</p>}
      </div>
    </div>
  );
}
