import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

const initialForm = { fullName: '', nationalId: '', phone: '', email: '', university: '', faculty: '', yearOrGrade: '', roleInFamily: '' };
function normalizeEgyptPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `20${digits.slice(1)}`;
  return digits;
}

export default function Servants() {
  const { user } = useAuth();
  const [servants, setServants] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [activation, setActivation] = useState(null);
  const [qrFor, setQrFor] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() { try { const res = await api.get(`/servants?familyId=${user.family}`); setServants(res.data.servants || []); } catch (err) { setError(err.message); } }
  useEffect(() => { load(); }, []);

  function showActivation(res, servant) {
    setActivation({ link: res.data.activationLink, phone: servant.phone, email: servant.email, emailSent: res.data.emailSent });
    setMessage(res.data.messageAr || 'تمت إضافة الخادم.');
  }
  function sendWhatsApp() {
    if (!activation?.link) return;
    const phone = normalizeEgyptPhone(activation.phone);
    const text = `مرحبًا، تم إنشاء حسابك في OSRTY. لتفعيل الحساب وإنشاء كلمة المرور افتح الرابط:\n${activation.link}`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }
  async function handleAdd(e) {
    e.preventDefault(); setError(''); setMessage(''); setActivation(null); setBusy(true);
    try { const res = await api.post('/servants', form); showActivation(res, form); setForm(initialForm); await load(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function resendActivation(servant) {
    setError(''); setMessage(''); setActivation(null);
    try { const res = await api.post(`/servants/${servant._id}/resend-activation`); setMessage(res.data.messageAr || 'تم إعادة الإرسال.'); setActivation({ link: res.data.activationLink, phone: servant.phone, email: servant.email, emailSent: true }); }
    catch (err) { setError(err.message); }
  }
  async function handleDeactivate(id) {
    if (!confirm('هل أنت متأكد من إيقاف هذا الخادم؟ سيتم الاحتفاظ بسجله السابق.')) return;
    try { await api.patch(`/servants/${id}/deactivate`); await load(); } catch (err) { setError(err.message); }
  }
  async function showQr(id) { try { const res = await api.get(`/servants/${id}/qr`); setQrFor(res.data.qrDataUrl); } catch (err) { setError(err.message); } }

  const isSecretary = user.role === 'FAMILY_SECRETARY';
  return (
    <div className="page-shell space-y-6 animate-page-in">
      <div className="hero-panel"><div className="cross-crest">✝</div><div><p className="eyebrow">OSRTY · فريق الخدمة</p><h1 className="font-display text-3xl font-bold text-deepblue">الخدام</h1><p className="text-sm text-ink/60 mt-1">أضف خدامك، فعّل حساباتهم، واحتفظ برمز QR الخاص بكل خادم.</p></div></div>
      {isSecretary && <form onSubmit={handleAdd} className="osrty-card grid sm:grid-cols-2 gap-3 soft-enter">
        <h2 className="font-display font-semibold sm:col-span-2">إضافة خادم جديد</h2>
        <input className="osrty-input" placeholder="الاسم بالكامل" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <input className="osrty-input" placeholder="الرقم القومي" required value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
        <input className="osrty-input" placeholder="رقم الهاتف" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input className="osrty-input" placeholder="البريد الإلكتروني" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input className="osrty-input" placeholder="الجامعة" value={form.university} onChange={(e) => setForm({ ...form, university: e.target.value })} />
        <input className="osrty-input" placeholder="الكلية" value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })} />
        <input className="osrty-input" placeholder="الفرقة الدراسية" value={form.yearOrGrade} onChange={(e) => setForm({ ...form, yearOrGrade: e.target.value })} />
        <input className="osrty-input" placeholder="الدور في الأسرة" value={form.roleInFamily} onChange={(e) => setForm({ ...form, roleInFamily: e.target.value })} />
        {error && <p className="text-burgundy text-sm sm:col-span-2">{error}</p>}{message && <p className="text-deepblue text-sm sm:col-span-2">{message}</p>}
        <button className="osrty-btn-primary sm:col-span-2" disabled={busy}>{busy ? '...جاري الإضافة' : 'إضافة الخادم وإرسال التفعيل'}</button>
      </form>}

      {activation && <div className="osrty-card border-gold/40 bg-gold/5 space-y-3 animate-fade-up"><div className="flex items-start gap-3"><div className="text-2xl">✉️</div><div><h3 className="font-display font-semibold text-deepblue">تفعيل حساب الخادم</h3><p className="text-sm text-ink/70">{activation.emailSent ? `تم إرسال رابط التفعيل إلى ${activation.email}.` : 'لم يتم إرسال البريد؛ يمكنك إرساله للخادم على WhatsApp الآن.'}</p></div></div><div className="flex flex-wrap gap-2">{activation.link && <button type="button" className="osrty-btn-gold" onClick={sendWhatsApp}>فتح WhatsApp وإرسال الرابط</button>} {activation.link && <button type="button" className="osrty-btn-outline" onClick={() => navigator.clipboard?.writeText(activation.link)}>نسخ رابط التفعيل</button>}</div></div>}

      {qrFor && <div className="osrty-card text-center animate-fade-up"><img src={qrFor} alt="QR" className="mx-auto w-48 h-48 rounded-xl" /><button className="osrty-btn-outline mt-3" onClick={() => setQrFor(null)}>إغلاق</button></div>}
      {error && !isSecretary && <p className="text-burgundy">{error}</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{servants.map((s) => <div key={s._id} className="osrty-card lift-on-hover"><div className="flex justify-between items-start gap-3"><div><p className="font-display font-semibold">{s.fullName}</p><p className="text-sm text-ink/60">{s.roleInFamily || 'خادم'} · {s.university || '—'}</p><p className="text-xs text-ink/40 mt-1">{s.status}</p></div><div className="flex flex-col gap-1 items-end"><button className="text-xs text-deepblue hover:underline" onClick={() => showQr(s._id)}>عرض QR</button>{isSecretary && s.role === 'FAMILY_SERVANT' && s.status === 'PENDING_ACTIVATION' && <button className="text-xs text-gold hover:underline" onClick={() => resendActivation(s)}>إعادة إرسال التفعيل</button>}{isSecretary && s.role === 'FAMILY_SERVANT' && <button className="text-xs text-burgundy hover:underline" onClick={() => handleDeactivate(s._id)}>إيقاف</button>}</div></div></div>)}{servants.length === 0 && <p className="text-ink/50">لا يوجد خدام مسجلين بعد.</p>}</div>
    </div>
  );
}
