import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api.js';

export default function SecretaryDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/dashboard/secretary').then((res) => setData(res.data)).catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="text-burgundy">{error}</p>;
  if (!data) return <p className="text-ink/50">...جاري التحميل</p>;

  const pct = (x) => (x === null || x === undefined ? '—' : `${Math.round(x * 100)}%`);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-deepblue">{data.family.name}</h1>
        <p className="text-ink/60">{data.family.currentFamilyYear?.label} · {data.family.church}</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="osrty-card text-center">
          <div className="text-2xl font-display font-extrabold text-deepblue">{data.servantCount}</div>
          <div className="text-sm text-ink/60">الخدام</div>
        </div>
        <div className="osrty-card text-center">
          <div className="text-2xl font-display font-extrabold text-deepblue">{data.beneficiaryCount}</div>
          <div className="text-sm text-ink/60">المخدومين</div>
        </div>
        <div className="osrty-card text-center">
          <div className="text-2xl font-display font-extrabold text-gold">{pct(data.prayerAttendanceRate)}</div>
          <div className="text-sm text-ink/60">نسبة حضور الصلاة</div>
        </div>
        <div className="osrty-card text-center">
          <div className="text-2xl font-display font-extrabold text-gold">{pct(data.meetingAttendanceRate)}</div>
          <div className="text-sm text-ink/60">نسبة حضور الاجتماع</div>
        </div>
      </div>

      <div className="osrty-card">
        <h2 className="font-display font-semibold text-deepblue mb-2">الاجتماع القادم</h2>
        {data.nextMeeting ? (
          <div>
            <p className="font-semibold">{data.nextMeeting.title || 'اجتماع الأسرة'}</p>
            <p className="text-ink/60 text-sm">{new Date(data.nextMeeting.date).toLocaleDateString('ar-EG')} · {data.nextMeeting.startTime}</p>
            <Link to={`/secretary/meetings/${data.nextMeeting._id}`} className="osrty-btn-outline inline-block mt-3 text-sm">عرض التفاصيل</Link>
          </div>
        ) : (
          <p className="text-ink/50">لا يوجد اجتماع قادم مجدول.</p>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link to="/secretary/servants" className="osrty-btn-primary">إضافة خادم</Link>
        <Link to="/secretary/beneficiaries" className="osrty-btn-primary">إضافة مخدوم</Link>
        <Link to="/secretary/plans" className="osrty-btn-gold">إنشاء خطة خدمة</Link>
        <Link to="/view-plans" className="osrty-btn-outline">عرض الخطط</Link>
        <Link to="/scanner" className="osrty-btn-outline">ماسح QR للحضور</Link>
      </div>
    </div>
  );
}
