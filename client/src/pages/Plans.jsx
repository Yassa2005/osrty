import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

const TYPES = [
  ['QUARTERLY', 'خطة ربع سنوية'],
  ['HALF_YEAR', 'خطة نصف سنوية'],
  ['ANNUAL', 'خطة سنوية'],
];

const blankPlan = {
  type: 'QUARTERLY',
  name: '',
  description: '',
  startDate: '',
  endDate: '',
  planningMode: 'MANUAL',
  meetingDay: 'FRI',
  startTime: '18:00',
  durationMinutes: 90,
};

const blankSession = {
  date: '',
  startTime: '18:00',
  durationMinutes: 90,
  title: '',
  topic: '',
  description: '',
  location: '',
  responsibleServant: '',
  plannedActivities: [''],
  notes: '',
  spiritualGoal: '',
  serviceGoal: '',
  mainObjective: '',
  expectedOutcome: '',
};

function toDateInput(value) {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadPlans() {
    try {
      const res = await api.get(`/plans?familyId=${user.family}`);
      setPlans(res.data.plans || []);
      if (selectedPlanId) await loadPlan(selectedPlanId);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadPlan(id) {
    try {
      const res = await api.get(`/plans/${id}`);
      setSelectedPlanId(id);
      setSessions(res.data.sessions || []);
      const p = res.data.plan;
      setPlanForm({
        type: p.type,
        name: p.name || '',
        description: p.description || '',
        startDate: toDateInput(p.startDate),
        endDate: toDateInput(p.endDate),
        planningMode: 'MANUAL',
        meetingDay: p.meetingDay || 'FRI',
        startTime: p.regularMeetingStartTime || p.startTime || '18:00',
        durationMinutes: p.regularMeetingDurationMinutes || p.durationMinutes || 90,
      });
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadPlans();
    api.get(`/servants?familyId=${user.family}`).then((res) => setServants(res.data.servants || [])).catch(() => {});
  }, []);

  const selectedPlan = useMemo(() => plans.find((p) => p._id === selectedPlanId), [plans, selectedPlanId]);

  async function createPlan(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await api.post('/plans', {
        ...planForm,
        autoGenerate: planForm.planningMode === 'AUTO',
      });
      setNotice(planForm.planningMode === 'AUTO'
        ? `تم إنشاء الخطة وتخطيط ${res.data.meetingsGenerated || 0} يوم كقوالب فارغة قابلة للتعديل.`
        : 'تم إنشاء الخطة كخطة فارغة. أضف الأيام والجلسات بنفسك.');
      await loadPlans();
      await loadPlan(res.data.plan._id);
      setSessionForm({ ...blankSession, date: planForm.startDate });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startAddSession() {
    setEditingSessionId(null);
    setSessionForm({ ...blankSession, date: selectedPlan?.startDate ? toDateInput(selectedPlan.startDate) : '' });
    setError('');
    setNotice('');
  }

  function startEditSession(session) {
    setEditingSessionId(session._id);
    setSessionForm(sessionToForm(session));
    setError('');
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateActivity(index, value) {
    setSessionForm((prev) => {
      const activities = [...prev.plannedActivities];
      activities[index] = value;
      return { ...prev, plannedActivities: activities };
    });
  }

  function addActivity() {
    setSessionForm((prev) => ({ ...prev, plannedActivities: [...prev.plannedActivities, ''] }));
  }

  function removeActivity(index) {
    setSessionForm((prev) => ({
      ...prev,
      plannedActivities: prev.plannedActivities.filter((_, i) => i !== index),
    }));
  }

  async function saveSession(e) {
    e.preventDefault();
    if (!selectedPlanId) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        ...sessionForm,
        plannedActivities: sessionForm.plannedActivities.map((x) => x.trim()).filter(Boolean),
        responsibleServant: sessionForm.responsibleServant || undefined,
        durationMinutes: Number(sessionForm.durationMinutes),
      };
      if (editingSessionId) {
        await api.patch(`/plans/${selectedPlanId}/sessions/${editingSessionId}`, payload);
        setNotice('تم حفظ تعديلات اليوم.');
      } else {
        await api.post(`/plans/${selectedPlanId}/sessions`, payload);
        setNotice('تمت إضافة اليوم إلى الخطة.');
      }
      setEditingSessionId(null);
      setSessionForm(blankSession);
      await loadPlan(selectedPlanId);
      await loadPlans();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteSession(id) {
    if (!window.confirm('هل أنت متأكد أنك تريد حذف هذا اليوم من الخطة؟')) return;
    setBusy(true);
    try {
      await api.delete(`/plans/${selectedPlanId}/sessions/${id}`);
      setNotice('تم حذف اليوم من الخطة.');
      await loadPlan(selectedPlanId);
      await loadPlans();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function duplicateSession(id) {
    const date = window.prompt('اكتب تاريخ الجلسة الجديدة بصيغة YYYY-MM-DD');
    if (!date) return;
    if (selectedPlan?.startDate && selectedPlan?.endDate) {
      const min = toDateInput(selectedPlan.startDate);
      const max = toDateInput(selectedPlan.endDate);
      if (date < min || date > max) {
        setError(`تاريخ النسخة يجب أن يكون بين ${min} و ${max}.`);
        return;
      }
    }
    setBusy(true);
    try {
      await api.post(`/plans/${selectedPlanId}/sessions/${id}/duplicate`, { date });
      setNotice('تم نسخ اليوم كجلسة جديدة.');
      await loadPlan(selectedPlanId);
      await loadPlans();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-deepblue">خطة الخدمة</h1>
        <p className="text-sm text-ink/60 mt-1">الخطة عبارة عن أيام وجلسات مستقلة يمكنك إضافتها وحذفها وتعديلها بحرية.</p>
      </div>

      {error && <p className="osrty-card text-burgundy">{error}</p>}
      {notice && <p className="osrty-card border-gold/50 bg-gold/5">{notice}</p>}

      <form onSubmit={createPlan} className="osrty-card grid sm:grid-cols-2 gap-3">
        <h2 className="font-display font-semibold sm:col-span-2">إنشاء خطة جديدة</h2>
        <input className="osrty-input" placeholder="اسم الخطة" value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} />
        <select className="osrty-input" value={planForm.type} onChange={(e) => setPlanForm({ ...planForm, type: e.target.value })}>
          {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <div>
          <label className="osrty-label">طريقة التخطيط</label>
          <select className="osrty-input" value={planForm.planningMode} onChange={(e) => setPlanForm({ ...planForm, planningMode: e.target.value })}>
            <option value="MANUAL">يدوي — أضيف الأيام بنفسي</option>
            <option value="AUTO">تخطيط تلقائي — أنشئ قوالب الأيام ثم أملؤها</option>
          </select>
        </div>
        {planForm.planningMode === 'AUTO' && (
          <>
            <div>
              <label className="osrty-label">يوم الاجتماع</label>
              <select className="osrty-input" value={planForm.meetingDay} onChange={(e) => setPlanForm({ ...planForm, meetingDay: e.target.value })}>
                <option value="SUN">الأحد</option><option value="MON">الاثنين</option><option value="TUE">الثلاثاء</option><option value="WED">الأربعاء</option><option value="THU">الخميس</option><option value="FRI">الجمعة</option><option value="SAT">السبت</option>
              </select>
            </div>
            <div>
              <label className="osrty-label">وقت الاجتماع</label>
              <input className="osrty-input" type="time" value={planForm.startTime} onChange={(e) => setPlanForm({ ...planForm, startTime: e.target.value })} />
            </div>
            <div>
              <label className="osrty-label">مدة الاجتماع بالدقائق</label>
              <input className="osrty-input" type="number" min="1" value={planForm.durationMinutes} onChange={(e) => setPlanForm({ ...planForm, durationMinutes: e.target.value })} />
            </div>
          </>
        )}
        <div>
          <label className="osrty-label">تاريخ البداية</label>
          <input className="osrty-input" type="date" required value={planForm.startDate} onChange={(e) => setPlanForm({ ...planForm, startDate: e.target.value })} />
        </div>
        <div>
          <label className="osrty-label">تاريخ النهاية</label>
          <input className="osrty-input" type="date" required value={planForm.endDate} onChange={(e) => setPlanForm({ ...planForm, endDate: e.target.value })} />
        </div>
        <textarea className="osrty-input sm:col-span-2" rows={3} placeholder="وصف الخطة" value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} />
        <button className="osrty-btn-primary sm:col-span-2" disabled={busy}>{busy ? '...جاري الحفظ' : 'إنشاء خطة فارغة'}</button>
      </form>

      <section className="grid lg:grid-cols-[280px_1fr] gap-5">
        <div className="space-y-2">
          <h2 className="font-display font-semibold text-deepblue">الخطط</h2>
          {plans.map((p) => (
            <button key={p._id} type="button" onClick={() => loadPlan(p._id)} className={`osrty-card w-full text-right ${selectedPlanId === p._id ? 'ring-2 ring-gold' : ''}`}>
              <p className="font-semibold">{p.name || p.type}</p>
              <p className="text-xs text-ink/60 mt-1">{toDateInput(p.startDate)} → {toDateInput(p.endDate)}</p>
              <p className="text-xs text-ink/50 mt-1">{p.sessionCount || 0} جلسة</p>
            </button>
          ))}
          {plans.length === 0 && <p className="text-sm text-ink/50">لا توجد خطط بعد.</p>}
        </div>

        <div className="space-y-4">
          {selectedPlan ? (
            <>
              <div className="osrty-card flex flex-wrap justify-between gap-3 items-start">
                <div>
                  <h2 className="font-display text-xl font-bold text-deepblue">{selectedPlan.name || selectedPlan.type}</h2>
                  <p className="text-sm text-ink/60">{toDateInput(selectedPlan.startDate)} → {toDateInput(selectedPlan.endDate)}</p>
                  {selectedPlan.description && <p className="mt-2 text-sm">{selectedPlan.description}</p>}
                </div>
                <button type="button" className="osrty-btn-primary" onClick={startAddSession}>+ إضافة يوم</button>
              </div>

              <form onSubmit={saveSession} className="osrty-card space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display font-semibold text-deepblue">{editingSessionId ? 'تعديل اليوم' : 'إضافة يوم / جلسة'}</h3>
                  {editingSessionId && <button type="button" className="osrty-btn-outline text-sm" onClick={() => { setEditingSessionId(null); setSessionForm(blankSession); }}>إلغاء التعديل</button>}
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div><label className="osrty-label">التاريخ</label><input className="osrty-input" type="date" required min={selectedPlan?.startDate ? toDateInput(selectedPlan.startDate) : undefined} max={selectedPlan?.endDate ? toDateInput(selectedPlan.endDate) : undefined} value={sessionForm.date} onChange={(e) => setSessionForm({ ...sessionForm, date: e.target.value })} /></div>
                  <div><label className="osrty-label">وقت الاجتماع</label><input className="osrty-input" type="time" value={sessionForm.startTime} onChange={(e) => setSessionForm({ ...sessionForm, startTime: e.target.value })} /></div>
                  <div><label className="osrty-label">العنوان</label><input className="osrty-input" value={sessionForm.title} onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })} /></div>
                  <div><label className="osrty-label">الموضوع</label><input className="osrty-input" value={sessionForm.topic} onChange={(e) => setSessionForm({ ...sessionForm, topic: e.target.value })} /></div>
                  <div><label className="osrty-label">المسؤول</label><select className="osrty-input" value={sessionForm.responsibleServant} onChange={(e) => setSessionForm({ ...sessionForm, responsibleServant: e.target.value })}><option value="">بدون تحديد</option>{servants.map((s) => <option key={s._id} value={s._id}>{s.fullName}</option>)}</select></div>
                  <div><label className="osrty-label">المكان</label><input className="osrty-input" value={sessionForm.location} onChange={(e) => setSessionForm({ ...sessionForm, location: e.target.value })} /></div>
                  <div><label className="osrty-label">المدة بالدقائق</label><input className="osrty-input" type="number" min="1" value={sessionForm.durationMinutes} onChange={(e) => setSessionForm({ ...sessionForm, durationMinutes: e.target.value })} /></div>
                </div>
                <textarea className="osrty-input" rows={3} placeholder="المحتوى / الوصف" value={sessionForm.description} onChange={(e) => setSessionForm({ ...sessionForm, description: e.target.value })} />
                <textarea className="osrty-input" rows={2} placeholder="الهدف الرئيسي للجلسة" value={sessionForm.mainObjective} onChange={(e) => setSessionForm({ ...sessionForm, mainObjective: e.target.value })} />
                <div className="space-y-2">
                  <div className="flex justify-between items-center"><label className="osrty-label mb-0">الأنشطة</label><button type="button" className="osrty-btn-outline text-sm" onClick={addActivity}>+ نشاط</button></div>
                  {sessionForm.plannedActivities.map((activity, index) => <div key={index} className="flex gap-2"><input className="osrty-input" value={activity} placeholder={`النشاط ${index + 1}`} onChange={(e) => updateActivity(index, e.target.value)} />{sessionForm.plannedActivities.length > 1 && <button type="button" className="osrty-btn-outline" onClick={() => removeActivity(index)}>حذف</button>}</div>)}
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <textarea className="osrty-input" rows={2} placeholder="ملاحظات" value={sessionForm.notes} onChange={(e) => setSessionForm({ ...sessionForm, notes: e.target.value })} />
                  <textarea className="osrty-input" rows={2} placeholder="الهدف الروحي" value={sessionForm.spiritualGoal} onChange={(e) => setSessionForm({ ...sessionForm, spiritualGoal: e.target.value })} />
                  <textarea className="osrty-input" rows={2} placeholder="هدف الخدمة" value={sessionForm.serviceGoal} onChange={(e) => setSessionForm({ ...sessionForm, serviceGoal: e.target.value })} />
                  <textarea className="osrty-input" rows={2} placeholder="النتيجة المتوقعة" value={sessionForm.expectedOutcome} onChange={(e) => setSessionForm({ ...sessionForm, expectedOutcome: e.target.value })} />
                </div>
                <button className="osrty-btn-primary" disabled={busy}>{busy ? '...جاري الحفظ' : editingSessionId ? 'حفظ تعديلات اليوم' : 'إضافة اليوم'}</button>
              </form>

              <div className="space-y-3">
                <div className="flex items-center justify-between"><h3 className="font-display font-semibold text-deepblue">أيام الخطة ({sessions.length})</h3><button type="button" className="osrty-btn-outline text-sm" onClick={startAddSession}>+ إضافة يوم في أي تاريخ</button></div>
                {sessions.map((s) => (
                  <div key={s._id} className="osrty-card space-y-2">
                    <div className="flex flex-wrap justify-between gap-3">
                      <div>
                        <p className="font-semibold">{new Date(s.date).toLocaleDateString('ar-EG')} — {s.title || 'اجتماع بدون عنوان'}</p>
                        <p className="text-sm text-ink/60">{s.topic || 'بدون موضوع'}{s.responsibleServant ? ` · ${s.responsibleServant.fullName}` : ''}</p>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <button type="button" className="osrty-btn-outline text-sm" onClick={() => startEditSession(s)}>تعديل</button>
                        <button type="button" className="osrty-btn-outline text-sm" onClick={() => duplicateSession(s._id)}>نسخ</button>
                        <button type="button" className="osrty-btn-outline text-sm text-burgundy" onClick={() => deleteSession(s._id)}>حذف</button>
                      </div>
                    </div>
                    {s.description && <p className="text-sm">{s.description}</p>}
                    {s.plannedActivities?.length > 0 && <ul className="list-disc list-inside text-sm text-ink/80">{s.plannedActivities.map((a, i) => <li key={i}>{a}</li>)}</ul>}
                  </div>
                ))}
                {sessions.length === 0 && <div className="osrty-card text-sm text-ink/50">الخطة فارغة حاليًا. أضف أول يوم بنفسك.</div>}
              </div>
            </>
          ) : (
            <div className="osrty-card text-ink/60">اختر خطة لعرض أيامها وتعديلها.</div>
          )}
        </div>
      </section>
    </div>
  );
}
