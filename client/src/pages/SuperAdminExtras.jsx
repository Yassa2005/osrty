import React, { useEffect, useState } from 'react';
import api from '../api.js';

const PERMS = [
  ['viewFamilies','عرض الأسر'],
  ['manageFamilies','إدارة بيانات الأسر'],
  ['viewReports','عرض التقارير'],
  ['viewLibrary','عرض المكتبة'],
  ['moderateLibrary','إدارة محتوى المكتبة'],
  ['viewAudit','سجل النشاط'],
];

export function AdminsManagement() {
  const [admins, setAdmins] = useState([]);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const load = () => api.get('/admin/admins').then((res) => setAdmins(res.data.admins || [])).catch((e) => setError(e.message));
  useEffect(load, []);
  async function toggle(id, key, value) { try { setError(''); setSaved(''); const res = await api.patch(`/admin/admins/${id}/permissions`, { [key]: value }); setAdmins((xs)=>xs.map(a=>a._id===id?res.data.admin:a)); setSaved('تم حفظ الصلاحية.'); } catch(e){setError(e.message);} }
  async function handleDeactivate(id) { if (!confirm('هل أنت متأكد من إيقاف هذا الحساب؟')) return; try { await api.patch(`/admin/admins/${id}/deactivate`); load(); } catch(e){setError(e.message);} }
  return <div className="space-y-5 animate-page-in">
    <div className="hero-panel gradient-border"><div className="cross-crest">✝</div><div><p className="eyebrow">SUPER ADMIN CONTROL</p><h1 className="font-display text-2xl font-extrabold text-deepblue">صلاحيات المشرفين</h1><p className="text-sm text-ink/60 mt-1">كل Admin لديه مفاتيح صلاحيات مستقلة، وأنت وحدك تتحكم بها.</p></div></div>
    {error && <p className="osrty-alert osrty-alert-error">{error}</p>}{saved && <p className="osrty-alert osrty-alert-success">{saved}</p>}
    <div className="space-y-4">{admins.filter(a=>a.role==='ADMIN').map(a=><div key={a._id} className="osrty-card lift-on-hover"><div className="flex items-center justify-between gap-3 mb-4"><div><p className="font-display font-bold text-deepblue">{a.fullName}</p><p className="text-sm text-ink/55">{a.email}</p></div><div className="flex items-center gap-2"><span className={`text-xs px-2.5 py-1 rounded-full ${a.status==='ACTIVE'?'bg-deepblue/10 text-deepblue':'bg-burgundy/10 text-burgundy'}`}>{a.status}</span>{a.status==='ACTIVE'&&<button className="text-xs text-burgundy hover:underline" onClick={()=>handleDeactivate(a._id)}>إيقاف</button>}</div></div><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">{PERMS.map(([key,label])=><label key={key} className="rounded-xl border border-black/5 bg-cream/60 p-3 flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={a.adminPermissions?.[key] !== false} onChange={e=>toggle(a._id,key,e.target.checked)}/><span className="text-sm">{label}</span></label>)}</div></div>)}{admins.filter(a=>a.role==='ADMIN').length===0&&<p className="text-ink/50">لا يوجد مشرفون لإدارتهم.</p>}</div>
  </div>;
}

export function RecoveryManagement() {
  const [requests, setRequests] = useState([]); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  function load(){api.get('/admin/recovery-requests').then((res)=>setRequests(res.data.requests||[])).catch((e)=>setError(e.message));} useEffect(load,[]);
  async function approve(id){try{await api.post(`/admin/recovery-requests/${id}/approve`);setMessage('تمت الموافقة.');load();}catch(e){setError(e.message);}}
  return <div className="space-y-4 animate-page-in"><h1 className="font-display text-2xl font-bold text-deepblue">طلبات استرجاع الحساب</h1><p className="text-sm text-ink/60">طلبات إعادة تعيين كلمة مرور Super Admin تحتاج موافقة مشرف عام آخر.</p>{error&&<p className="text-burgundy">{error}</p>}{message&&<p className="text-deepblue">{message}</p>}<div className="space-y-2">{requests.map(r=><div key={r._id} className="osrty-card flex justify-between items-center"><div><p className="font-semibold">{r.user?.fullName}</p><p className="text-sm text-ink/60">{r.user?.email} · {r.user?.role}</p></div><button className="osrty-btn-primary text-sm" onClick={()=>approve(r._id)}>موافقة</button></div>)}{requests.length===0&&<p className="text-ink/50">لا توجد طلبات معلقة.</p>}</div></div>;
}
