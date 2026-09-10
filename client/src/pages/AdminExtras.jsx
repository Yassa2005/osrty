import React, { useEffect, useState } from 'react';
import api from '../api.js';

export function AdminFamilies() {
  const [families, setFamilies] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/families').then((res) => setFamilies(res.data.families || [])).catch((err) => setError(err.message));
  }, []);

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-bold text-deepblue">إدارة الأسر</h1>
        <p className="text-sm text-ink/60 mt-1">عرض حقيقي لأسر النظام مع إمكانية فتح التفاصيل والتقارير.</p>
      </div>
      {error && <p className="osrty-card text-burgundy">{error}</p>}
      <div className="grid md:grid-cols-2 gap-4">
        {families.map((f) => (
          <div key={f._id} className="osrty-card transition-transform duration-200 hover:-translate-y-1">
            <div className="flex justify-between gap-3">
              <div>
                <p className="font-display font-semibold text-lg text-deepblue">{f.name}</p>
                <p className="text-sm text-ink/60">{f.church}</p>
                <p className="text-xs text-ink/50 mt-2">الأمين: {f.secretary?.fullName || '—'}</p>
              </div>
              <span className={`text-xs h-fit px-2 py-1 rounded-full ${f.status === 'ACTIVE' ? 'bg-deepblue/10 text-deepblue' : 'bg-black/5 text-ink/50'}`}>{f.status}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-4">
              <div className="bg-cream rounded-lg p-2 text-center"><b>{f.stats?.servants || 0}</b><div className="text-[11px] text-ink/50">خدام</div></div>
              <div className="bg-cream rounded-lg p-2 text-center"><b>{f.stats?.beneficiaries || 0}</b><div className="text-[11px] text-ink/50">مخدومين</div></div>
              <div className="bg-cream rounded-lg p-2 text-center"><b>{f.stats?.plans || 0}</b><div className="text-[11px] text-ink/50">خطط</div></div>
            </div>
            <a href={`/admin/families/${f._id}`} className="osrty-btn-primary inline-block mt-4 text-sm">فتح ملف الأسرة</a>
          </div>
        ))}
      </div>
      {families.length === 0 && <p className="text-ink/50">لا توجد أسر بعد.</p>}
    </div>
  );
}

export function AdminLibrary() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  function load() {
    api.get('/library').then((res) => setItems(res.data.items || [])).catch((err) => setError(err.message));
  }
  useEffect(load, []);

  async function removeItem(id) {
    if (!window.confirm('حذف هذا المحتوى من المكتبة؟')) return;
    try { await api.delete(`/library/${id}`); load(); } catch (err) { setError(err.message); }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div><h1 className="font-display text-2xl font-bold text-deepblue">إدارة المكتبة</h1><p className="text-sm text-ink/60 mt-1">الإدارة ترى كل المحتوى العام والخاص ويمكنها حذف أي محتوى غير مناسب.</p></div>
      {error && <p className="osrty-card text-burgundy">{error}</p>}
      <div className="grid md:grid-cols-2 gap-4">
        {items.map((i) => (
          <div key={i._id} className="osrty-card">
            <div className="flex flex-wrap gap-2"><span className="text-xs px-2 py-1 rounded-full bg-deepblue/10 text-deepblue">{i.category}</span><span className="text-xs px-2 py-1 rounded-full bg-gold/15">{i.visibility === 'PUBLIC' ? 'عام' : 'خاص'}</span></div>
            <p className="font-display font-semibold mt-2">{i.title}</p>
            {i.description && <p className="text-sm text-ink/60 mt-1">{i.description}</p>}
            <p className="text-xs text-ink/50 mt-2">أضافه: {i.createdBy?.fullName || '—'} · الأسرة: {i.family?.name || 'عام'}</p>
            <button className="osrty-btn-outline text-sm text-burgundy border-burgundy mt-3" onClick={() => removeItem(i._id)}>حذف من المكتبة</button>
          </div>
        ))}
      </div>
      {items.length === 0 && <p className="text-ink/50">لا يوجد محتوى.</p>}
    </div>
  );
}

export function AdminAuditLog() {
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    api.get('/admin/audit-logs?limit=100').then((res) => setLogs(res.data.logs));
  }, []);

  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-deepblue mb-4">سجل النشاط</h1>
      <div className="osrty-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-right text-ink/50 border-b">
              <th className="py-2 pl-3">الوقت</th>
              <th className="py-2 pl-3">المستخدم</th>
              <th className="py-2 pl-3">الإجراء</th>
              <th className="py-2">الكيان</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l._id} className="border-b border-black/5">
                <td className="py-2 pl-3 text-ink/60">{new Date(l.createdAt).toLocaleString('ar-EG')}</td>
                <td className="py-2 pl-3">{l.actor?.fullName || 'System'} ({l.actorRole})</td>
                <td className="py-2 pl-3 font-mono text-xs">{l.action}</td>
                <td className="py-2">{l.entityType}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {logs.length === 0 && <p className="text-ink/50 py-4">لا يوجد نشاط بعد.</p>}
      </div>
    </div>
  );
}
