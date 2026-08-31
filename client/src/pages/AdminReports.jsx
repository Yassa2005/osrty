import React, { useEffect, useState } from 'react';
import api from '../api.js';

function Stat({ label, value }) {
  return (
    <div className="osrty-card text-center">
      <div className="text-2xl font-display font-extrabold text-deepblue">{value ?? '-'}</div>
      <div className="text-sm text-ink/60 mt-1">{label}</div>
    </div>
  );
}

export default function AdminReports() {
  const [analytics, setAnalytics] = useState(null);
  const [families, setFamilies] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/admin/analytics'), api.get('/admin/families')])
      .then(([a, f]) => {
        setAnalytics(a.data);
        setFamilies(f.data.families);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">تقارير النظام</h1>
      {error && <p className="text-burgundy">{error}</p>}

      {analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Stat label="إجمالي الأسر" value={analytics.totalFamilies} />
          <Stat label="الأسر النشطة" value={analytics.activeFamilies} />
          <Stat label="إجمالي الخدام" value={analytics.totalServants} />
          <Stat label="إجمالي المخدومين" value={analytics.totalBeneficiaries} />
          <Stat label="طلبات أسر معلقة" value={analytics.pendingFamilyRequests} />
          <Stat label="طلبات Admin معلقة" value={analytics.pendingAdminRequests} />
        </div>
      )}

      <div className="osrty-card overflow-x-auto">
        <h2 className="font-display font-semibold mb-3">الأسر حسب الحالة</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-right text-ink/50 border-b"><th className="py-2">الأسرة</th><th>الكنيسة</th><th>السنة الحالية</th><th>الحالة</th></tr>
          </thead>
          <tbody>
            {families.map((f) => (
              <tr key={f._id} className="border-b border-black/5">
                <td className="py-2">{f.name}</td>
                <td>{f.church}</td>
                <td>{f.currentFamilyYear?.label || '—'}</td>
                <td>{f.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {families.length === 0 && <p className="text-ink/50 py-4">لا توجد أسر بعد.</p>}
      </div>
    </div>
  );
}
