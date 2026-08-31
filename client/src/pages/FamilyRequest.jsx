import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api.js';

const initial = {
  applicantFullName: '', applicantNationalId: '', applicantPhone: '', applicantEmail: '', password: '',
  familyName: '', church: '', targetYearsOrGroups: '', regularMeetingDay: 'FRI',
  regularMeetingStartTime: '18:00', regularMeetingDurationMinutes: 90, usualLocation: '',
};

const DAYS = [
  ['SUN', 'الأحد'], ['MON', 'الاثنين'], ['TUE', 'الثلاثاء'], ['WED', 'الأربعاء'],
  ['THU', 'الخميس'], ['FRI', 'الجمعة'], ['SAT', 'السبت'],
];

export default function FamilyRequest() {
  const [form, setForm] = useState(initial);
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
      const res = await api.post('/auth/family-requests', {
        ...form,
        universities: [],
        faculties: [],
      });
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
    <div className="max-w-2xl mx-auto">
      <h1 className="font-display text-2xl font-bold text-deepblue mb-4">طلب إنشاء أسرة جديدة</h1>
      <form onSubmit={handleSubmit} className="osrty-card space-y-6">
        <section className="space-y-3">
          <h2 className="font-display font-semibold text-deepblue">بيانات مقدم الطلب (أمين الأسرة)</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input className="osrty-input" placeholder="الاسم بالكامل" required value={form.applicantFullName} onChange={(e) => update('applicantFullName', e.target.value)} />
            <input className="osrty-input" placeholder="الرقم القومي" required value={form.applicantNationalId} onChange={(e) => update('applicantNationalId', e.target.value)} />
            <input className="osrty-input" placeholder="رقم الهاتف" required value={form.applicantPhone} onChange={(e) => update('applicantPhone', e.target.value)} />
            <input className="osrty-input" placeholder="البريد الإلكتروني" type="email" required value={form.applicantEmail} onChange={(e) => update('applicantEmail', e.target.value)} />
            <input className="osrty-input sm:col-span-2" placeholder="كلمة المرور" type="password" required value={form.password} onChange={(e) => update('password', e.target.value)} />
          </div>
        </section>
        <section className="space-y-3">
          <h2 className="font-display font-semibold text-deepblue">بيانات الأسرة</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input className="osrty-input" placeholder="اسم الأسرة" required value={form.familyName} onChange={(e) => update('familyName', e.target.value)} />
            <input className="osrty-input" placeholder="الكنيسة" required value={form.church} onChange={(e) => update('church', e.target.value)} />
            <input className="osrty-input sm:col-span-2" placeholder="الفئة المستهدفة (مثال: طلاب سنة أولى - رابعة)" value={form.targetYearsOrGroups} onChange={(e) => update('targetYearsOrGroups', e.target.value)} />
            <select className="osrty-input" value={form.regularMeetingDay} onChange={(e) => update('regularMeetingDay', e.target.value)}>
              {DAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <input className="osrty-input" type="time" value={form.regularMeetingStartTime} onChange={(e) => update('regularMeetingStartTime', e.target.value)} />
            <input className="osrty-input" type="number" placeholder="مدة الاجتماع (دقيقة)" value={form.regularMeetingDurationMinutes} onChange={(e) => update('regularMeetingDurationMinutes', Number(e.target.value))} />
            <input className="osrty-input" placeholder="مكان الاجتماع المعتاد" value={form.usualLocation} onChange={(e) => update('usualLocation', e.target.value)} />
          </div>
        </section>
        {error && <p className="text-burgundy text-sm">{error}</p>}
        <button className="osrty-btn-primary w-full" disabled={busy}>{busy ? '...جاري الإرسال' : 'إرسال الطلب'}</button>
      </form>
    </div>
  );
}
