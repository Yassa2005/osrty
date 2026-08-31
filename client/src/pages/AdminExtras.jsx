import React, { useEffect, useState } from 'react';
import api from '../api.js';

export function AdminFamilies() {
  const [families, setFamilies] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/families').then((res) => setFamilies(res.data.families)).catch((err) => setError(err.message));
  }, []);

  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-deepblue mb-4">الأسر المسجلة</h1>
      {error && <p className="text-burgundy">{error}</p>}
      <div className="grid sm:grid-cols-2 gap-4">
        {families.map((f) => (
          <div key={f._id} className="osrty-card">
            <p className="font-display font-semibold">{f.name}</p>
            <p className="text-sm text-ink/60">{f.church}</p>
            {f.currentFamilyYear && <p className="text-xs text-ink/40 mt-1">السنة الحالية: {f.currentFamilyYear.label}</p>}
            <span className={`inline-block mt-2 text-xs px-2 py-0.5 rounded-full ${f.status === 'ACTIVE' ? 'bg-deepblue/10 text-deepblue' : 'bg-black/5 text-ink/50'}`}>
              {f.status}
            </span>
          </div>
        ))}
        {families.length === 0 && <p className="text-ink/50">لا توجد أسر بعد.</p>}
      </div>
    </div>
  );
}

export function AdminLibrary() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: '', description: '', category: 'BOOKS', url: '' });
  const [error, setError] = useState('');

  function load() {
    api.get('/library').then((res) => setItems(res.data.items)).catch((err) => setError(err.message));
  }
  useEffect(load, []);

  async function handleAdd(e) {
    e.preventDefault();
    try {
      await api.post('/library', form);
      setForm({ title: '', description: '', category: 'BOOKS', url: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">المكتبة</h1>
      <form onSubmit={handleAdd} className="osrty-card grid sm:grid-cols-2 gap-3">
        <input className="osrty-input" placeholder="العنوان" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <select className="osrty-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {['BOOKS', 'SOURCES', 'SPEAKERS', 'VIDEOS', 'DISCUSSIONS', 'MEETING_IDEAS', 'CHURCH_NEWS'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input className="osrty-input sm:col-span-2" placeholder="الوصف" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <input className="osrty-input sm:col-span-2" placeholder="رابط (اختياري)" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
        <button className="osrty-btn-primary sm:col-span-2">إضافة للمكتبة</button>
      </form>
      {error && <p className="text-burgundy">{error}</p>}
      <div className="grid sm:grid-cols-2 gap-4">
        {items.map((i) => (
          <div key={i._id} className="osrty-card">
            <span className="text-xs text-gold-light bg-deepblue px-2 py-0.5 rounded-full">{i.category}</span>
            <p className="font-display font-semibold mt-2">{i.title}</p>
            {i.description && <p className="text-sm text-ink/60 mt-1">{i.description}</p>}
          </div>
        ))}
      </div>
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
