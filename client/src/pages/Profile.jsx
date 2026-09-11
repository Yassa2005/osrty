import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import api from '../api.js';

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => { const img = new Image(); img.onload = () => { const max = 720; const scale = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); resolve(c.toDataURL('image/jpeg', .82)); }; img.onerror = reject; img.src = reader.result; }; reader.onerror = reject; reader.readAsDataURL(file); });
}

const ROLE_LABEL = {
  SUPER_ADMIN: 'Super Admin · مشرف عام',
  ADMIN: 'Admin · إدارة',
  FAMILY_SECRETARY: 'أمين الأسرة · Secretary',
  FAMILY_SERVANT: 'خادم · Servant',
};

export default function Profile() {
  const { user, setUser } = useAuth();
  const { mode, setMode } = useLanguage();

  const [form, setForm] = useState({
    phone: user.phone || '',
    profileImageUrl: user.profileImageUrl || '',
    university: user.university || '',
    faculty: user.faculty || '',
    yearOrGrade: user.yearOrGrade || '',
  });
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [notifSettings, setNotifSettings] = useState(user.notificationSettings || { email: true, inApp: true });

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState('');
  const [pwError, setPwError] = useState('');

  async function handleImage(file) { if (!file) return; try { const image = await resizeImage(file); setForm((x) => ({ ...x, profileImageUrl: image })); } catch { setError('تعذر تجهيز الصورة.'); } }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    setBusy(true);
    try {
      const res = await api.patch('/profile/me', form);
      setUser({ ...user, ...res.data.user });
      setSavedMsg('تم حفظ التغييرات.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveNotifications(e) {
    e.preventDefault();
    try {
      const res = await api.patch('/notifications/settings', notifSettings);
      setUser({ ...user, ...res.data.user });
      setSavedMsg('تم تحديث إعدادات الإشعارات.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwError('');
    setPwMsg('');
    try {
      await api.post('/profile/change-password', pwForm);
      setPwMsg('تم تحديث كلمة المرور.');
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setPwError(err.message);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">الملف الشخصي</h1>

      <div className="osrty-card">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0"><div className="w-20 h-20 rounded-full overflow-hidden bg-deepblue text-gold flex items-center justify-center font-display text-2xl font-bold ring-4 ring-gold/20">{user.profileImageUrl ? <img src={user.profileImageUrl} alt="" className="w-full h-full object-cover" /> : (user.fullName?.[0] || '?')}</div></div>
          <div>
            <p className="font-display font-semibold text-lg">{user.fullName}</p>
            <p className="text-sm text-ink/60">{ROLE_LABEL[user.role]}</p>
            {user.familyName && <p className="text-sm text-ink/60">{user.familyName}</p>}
          </div>
        </div>
      </div>

      <form onSubmit={handleSaveProfile} className="osrty-card space-y-3">
        <div className="flex items-center gap-3"><label className="osrty-btn-outline cursor-pointer text-sm">تغيير الصورة<input type="file" accept="image/*" className="hidden" onChange={e=>handleImage(e.target.files?.[0])}/></label><span className="text-xs text-ink/50">الصورة شخصية وتُضغط تلقائيًا</span></div>
        <h2 className="font-display font-semibold text-deepblue">بيانات التواصل</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="osrty-label">البريد الإلكتروني</label>
            <input className="osrty-input bg-black/5" value={user.email} disabled />
          </div>
          <div>
            <label className="osrty-label">رقم الهاتف</label>
            <input className="osrty-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          {(user.role === 'FAMILY_SECRETARY' || user.role === 'FAMILY_SERVANT') && (
            <>
              <div>
                <label className="osrty-label">الجامعة</label>
                <input className="osrty-input" value={form.university} onChange={(e) => setForm({ ...form, university: e.target.value })} />
              </div>
              <div>
                <label className="osrty-label">الكلية</label>
                <input className="osrty-input" value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })} />
              </div>
              <div>
                <label className="osrty-label">الفرقة الدراسية</label>
                <input className="osrty-input" value={form.yearOrGrade} onChange={(e) => setForm({ ...form, yearOrGrade: e.target.value })} />
              </div>
            </>
          )}
        </div>
        {error && <p className="text-burgundy text-sm">{error}</p>}
        {savedMsg && <p className="text-deepblue text-sm">{savedMsg}</p>}
        <button className="osrty-btn-primary" disabled={busy}>{busy ? '...' : 'حفظ التغييرات'}</button>
      </form>

      <div className="osrty-card space-y-3">
        <h2 className="font-display font-semibold text-deepblue">اللغة · Language</h2>
        <div className="flex gap-2 flex-wrap">
          {[['MIXED', 'مختلط (عربي/إنجليزي)'], ['AR', 'عربي فقط'], ['EN', 'English only']].map(([val, label]) => (
            <button
              key={val}
              onClick={() => setMode(val)}
              className={`px-4 py-2 rounded-xl text-sm font-display transition-colors ${mode === val ? 'bg-deepblue text-white' : 'border border-black/10 hover:bg-black/5'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-ink/50">يتحكم هذا في اتجاه الصفحة ولغة القوائم الرئيسية.</p>
      </div>

      <form onSubmit={handleSaveNotifications} className="osrty-card space-y-3">
        <h2 className="font-display font-semibold text-deepblue">إعدادات الإشعارات</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={notifSettings.inApp} onChange={(e) => setNotifSettings({ ...notifSettings, inApp: e.target.checked })} />
          إشعارات داخل التطبيق
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={notifSettings.email} onChange={(e) => setNotifSettings({ ...notifSettings, email: e.target.checked })} />
          إشعارات بالبريد الإلكتروني
        </label>
        <button className="osrty-btn-outline">حفظ إعدادات الإشعارات</button>
      </form>

      <form onSubmit={handleChangePassword} className="osrty-card space-y-3">
        <h2 className="font-display font-semibold text-deepblue">تغيير كلمة المرور</h2>
        <input className="osrty-input" type="password" placeholder="كلمة المرور الحالية" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} />
        <input className="osrty-input" type="password" placeholder="كلمة المرور الجديدة" required value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} />
        {pwError && <p className="text-burgundy text-sm">{pwError}</p>}
        {pwMsg && <p className="text-deepblue text-sm">{pwMsg}</p>}
        <button className="osrty-btn-outline">تحديث كلمة المرور</button>
      </form>
    </div>
  );
}
