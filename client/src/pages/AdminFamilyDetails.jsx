import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api.js';

function Stat({ label, value }) {
  return <div className="osrty-card text-center"><div className="text-2xl font-display font-extrabold text-deepblue">{value ?? 0}</div><div className="text-xs text-ink/60 mt-1">{label}</div></div>;
}

export default function AdminFamilyDetails() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/admin/families/${id}/overview`).then((res) => setData(res.data)).catch((err) => setError(err.message));
  }, [id]);

  if (error) return <p className="text-burgundy">{error}</p>;
  if (!data) return <p className="text-ink/50">...جاري التحميل</p>;

  const { family, secretary, stats, servants, beneficiaries, plans, meetings, reports, library } = data;
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap justify-between items-start gap-3">
        <div><p className="text-sm text-ink/50">الإدارة ← الأسر</p><h1 className="font-display text-2xl font-bold text-deepblue mt-1">{family.name}</h1><p className="text-ink/60">{family.church}</p></div>
        <Link to="/admin/families" className="osrty-btn-outline">العودة للأسر</Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="الخدام النشطون" value={stats.activeServants} />
        <Stat label="المخدومون" value={stats.activeBeneficiaries} />
        <Stat label="الخطط" value={stats.plans} />
        <Stat label="الاجتماعات" value={stats.meetings} />
      </div>

      <section className="grid lg:grid-cols-2 gap-4">
        <div className="osrty-card"><h2 className="font-display font-semibold text-deepblue mb-2">أمين الأسرة</h2>{secretary ? <><p className="font-semibold">{secretary.fullName}</p><p className="text-sm text-ink/60">{secretary.email}</p><p className="text-sm text-ink/60">{secretary.phone}</p></> : <p className="text-ink/50">لا يوجد أمين مرتبط.</p>}</div>
        <div className="osrty-card"><h2 className="font-display font-semibold text-deepblue mb-2">بيانات الخدمة</h2><p className="text-sm">السنة الحالية: {family.currentFamilyYear?.label || '—'}</p><p className="text-sm">الاجتماع: {family.regularMeetingDay || '—'} {family.regularMeetingStartTime || ''}</p><p className="text-sm">المكان: {family.usualLocation || '—'}</p></div>
      </section>

      <section className="osrty-card overflow-x-auto"><h2 className="font-display font-semibold text-deepblue mb-3">الخدام</h2><table className="w-full text-sm"><thead><tr className="border-b text-right text-ink/50"><th className="py-2">الاسم</th><th>البريد</th><th>الحالة</th><th>الدور</th></tr></thead><tbody>{servants.map((s) => <tr key={s._id} className="border-b border-black/5"><td className="py-2">{s.fullName}</td><td>{s.email}</td><td>{s.status}</td><td>{s.roleInFamily || s.role}</td></tr>)}</tbody></table>{servants.length === 0 && <p className="text-ink/50 py-3">لا يوجد خدام.</p>}</section>

      <section className="osrty-card overflow-x-auto"><h2 className="font-display font-semibold text-deepblue mb-3">المخدومون</h2><table className="w-full text-sm"><thead><tr className="border-b text-right text-ink/50"><th className="py-2">الاسم</th><th>الهاتف</th><th>الجامعة</th><th>الحالة</th></tr></thead><tbody>{beneficiaries.map((b) => <tr key={b._id} className="border-b border-black/5"><td className="py-2">{b.fullName}</td><td>{b.phone}</td><td>{b.university || '—'}</td><td>{b.status || 'ACTIVE'}</td></tr>)}</tbody></table>{beneficiaries.length === 0 && <p className="text-ink/50 py-3">لا يوجد مخدومون.</p>}</section>

      <section className="grid lg:grid-cols-2 gap-4">
        <div className="osrty-card"><h2 className="font-display font-semibold text-deepblue mb-3">التقارير</h2><div className="grid grid-cols-2 gap-2"><Stat label="الاجتماعات المكتملة" value={reports.completedMeetings} /><Stat label="الحضور المسجل" value={reports.attendanceRecords} /><Stat label="خطط نشطة" value={reports.activePlans} /><Stat label="نسبة الحضور" value={`${Math.round((reports.attendanceRate || 0) * 100)}%`} /></div></div>
        <div className="osrty-card"><h2 className="font-display font-semibold text-deepblue mb-3">المكتبة</h2><p className="text-2xl font-display font-extrabold text-deepblue">{library.total}</p><p className="text-sm text-ink/60">محتوى مضاف من هذه الأسرة</p><p className="text-sm mt-2">عام: {library.publicCount} · خاص: {library.privateCount}</p></div>
      </section>

      <section className="osrty-card"><h2 className="font-display font-semibold text-deepblue mb-3">آخر الخطط والاجتماعات</h2><div className="grid lg:grid-cols-2 gap-4"><div><h3 className="font-semibold mb-2">الخطط</h3>{plans.slice(0, 8).map((p) => <div key={p._id} className="py-2 border-b border-black/5"><p className="font-medium">{p.name || p.type}</p><p className="text-xs text-ink/50">{new Date(p.startDate).toLocaleDateString('ar-EG')} → {new Date(p.endDate).toLocaleDateString('ar-EG')}</p></div>)}{plans.length === 0 && <p className="text-sm text-ink/50">لا توجد خطط.</p>}</div><div><h3 className="font-semibold mb-2">الاجتماعات</h3>{meetings.slice(0, 8).map((m) => <div key={m._id} className="py-2 border-b border-black/5"><p className="font-medium">{m.title || 'اجتماع بدون عنوان'}</p><p className="text-xs text-ink/50">{new Date(m.date).toLocaleDateString('ar-EG')} · {m.status}</p></div>)}{meetings.length === 0 && <p className="text-sm text-ink/50">لا توجد اجتماعات.</p>}</div></div></section>
    </div>
  );
}
