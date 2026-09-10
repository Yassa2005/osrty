import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api.js';

const ROLE_LABELS = {
  FAMILY_SERVANT: 'خادم',
  FAMILY_SECRETARY: 'أمين الأسرة',
};

function Row({ label, value }) {
  return (
    <div className="flex flex-col gap-1 border-b border-black/5 py-3 last:border-b-0">
      <span className="text-xs text-ink/50">{label}</span>
      <span className="font-medium break-words">{value || '—'}</span>
    </div>
  );
}

export default function ServantProfile() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/servants/${id}/profile`)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message));
  }, [id]);

  if (error) return <div className="osrty-card text-burgundy">{error}</div>;
  if (!data) return <div className="osrty-card text-ink/50">...جاري تحميل البروفايل</div>;

  const { servant, family, membership } = data;
  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-ink/50">الخدام ← البروفايل</p>
          <h1 className="font-display text-2xl font-bold text-deepblue mt-1">بروفايل الخادم</h1>
        </div>
        <Link to="/secretary/servants" className="osrty-btn-outline">العودة للخدام</Link>
      </div>

      <section className="osrty-card">
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-20 h-20 rounded-full bg-deepblue text-gold flex items-center justify-center font-display text-3xl font-bold shrink-0 overflow-hidden">
            {servant.profileImageUrl ? <img src={servant.profileImageUrl} alt={servant.fullName} className="w-full h-full object-cover" /> : servant.fullName?.[0] || '?'}
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-deepblue">{servant.fullName}</h2>
            <p className="text-sm text-ink/60">{ROLE_LABELS[servant.role] || servant.role} · {servant.roleInFamily || 'خادم'}</p>
            <p className="text-xs text-ink/50 mt-1">حالة الحساب: {servant.status}</p>
          </div>
        </div>
      </section>

      <section className="osrty-card">
        <h2 className="font-display font-semibold text-deepblue mb-2">بيانات التواصل</h2>
        <Row label="البريد الإلكتروني" value={servant.email} />
        <Row label="رقم الهاتف" value={servant.phone} />
        <Row label="الدور في الأسرة" value={servant.roleInFamily} />
      </section>

      <section className="osrty-card">
        <h2 className="font-display font-semibold text-deepblue mb-2">الدراسة</h2>
        <Row label="الجامعة" value={servant.university} />
        <Row label="الكلية" value={servant.faculty} />
        <Row label="الفرقة الدراسية" value={servant.yearOrGrade} />
      </section>

      <section className="osrty-card">
        <h2 className="font-display font-semibold text-deepblue mb-2">الأسرة والخدمة</h2>
        <Row label="الأسرة" value={family?.name} />
        <Row label="الكنيسة" value={family?.church} />
        <Row label="يوم الاجتماع" value={family?.regularMeetingDay} />
        <Row label="وقت الاجتماع" value={family?.regularMeetingStartTime} />
        <Row label="حالة العضوية" value={membership?.status} />
      </section>
    </div>
  );
}
