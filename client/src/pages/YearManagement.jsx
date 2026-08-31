import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

export default function YearManagement() {
  const { user, setUser } = useAuth();
  const [years, setYears] = useState([]);
  const [error, setError] = useState('');
  const [wizardOpen, setWizardOpen] = useState(false);

  const [mode, setMode] = useState('FRESH');
  const [label, setLabel] = useState('');
  const [startDate, setStartDate] = useState('');
  const [members, setMembers] = useState(null);
  const [selectedServants, setSelectedServants] = useState([]);
  const [selectedBeneficiaries, setSelectedBeneficiaries] = useState([]);
  const [newSecretaryId, setNewSecretaryId] = useState(user._id);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  function load() {
    api.get(`/family-years?familyId=${user.family}`).then((res) => setYears(res.data.years)).catch((err) => setError(err.message));
  }
  useEffect(load, []);

  const currentYear = years.find((y) => y.status === 'ACTIVE');
  const archivedYears = years.filter((y) => y.status !== 'ACTIVE');

  async function openWizard() {
    setWizardOpen(true);
    setResult(null);
    if (currentYear) {
      const res = await api.get(`/family-years/${currentYear._id}/members`);
      setMembers(res.data);
      setSelectedServants(res.data.servants.map((s) => s.id));
      setSelectedBeneficiaries(res.data.beneficiaries.map((b) => b.id));
    }
  }

  function toggleServant(id) {
    setSelectedServants((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function toggleBeneficiary(id) {
    setSelectedBeneficiaries((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = {
        label,
        startDate,
        mode,
        newSecretaryId,
        copy: mode === 'COPY' ? { servantIds: selectedServants, beneficiaryIds: selectedBeneficiaries } : undefined,
      };
      const res = await api.post('/family-years/start-new-year', payload);
      setResult(res.data);
      setWizardOpen(false);
      setLabel('');
      setStartDate('');
      load();
      // If the caller is no longer the Secretary after this change, their
      // role needs to reflect that locally too - re-fetch their own profile.
      const me = await api.get('/auth/me');
      setUser(me.data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="font-display text-2xl font-bold text-deepblue">إدارة سنة الخدمة</h1>
        {!wizardOpen && <button className="osrty-btn-gold" onClick={openWizard}>بدء سنة خدمة جديدة</button>}
      </div>

      {error && <p className="text-burgundy">{error}</p>}
      {result && (
        <div className="osrty-card border-gold/50 bg-gold/5">
          <p>تم بدء سنة الخدمة <strong>{result.familyYear.label}</strong> بنجاح.</p>
          <p className="text-sm text-ink/60 mt-1">
            تم نقل {result.copiedServants} خادم و {result.copiedBeneficiaries} مخدوم.
            أمين الأسرة الجديد: {result.newSecretary.fullName}
          </p>
        </div>
      )}

      <div className="osrty-card">
        <h2 className="font-display font-semibold text-deepblue mb-2">السنة الحالية</h2>
        {currentYear ? (
          <div className="flex justify-between items-center">
            <div>
              <p className="font-semibold">{currentYear.label}</p>
              <p className="text-sm text-ink/60">بدأت في {new Date(currentYear.startDate).toLocaleDateString('ar-EG')}</p>
            </div>
            <span className="text-xs px-2 py-1 rounded-full bg-deepblue/10 text-deepblue">نشطة</span>
          </div>
        ) : (
          <p className="text-ink/50">لا توجد سنة نشطة.</p>
        )}
      </div>

      {wizardOpen && (
        <form onSubmit={handleSubmit} className="osrty-card space-y-4">
          <h2 className="font-display font-semibold text-deepblue">بدء سنة خدمة جديدة</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input className="osrty-input" placeholder="اسم السنة (مثال: 2026/2027)" required value={label} onChange={(e) => setLabel(e.target.value)} />
            <input className="osrty-input" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={() => setMode('FRESH')} className={`flex-1 py-2 rounded-xl text-sm font-display ${mode === 'FRESH' ? 'bg-deepblue text-white' : 'border border-black/10'}`}>
              بداية جديدة تمامًا
            </button>
            <button type="button" onClick={() => setMode('COPY')} className={`flex-1 py-2 rounded-xl text-sm font-display ${mode === 'COPY' ? 'bg-deepblue text-white' : 'border border-black/10'}`}>
              نقل أعضاء من السنة السابقة
            </button>
          </div>

          {mode === 'COPY' && members && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <p className="osrty-label">الخدام (اختر من تريد نقله)</p>
                <div className="border border-black/10 rounded-xl max-h-48 overflow-y-auto p-2 space-y-1">
                  {members.servants.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-sm px-2 py-1 rounded hover:bg-black/5">
                      <input type="checkbox" checked={selectedServants.includes(s.id)} onChange={() => toggleServant(s.id)} />
                      {s.fullName} {s.isSecretary && <span className="text-xs text-gold-light bg-deepblue px-1.5 rounded">أمين</span>}
                    </label>
                  ))}
                  {members.servants.length === 0 && <p className="text-ink/50 text-sm px-2">لا يوجد خدام.</p>}
                </div>
              </div>
              <div>
                <p className="osrty-label">المخدومين (اختر من تريد نقله)</p>
                <div className="border border-black/10 rounded-xl max-h-48 overflow-y-auto p-2 space-y-1">
                  {members.beneficiaries.map((b) => (
                    <label key={b.id} className="flex items-center gap-2 text-sm px-2 py-1 rounded hover:bg-black/5">
                      <input type="checkbox" checked={selectedBeneficiaries.includes(b.id)} onChange={() => toggleBeneficiary(b.id)} />
                      {b.fullName}
                    </label>
                  ))}
                  {members.beneficiaries.length === 0 && <p className="text-ink/50 text-sm px-2">لا يوجد مخدومين.</p>}
                </div>
              </div>
            </div>
          )}

          {members && (
            <div>
              <label className="osrty-label">أمين الأسرة للسنة الجديدة</label>
              <select className="osrty-input" value={newSecretaryId} onChange={(e) => setNewSecretaryId(e.target.value)}>
                <option value={user._id}>{user.fullName} (الحالي)</option>
                {members.servants.filter((s) => s.id !== user._id).map((s) => (
                  <option key={s.id} value={s.id}>{s.fullName}</option>
                ))}
              </select>
              <p className="text-xs text-ink/50 mt-1">يمكنك تعيين خادم آخر كأمين للأسرة في السنة الجديدة.</p>
            </div>
          )}

          <div className="flex gap-2">
            <button className="osrty-btn-primary" disabled={busy}>{busy ? '...' : 'تأكيد بدء السنة الجديدة'}</button>
            <button type="button" className="osrty-btn-outline" onClick={() => setWizardOpen(false)}>إلغاء</button>
          </div>
        </form>
      )}

      <div className="osrty-card">
        <h2 className="font-display font-semibold text-deepblue mb-3">السنوات السابقة</h2>
        {archivedYears.length === 0 && <p className="text-ink/50">لا توجد سنوات سابقة بعد.</p>}
        <div className="space-y-2">
          {archivedYears.map((y) => (
            <div key={y._id} className="flex justify-between items-center border-b border-black/5 pb-2 last:border-0">
              <span>{y.label}</span>
              <span className="text-xs text-ink/50">{new Date(y.startDate).toLocaleDateString('ar-EG')} — {y.endDate ? new Date(y.endDate).toLocaleDateString('ar-EG') : '—'}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
