import React, { useEffect, useState } from 'react';
import api from '../api.js';

export function AdminsManagement() {
  const [admins, setAdmins] = useState([]);
  const [error, setError] = useState('');

  function load() {
    api.get('/admin/admins').then((res) => setAdmins(res.data.admins)).catch((err) => setError(err.message));
  }
  useEffect(load, []);

  async function handleDeactivate(id) {
    if (!confirm('هل أنت متأكد من إيقاف هذا الحساب؟')) return;
    try {
      await api.patch(`/admin/admins/${id}/deactivate`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-deepblue">إدارة المشرفين</h1>
      {error && <p className="text-burgundy">{error}</p>}
      <div className="space-y-2">
        {admins.map((a) => (
          <div key={a._id} className="osrty-card flex justify-between items-center">
            <div>
              <p className="font-semibold">{a.fullName}</p>
              <p className="text-sm text-ink/60">{a.email} · {a.role}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-xs px-2 py-1 rounded-full ${a.status === 'ACTIVE' ? 'bg-deepblue/10 text-deepblue' : 'bg-burgundy/10 text-burgundy'}`}>{a.status}</span>
              {a.status === 'ACTIVE' && a.role !== 'SUPER_ADMIN' && (
                <button className="text-xs text-burgundy hover:underline" onClick={() => handleDeactivate(a._id)}>إيقاف</button>
              )}
            </div>
          </div>
        ))}
        {admins.length === 0 && <p className="text-ink/50">لا يوجد مشرفون بعد.</p>}
      </div>
    </div>
  );
}

export function RecoveryManagement() {
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  function load() {
    api.get('/admin/recovery-requests').then((res) => setRequests(res.data.requests)).catch((err) => setError(err.message));
  }
  useEffect(load, []);

  async function approve(id) {
    try {
      await api.post(`/admin/recovery-requests/${id}/approve`);
      setMessage('تمت الموافقة. يمكن للمستخدم الآن استخدام رابط إعادة التعيين.');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-deepblue">طلبات استرجاع الحساب</h1>
      <p className="text-sm text-ink/60">طلبات إعادة تعيين كلمة مرور Super Admin تحتاج موافقة مشرف عام آخر قبل تفعيل الرابط.</p>
      {error && <p className="text-burgundy">{error}</p>}
      {message && <p className="text-deepblue">{message}</p>}
      <div className="space-y-2">
        {requests.map((r) => (
          <div key={r._id} className="osrty-card flex justify-between items-center">
            <div>
              <p className="font-semibold">{r.user?.fullName}</p>
              <p className="text-sm text-ink/60">{r.user?.email} · {r.user?.role}</p>
            </div>
            <button className="osrty-btn-primary text-sm" onClick={() => approve(r._id)}>موافقة</button>
          </div>
        ))}
        {requests.length === 0 && <p className="text-ink/50">لا توجد طلبات معلقة.</p>}
      </div>
    </div>
  );
}
