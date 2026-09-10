import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api.js';

export default function ServantDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/dashboard/servant').then((res) => setData(res.data)).catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="text-burgundy">{error}</p>;
  if (!data) return <p className="text-ink/50">...جاري التحميل</p>;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">أهلاً بك في خدمتك 🙏</h1>

      <div className="osrty-card">
        <h2 className="font-display font-semibold text-deepblue mb-2">الاجتماع القادم</h2>
        {data.nextMeeting ? (
          <div>
            <p className="font-semibold">{data.nextMeeting.title || 'اجتماع الأسرة'}</p>
            <p className="text-ink/60 text-sm">{new Date(data.nextMeeting.date).toLocaleDateString('ar-EG')} · {data.nextMeeting.startTime}</p>
            {data.nextMeeting.responsibleServant && (
              <p className="text-ink/60 text-sm">المسؤول: {data.nextMeeting.responsibleServant.fullName}</p>
            )}
          </div>
        ) : (
          <p className="text-ink/50">لا يوجد اجتماع قادم مجدول.</p>
        )}
      </div>

      <div className="osrty-card text-center">
        <div className="text-2xl font-display font-extrabold text-deepblue">{data.beneficiaryCount}</div>
        <div className="text-sm text-ink/60">عدد المخدومين في الأسرة</div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link to="/scanner" className="osrty-btn-primary">ماسح QR للحضور</Link>
        <Link to="/secretary/beneficiaries" className="osrty-btn-outline">عرض المخدومين</Link>
        <Link to="/secretary/meetings" className="osrty-btn-outline">عرض الاجتماعات</Link>
        <Link to="/view-plans" className="osrty-btn-outline">عرض الخطط</Link>
      </div>
    </div>
  );
}
