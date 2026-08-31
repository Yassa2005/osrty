import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

const DAYS = {
  SUN: 'الأحد', MON: 'الاثنين', TUE: 'الثلاثاء', WED: 'الأربعاء', THU: 'الخميس', FRI: 'الجمعة', SAT: 'السبت',
};

export default function FamilyProfile() {
  const { user } = useAuth();
  const isSecretary = user.role === 'FAMILY_SECRETARY';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [savedMsg, setSavedMsg] = useState('');

  function load() {
    api.get('/family/mine').then((res) => {
      setData(res.data);
      setForm({
        targetYearsOrGroups: res.data.family.targetYearsOrGroups || '',
        regularMeetingDay: res.data.family.regularMeetingDay || 'FRI',
        regularMeetingStartTime: res.data.family.regularMeetingStartTime || '18:00',
        regularMeetingDurationMinutes: res.data.family.regularMeetingDurationMinutes || 90,
        usualLocation: res.data.family.usualLocation || '',
      });
    }).catch((err) => setError(err.message));
  }
  useEffect(load, []);

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    try {
      await api.patch('/family/mine', form);
      setSavedMsg('تم تحديث بيانات الأسرة.');
      setEditing(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (error) return <p className="text-burgundy">{error}</p>;
  if (!data) return <p className="text-ink/50">...جاري التحميل</p>;

  const { family, secretary, servantCount, beneficiaryCount } = data;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="font-display text-2xl font-bold text-deepblue">{family.name}</h1>
          <p className="text-ink/60">{family.church}</p>
        </div>
        {isSecretary && !editing && (
          <button className="osrty-btn-outline text-sm" onClick={() => setEditing(true)}>تعديل بيانات الأسرة</button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="osrty-card text-center">
          <div className="text-2xl font-display font-extrabold text-deepblue">{servantCount}</div>
          <div className="text-sm text-ink/60">الخدام النشطون</div>
        </div>
        <div className="osrty-card text-center">
          <div className="text-2xl font-display font-extrabold text-deepblue">{beneficiaryCount}</div>
          <div className="text-sm text-ink/60">المخدومين</div>
        </div>
      </div>

      <div className="osrty-card">
        <h2 className="font-display font-semibold text-deepblue mb-2">سنة الخدمة الحالية</h2>
        {family.currentFamilyYear ? (
          <div>
            <p className="font-semibold">{family.currentFamilyYear.label}</p>
            <p className="text-sm text-ink/60">
              بدأت في {new Date(family.currentFamilyYear.startDate).toLocaleDateString('ar-EG')} · الحالة: {family.currentFamilyYear.status}
            </p>
          </div>
        ) : (
          <p className="text-ink/50">لا توجد سنة خدمة نشطة.</p>
        )}
      </div>

      {secretary && (
        <div className="osrty-card">
          <h2 className="font-display font-semibold text-deepblue mb-2">أمين الأسرة</h2>
          <p className="font-semibold">{secretary.fullName}</p>
          <p className="text-sm text-ink/60">{secretary.phone} · {secretary.email}</p>
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSave} className="osrty-card space-y-3">
          <h2 className="font-display font-semibold text-deepblue">تعديل بيانات الأسرة</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input className="osrty-input sm:col-span-2" placeholder="الفئة المستهدفة" value={form.targetYearsOrGroups} onChange={(e) => setForm({ ...form, targetYearsOrGroups: e.target.value })} />
            <select className="osrty-input" value={form.regularMeetingDay} onChange={(e) => setForm({ ...form, regularMeetingDay: e.target.value })}>
              {Object.entries(DAYS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <input className="osrty-input" type="time" value={form.regularMeetingStartTime} onChange={(e) => setForm({ ...form, regularMeetingStartTime: e.target.value })} />
            <input className="osrty-input" type="number" placeholder="مدة الاجتماع (دقيقة)" value={form.regularMeetingDurationMinutes} onChange={(e) => setForm({ ...form, regularMeetingDurationMinutes: Number(e.target.value) })} />
            <input className="osrty-input" placeholder="مكان الاجتماع" value={form.usualLocation} onChange={(e) => setForm({ ...form, usualLocation: e.target.value })} />
          </div>
          {error && <p className="text-burgundy text-sm">{error}</p>}
          <div className="flex gap-2">
            <button className="osrty-btn-primary">حفظ</button>
            <button type="button" className="osrty-btn-outline" onClick={() => setEditing(false)}>إلغاء</button>
          </div>
        </form>
      ) : (
        <div className="osrty-card">
          <h2 className="font-display font-semibold text-deepblue mb-2">تفاصيل الاجتماع المنتظم</h2>
          {savedMsg && <p className="text-deepblue text-sm mb-2">{savedMsg}</p>}
          <div className="grid sm:grid-cols-2 gap-2 text-sm text-ink/70">
            <p><span className="text-ink/50">اليوم:</span> {DAYS[family.regularMeetingDay] || '—'}</p>
            <p><span className="text-ink/50">الوقت:</span> {family.regularMeetingStartTime || '—'}</p>
            <p><span className="text-ink/50">المدة:</span> {family.regularMeetingDurationMinutes || '—'} دقيقة</p>
            <p><span className="text-ink/50">المكان:</span> {family.usualLocation || '—'}</p>
            <p className="sm:col-span-2"><span className="text-ink/50">الفئة المستهدفة:</span> {family.targetYearsOrGroups || '—'}</p>
          </div>
        </div>
      )}
    </div>
  );
}
