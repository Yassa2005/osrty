import React, { useEffect, useState } from 'react';
import api from '../api.js';

function StatCard({ label, value }) {
  return (
    <div className="osrty-card text-center">
      <div className="text-3xl font-display font-extrabold text-deepblue">{value ?? '-'}</div>
      <div className="text-sm text-ink/60 mt-1">{label}</div>
    </div>
  );
}

function RequestCard({ req, kind, onApprove, onReject }) {
  const [reason, setReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  const name = kind === 'family' ? req.applicantFullName : req.fullName;
  const email = kind === 'family' ? req.applicantEmail : req.email;
  const nationalId = kind === 'family' ? req.applicantNationalId : req.nationalId;

  return (
    <div className="osrty-card">
      <div className="flex justify-between items-start">
        <div>
          <p className="font-display font-semibold">{name}</p>
          <p className="text-sm text-ink/60">{email} · {nationalId}</p>
          {kind === 'family' && <p className="text-sm text-ink/70 mt-1">الأسرة: {req.familyName} — {req.church}</p>}
          <p className="text-xs text-ink/40 mt-1">تاريخ التقديم: {new Date(req.createdAt).toLocaleDateString('ar-EG')}</p>
        </div>
        <div className="flex gap-2">
          <button className="osrty-btn-primary text-sm" onClick={() => onApprove(req._id)}>موافقة</button>
          <button className="osrty-btn-outline text-sm border-burgundy text-burgundy" onClick={() => setShowReject((s) => !s)}>رفض</button>
        </div>
      </div>
      {showReject && (
        <div className="mt-3 flex gap-2">
          <input className="osrty-input" placeholder="سبب الرفض" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button className="osrty-btn-outline border-burgundy text-burgundy" onClick={() => reason && onReject(req._id, reason)}>تأكيد الرفض</button>
        </div>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [familyRequests, setFamilyRequests] = useState([]);
  const [adminRequests, setAdminRequests] = useState([]);
  const [error, setError] = useState('');

  async function load() {
    try {
      const [a, fr, ar] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/admin/family-requests?status=PENDING'),
        api.get('/admin/admin-requests?status=PENDING'),
      ]);
      setAnalytics(a.data);
      setFamilyRequests(fr.data.requests);
      setAdminRequests(ar.data.requests);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function approveFamily(id) {
    await api.post(`/admin/family-requests/${id}/approve`);
    load();
  }
  async function rejectFamily(id, reason) {
    await api.post(`/admin/family-requests/${id}/reject`, { reason });
    load();
  }
  async function approveAdmin(id) {
    await api.post(`/admin/admin-requests/${id}/approve`);
    load();
  }
  async function rejectAdmin(id, reason) {
    await api.post(`/admin/admin-requests/${id}/reject`, { reason });
    load();
  }

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-deepblue">لوحة تحكم الإدارة</h1>
      {error && <p className="text-burgundy">{error}</p>}

      {analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label="إجمالي الأسر" value={analytics.totalFamilies} />
          <StatCard label="الأسر النشطة" value={analytics.activeFamilies} />
          <StatCard label="طلبات أسر معلقة" value={analytics.pendingFamilyRequests} />
          <StatCard label="إجمالي الخدام" value={analytics.totalServants} />
          <StatCard label="إجمالي المخدومين" value={analytics.totalBeneficiaries} />
          <StatCard label="طلبات Admin معلقة" value={analytics.pendingAdminRequests} />
        </div>
      )}

      <section>
        <h2 className="font-display text-lg font-semibold text-deepblue mb-3">طلبات إنشاء أسر معلقة</h2>
        <div className="space-y-3">
          {familyRequests.length === 0 && <p className="text-ink/50">لا توجد طلبات معلقة.</p>}
          {familyRequests.map((r) => (
            <RequestCard key={r._id} req={r} kind="family" onApprove={approveFamily} onReject={rejectFamily} />
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-lg font-semibold text-deepblue mb-3">طلبات صلاحية Admin معلقة</h2>
        <div className="space-y-3">
          {adminRequests.length === 0 && <p className="text-ink/50">لا توجد طلبات معلقة.</p>}
          {adminRequests.map((r) => (
            <RequestCard key={r._id} req={r} kind="admin" onApprove={approveAdmin} onReject={rejectAdmin} />
          ))}
        </div>
      </section>
    </div>
  );
}
