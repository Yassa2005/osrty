import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

const TYPES = [
  ['QUARTERLY', 'ربع سنوية', 3],
  ['HALF_YEAR', 'نصف سنوية', 6],
  ['ANNUAL', 'سنوية', 12],
];
const DAYS = [
  ['SUN', 'الأحد'], ['MON', 'الاثنين'], ['TUE', 'الثلاثاء'], ['WED', 'الأربعاء'],
  ['THU', 'الخميس'], ['FRI', 'الجمعة'], ['SAT', 'السبت'],
];

const blankPlan = {
  type: 'QUARTERLY', name: '', description: '', startDate: '', endDate: '',
  planningMode: 'MANUAL', meetingDay: 'FRI', startTime: '18:00', durationMinutes: 90,
};
const blankSession = {
  date: '', startTime: '18:00', durationMinutes: 90, title: '', topic: '', description: '',
  location: '', responsibleServant: '', plannedActivities: [''], notes: '', spiritualGoal: '',
  serviceGoal: '', mainObjective: '', expectedOutcome: '',
};

function addMonthsInclusive(start, months) {
  if (!start) return '';
  const [y, m, d] = start.split('-').map(Number);
  const startDate = new Date(y, m - 1, d);
  const end = new Date(startDate);
  end.setMonth(end.getMonth() + months);
  end.setDate(end.getDate() - 1);
  const pad = (n) => String(n).padStart(2, '0');
  return `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`;
}
function toDateInput(value) {
  if (!value) return '';
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function sessionToForm(session) {
  return {
    ...blankSession,
    ...session,
    date: toDateInput(session.date),
    responsibleServant: session.responsibleServant?._id || session.responsibleServant || '',
    plannedActivities: session.plannedActivities?.length ? [...session.plannedActivities] : [''],
  };
}

export default function Plans() {
  const { user } = useAuth();
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [servants, setServants] = useState([]);
  const [planForm, setPlanForm] = useState(blankPlan);
  const [sessionForm, setSessionForm] = useState(blankSession);
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [planningMode, setPlanningMode] = useState('MANUAL');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const computedEndDate = useMemo(() => {
    const months = TYPES.find(([v]) => v === planForm.type)?.[2] || 3;
    return addMonthsInclusive(planForm.startDate, months);
  }, [planForm.type, planForm.startDate]);

  async function loadPlans() {
    try {
      const res = await api.get(`/plans?familyId=${user.family}`);
      setPlans(res.data.plans || []);
    } catch (err) { setError(err.message); }
  }
  async function loadPlan(id) {
    try {
      const res = await api.get(`/plans/${id}`);
      setSelectedPlanId(id);
      setSessions(res.data.sessions || []);
      const p = res.data.plan;
      setPlanForm({
        ...blankPlan,
        type: p.type,
        name: p.name || '',
        description: p.description || '',
        startDate: toDateInput(p.startDate),
        endDate: toDateInput(p.endDate),
        meetingDay: p.meetingDay || 'FRI',
        startTime: p.startTime || '18:00',
        durationMinutes: p.durationMinutes || 90,
      });
    } catch (err) { setError(err.message); }
  }

  useEffect(() => {
    loadPlans();
    api.get(`/servants?familyId=${user.family}`).then((res) => setServants(res.data.servants || [])).catch(() => {});
  }, []);

  const selectedPlan = useMemo(() => plans.find((p) => p._id === selectedPlanId), [plans, selectedPlanId]);

  function setPlanField(key, value) {
    setPlanForm((prev) => ({ ...prev, [key]: value, ...(key === 'startDate' || key === 'type' ? { endDate: '' } : {}) }));
  }

  async function createPlan(e) {
    e.preventDefault();
    setError(''); setNotice(''); setBusy(true);
    try {
      const payload = {
        type: planForm.type,
        name: planForm.name,
        description: planForm.description,
        startDate: planForm.startDate,
        endDate: computedEndDate,
        meetingDay: planningMode === 'AUTO' ? planForm.meetingDay : undefined,
        autoGenerate: planningMode === 'AUTO',
        startTime: planForm.startTime,
        durationMinutes: Number(planForm.durationMinutes),
      };
      const res = await api.post('/plans', payload);
      setNotice(planningMode === 'AUTO'
        ? `تم إنشاء الخطة وتوليد ${res.data.meetingsGenerated || 0} يوم/جلسة كقوالب فارغة قابلة للتعبئة والتعديل.`
        : 'تم إنشاء الخطة. يمكنك إضافة الأيام يدويًا في أي تاريخ داخل الفترة.');
      await loadPlans();
      await loadPlan(res.data.plan._id);
      setSessionForm({ ...blankSession, date: planForm.startDate, startTime: planForm.startTime, durationMinutes: planForm.durationMinutes });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  function startAddSession() {
    setEditingSessionId(null); setError(''); setNotice('');
    setSessionForm({ ...blankSession, date: selectedPlan ? toDateInput(selectedPlan.startDate) : '', startTime: selectedPlan?.startTime || '18:00', durationMinutes: selectedPlan?.durationMinutes || 90 });
  }
  function startEditSession(session) {
    setEditingSessionId(session._id); setSessionForm(sessionToForm(session)); setError(''); setNotice('');
  }
  function updateActivity(index, value) {
    setSessionForm((prev) => { const activities = [...prev.plannedActivities]; activities[index] = value; return { ...prev, plannedActivities: activities }; });
  }
  function addActivity() { setSessionForm((prev) => ({ ...prev, plannedActivities: [...prev.plannedActivities, ''] })); }
  function removeActivity(index) { setSessionForm((prev) => ({ ...prev, plannedActivities: prev.plannedActivities.filter((_, i) => i !== index) })); }

  async function saveSession(e) {
    e.preventDefault();
    if (!selectedPlanId) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = { ...sessionForm, plannedActivities: sessionForm.plannedActivities.map((x) => x.trim()).filter(Boolean), responsibleServant: sessionForm.responsibleServant || undefined, durationMinutes: Number(sessionForm.durationMinutes) };
      if (editingSessionId) await api.patch(`/plans/${selectedPlanId}/sessions/${editingSessionId}`, payload);
      else await api.post(`/plans/${selectedPlanId}/sessions`, payload);
      setNotice(editingSessionId ? 'تم حفظ تعديلات اليوم.' : 'تمت إضافة اليوم إلى الخطة.');
      setEditingSessionId(null); setSessionForm(blankSession);
      await loadPlan(selectedPlanId); await loadPlans();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function deleteSession(id) {
    if (!window.confirm('حذف هذا اليوم من الخطة؟ لن يتم إنشاء يوم بديل تلقائيًا.')) return;
    setBusy(true); setError('');
    try { await api.delete(`/plans/${selectedPlanId}/sessions/${id}`); setNotice('تم حذف اليوم فقط بدون تعويض تلقائي.'); await loadPlan(selectedPlanId); await loadPlans(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function duplicateSession(id) {
    const date = window.prompt('اكتب تاريخ الجلسة الجديدة بصيغة YYYY-MM-DD');
    if (!date) return;
    const min = toDateInput(selectedPlan.startDate); const max = toDateInput(selectedPlan.endDate);
    if (date < min || date > max) { setError(`تاريخ النسخة يجب أن يكون بين ${min} و ${max}.`); return; }
    setBusy(true); setError('');
    try { await api.post(`/plans/${selectedPlanId}/sessions/${id}/duplicate`, { date }); setNotice('تم نسخ اليوم كجلسة مستقلة بتاريخ جديد.'); await loadPlan(selectedPlanId); await loadPlans(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="page-shell space-y-6 animate-page-in">
      <div className="hero-panel">
        <div className="cross-crest">✝</div>
        <div><p className="eyebrow">OSRTY · خدمة الأسرة</p><h1 className="font-display text-3xl font-bold text-deepblue">بناء خطة الخدمة</h1><p className="text-sm text-ink/60 mt-1">أنشئ خطة ذات مدة واضحة، ثم املأ أيامها ومحتواها بالطريقة التي تناسب أسرتك.</p></div>
      </div>

      {error && <p className="osrty-alert osrty-alert-error">{error}</p>}
      {notice && <p className="osrty-alert osrty-alert-success">{notice}</p>}

      <form onSubmit={createPlan} className="osrty-card space-y-4 soft-enter">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setPlanningMode('MANUAL')} className={`mode-pill ${planningMode === 'MANUAL' ? 'mode-pill-active' : ''}`}>بناء يدوي</button>
          <button type="button" onClick={() => setPlanningMode('AUTO')} className={`mode-pill ${planningMode === 'AUTO' ? 'mode-pill-active' : ''}`}>تخطيط الأيام تلقائيًا</button>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <input className="osrty-input" placeholder="اسم الخطة" required value={planForm.name} onChange={(e) => setPlanField('name', e.target.value)} />
          <select className="osrty-input" value={planForm.type} onChange={(e) => setPlanField('type', e.target.value)}>{TYPES.map(([v, l]) => <option key={v} value={v}>خطة {l}</option>)}</select>
          <div><label className="osrty-label">تاريخ بداية الخطة</label><input className="osrty-input" type="date" required value={planForm.startDate} onChange={(e) => setPlanField('startDate', e.target.value)} /></div>
          <div><label className="osrty-label">تاريخ نهاية الخطة (محسوب تلقائيًا)</label><input className="osrty-input bg-cream/70" type="date" readOnly value={computedEndDate} /></div>
        </div>
        <textarea className="osrty-input" rows={3} placeholder="وصف الخطة" value={planForm.description} onChange={(e) => setPlanField('description', e.target.value)} />
        {planningMode === 'AUTO' && (
          <div className="rounded-2xl border border-gold/30 bg-gold/5 p-4 space-y-3 animate-fade-up">
            <div><p className="font-display font-semibold text-deepblue">تخطيط الأيام تلقائيًا</p><p className="text-xs text-ink/60">سيتم إنشاء الأيام المتكررة داخل المدة، لكن كل يوم سيبقى قالبًا فارغًا قابلًا للتعديل أو الحذف.</p></div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div><label className="osrty-label">يوم الاجتماع الأسبوعي</label><select className="osrty-input" value={planForm.meetingDay} onChange={(e) => setPlanField('meetingDay', e.target.value)}>{DAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
              <div><label className="osrty-label">وقت البداية</label><input className="osrty-input" type="time" value={planForm.startTime} onChange={(e) => setPlanField('startTime', e.target.value)} /></div>
              <div><label className="osrty-label">المدة بالدقائق</label><input className="osrty-input" type="number" min="1" value={planForm.durationMinutes} onChange={(e) => setPlanField('durationMinutes', e.target.value)} /></div>
            </div>
          </div>
        )}
        <button className="osrty-btn-primary w-full" disabled={busy || !planForm.startDate}>{busy ? '...جاري إنشاء الخطة' : planningMode === 'AUTO' ? 'إنشاء الخطة وتوليد الأيام' : 'إنشاء خطة فارغة'}</button>
      </form>

      <section className="grid lg:grid-cols-[300px_1fr] gap-5">
        <div className="space-y-2">
          <h2 className="font-display font-semibold text-deepblue">خططي</h2>
          {plans.map((p) => <button key={p._id} type="button" onClick={() => loadPlan(p._id)} className={`osrty-card w-full text-right lift-on-hover ${selectedPlanId === p._id ? 'ring-2 ring-gold ring-offset-2' : ''}`}><p className="font-semibold">{p.name || p.type}</p><p className="text-xs text-ink/60 mt-1">{toDateInput(p.startDate)} → {toDateInput(p.endDate)}</p><p className="text-xs text-ink/50 mt-1">{p.sessionCount || 0} يوم / جلسة</p></button>)}
          {plans.length === 0 && <p className="text-sm text-ink/50">لا توجد خطط بعد.</p>}
        </div>

        <div className="space-y-4">
          {selectedPlan ? <>
            <div className="osrty-card flex flex-wrap justify-between gap-3 items-start gradient-border">
              <div><p className="eyebrow">خطة فعالة</p><h2 className="font-display text-2xl font-bold text-deepblue">{selectedPlan.name || selectedPlan.type}</h2><p className="text-sm text-ink/60 mt-1">{toDateInput(selectedPlan.startDate)} → {toDateInput(selectedPlan.endDate)}</p>{selectedPlan.description && <p className="mt-2 text-sm">{selectedPlan.description}</p>}</div>
              <button type="button" className="osrty-btn-gold" onClick={startAddSession}>+ إضافة يوم</button>
            </div>

            <form onSubmit={saveSession} className="osrty-card space-y-3 soft-enter">
              <div className="flex items-center justify-between gap-3"><h3 className="font-display font-semibold text-deepblue">{editingSessionId ? 'تعديل اليوم' : 'إضافة / تعبئة يوم'}</h3>{editingSessionId && <button type="button" className="osrty-btn-outline text-sm" onClick={() => { setEditingSessionId(null); setSessionForm(blankSession); }}>إلغاء</button>}</div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div><label className="osrty-label">التاريخ</label><input className="osrty-input" type="date" required value={sessionForm.date} onChange={(e) => setSessionForm({ ...sessionForm, date: e.target.value })} /></div>
                <div><label className="osrty-label">وقت الاجتماع</label><input className="osrty-input" type="time" value={sessionForm.startTime} onChange={(e) => setSessionForm({ ...sessionForm, startTime: e.target.value })} /></div>
                <input className="osrty-input" placeholder="عنوان اليوم" value={sessionForm.title} onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })} />
                <input className="osrty-input" placeholder="الموضوع" value={sessionForm.topic} onChange={(e) => setSessionForm({ ...sessionForm, topic: e.target.value })} />
                <select className="osrty-input" value={sessionForm.responsibleServant} onChange={(e) => setSessionForm({ ...sessionForm, responsibleServant: e.target.value })}><option value="">بدون تحديد مسؤول</option>{servants.map((s) => <option key={s._id} value={s._id}>{s.fullName}</option>)}</select>
                <input className="osrty-input" placeholder="المكان" value={sessionForm.location} onChange={(e) => setSessionForm({ ...sessionForm, location: e.target.value })} />
                <input className="osrty-input" type="number" min="1" placeholder="المدة بالدقائق" value={sessionForm.durationMinutes} onChange={(e) => setSessionForm({ ...sessionForm, durationMinutes: e.target.value })} />
                <input className="osrty-input" placeholder="الهدف الرئيسي" value={sessionForm.mainObjective} onChange={(e) => setSessionForm({ ...sessionForm, mainObjective: e.target.value })} />
              </div>
              <textarea className="osrty-input" rows={4} placeholder="المحتوى / الوصف" value={sessionForm.description} onChange={(e) => setSessionForm({ ...sessionForm, description: e.target.value })} />
              <div className="space-y-2"><div className="flex justify-between items-center"><label className="osrty-label mb-0">الأنشطة</label><button type="button" className="osrty-btn-outline text-sm" onClick={addActivity}>+ نشاط</button></div>{sessionForm.plannedActivities.map((activity, index) => <div key={index} className="flex gap-2"><input className="osrty-input" value={activity} placeholder={`النشاط ${index + 1}`} onChange={(e) => updateActivity(index, e.target.value)} />{sessionForm.plannedActivities.length > 1 && <button type="button" className="osrty-btn-outline" onClick={() => removeActivity(index)}>حذف</button>}</div>)}</div>
              <div className="grid sm:grid-cols-2 gap-3"><textarea className="osrty-input" rows={2} placeholder="ملاحظات" value={sessionForm.notes} onChange={(e) => setSessionForm({ ...sessionForm, notes: e.target.value })} /><textarea className="osrty-input" rows={2} placeholder="الهدف الروحي" value={sessionForm.spiritualGoal} onChange={(e) => setSessionForm({ ...sessionForm, spiritualGoal: e.target.value })} /><textarea className="osrty-input" rows={2} placeholder="هدف الخدمة" value={sessionForm.serviceGoal} onChange={(e) => setSessionForm({ ...sessionForm, serviceGoal: e.target.value })} /><textarea className="osrty-input" rows={2} placeholder="النتيجة المتوقعة" value={sessionForm.expectedOutcome} onChange={(e) => setSessionForm({ ...sessionForm, expectedOutcome: e.target.value })} /></div>
              <button className="osrty-btn-primary w-full" disabled={busy}>{busy ? '...جاري الحفظ' : editingSessionId ? 'حفظ تعديلات اليوم' : 'إضافة اليوم'}</button>
            </form>

            <div className="space-y-3"><div className="flex items-center justify-between"><h3 className="font-display font-semibold text-deepblue">أيام الخطة ({sessions.length})</h3><button type="button" className="osrty-btn-outline text-sm" onClick={startAddSession}>+ إضافة يوم في أي تاريخ</button></div>
              {sessions.map((s, index) => <article key={s._id} className="osrty-card lift-on-hover space-y-3"><div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs text-gold font-semibold">اليوم {index + 1} · {toDateInput(s.date)}</p><h4 className="font-display font-semibold text-lg text-deepblue mt-1">{s.title || 'قالب يوم فارغ'}</h4><p className="text-sm text-ink/60 mt-1">{s.topic || 'أضف موضوع اليوم'}{s.responsibleServant ? ` · ${s.responsibleServant.fullName}` : ''}</p></div><div className="flex gap-2 flex-wrap"><button type="button" className="osrty-btn-outline text-sm" onClick={() => startEditSession(s)}>تعديل / تعبئة</button><button type="button" className="osrty-btn-outline text-sm" onClick={() => duplicateSession(s._id)}>نسخ</button><button type="button" className="osrty-btn-outline text-sm text-burgundy" onClick={() => deleteSession(s._id)}>حذف</button></div></div>{s.description && <p className="text-sm whitespace-pre-wrap">{s.description}</p>}{s.plannedActivities?.length > 0 && <ul className="list-disc list-inside text-sm text-ink/80">{s.plannedActivities.map((a, i) => <li key={i}>{a}</li>)}</ul>}</article>)}
              {sessions.length === 0 && <div className="osrty-card text-sm text-ink/50">الخطة فارغة حاليًا. أضف أول يوم بنفسك.</div>}
            </div>
          </> : <div className="osrty-card text-ink/60">اختر خطة لعرض أيامها وتعبئتها.</div>}
        </div>
      </section>
    </div>
  );
}
