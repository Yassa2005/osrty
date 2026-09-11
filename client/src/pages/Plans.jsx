import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

const TYPES = [
  ['QUARTERLY', 'خطة ربع سنوية', 3],
  ['HALF_YEAR', 'خطة نصف سنوية', 6],
  ['ANNUAL', 'خطة سنوية', 12],
];

const DAYS = [
  ['SUN', 'الأحد'], ['MON', 'الاثنين'], ['TUE', 'الثلاثاء'], ['WED', 'الأربعاء'],
  ['THU', 'الخميس'], ['FRI', 'الجمعة'], ['SAT', 'السبت'],
];

const blankPlan = {
  type: 'QUARTERLY',
  name: '',
  description: '',
  startDate: '',
  endDate: '',
  planningMode: 'AUTO_TYPE',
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
  planB: null,
};

function todayDateInput() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toDateInput(value) {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function calculateEndDate(startDate, type) {
  if (!startDate) return '';
  const typeInfo = TYPES.find(([value]) => value === type);
  if (!typeInfo) return '';
  const months = typeInfo[2];
  const d = new Date(`${startDate}T00:00:00`);
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  d.setDate(d.getDate() - 1);
  return toDateInput(d);
}

function sessionToForm(session) {
  return {
    ...blankSession,
    ...session,
    date: toDateInput(session.date),
    responsibleServant: session.responsibleServant?._id || session.responsibleServant || '',
    plannedActivities: session.plannedActivities?.length ? [...session.plannedActivities] : [''],
    planB: normalizePlanB(session.planB),
  };
}

function emptyPlanB() {
  return {
    title: '', topic: '', description: '', location: '',
    responsibleServant: '', plannedActivities: [''], notes: '',
    spiritualGoal: '', serviceGoal: '', mainObjective: '', expectedOutcome: '',
  };
}

function normalizePlanB(planB) {
  if (!planB) return null;
  return {
    ...emptyPlanB(),
    ...planB,
    responsibleServant: planB.responsibleServant?._id || planB.responsibleServant || '',
    plannedActivities: planB.plannedActivities?.length ? [...planB.plannedActivities] : [''],
  };
}

export default function Plans() {
  const { user } = useAuth();
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [servants, setServants] = useState([]);
  const [familySettings, setFamilySettings] = useState(null);
  const [planForm, setPlanForm] = useState(blankPlan);
  const [sessionForm, setSessionForm] = useState(blankSession);
  const [hasPlanB, setHasPlanB] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadPlans() {
    try {
      const res = await api.get(`/plans?familyId=${user.family}`);
      setPlans([...(res.data.plans || [])].sort((a, b) => new Date(a.startDate) - new Date(b.startDate)));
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
      setPlanForm((prev) => ({
        ...prev,
        type: p.type,
        name: p.name || '',
        description: p.description || '',
        startDate: toDateInput(p.startDate),
        endDate: toDateInput(p.endDate),
        meetingDay: p.meetingDay || familySettings?.regularMeetingDay || 'FRI',
        planningMode: 'EMPTY',
        startTime: familySettings?.regularMeetingStartTime || '18:00',
        durationMinutes: familySettings?.regularMeetingDurationMinutes || 90,
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadPlans();
    api.get('/family/mine').then((res) => {
      setFamilySettings(res.data.family || null);
      setPlanForm((prev) => ({
        ...prev,
        meetingDay: res.data.family?.regularMeetingDay || prev.meetingDay,
        startTime: res.data.family?.regularMeetingStartTime || prev.startTime,
        durationMinutes: res.data.family?.regularMeetingDurationMinutes || prev.durationMinutes,
      }));
    }).catch(() => {});
    api.get(`/servants?familyId=${user.family}`).then((res) => setServants(res.data.servants || [])).catch(() => {});
  }, []);

  const selectedPlan = useMemo(() => plans.find((p) => p._id === selectedPlanId), [plans, selectedPlanId]);

  function updatePlanField(field, value) {
    setPlanForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'startDate' && next.planningMode === 'AUTO_TYPE') {
        next.endDate = calculateEndDate(value, next.type);
      }
      if (field === 'type' && next.planningMode === 'AUTO_TYPE') {
        next.endDate = calculateEndDate(next.startDate, value);
      }
      return next;
    });
  }

  async function createPlan(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    const today = todayDateInput();
    if (planForm.startDate < today) {
      setError('لا يمكن إنشاء خطة بتاريخ بداية سابق لليوم. اختر اليوم أو تاريخًا مستقبليًا.');
      return;
    }
    if (planForm.planningMode !== 'AUTO_TYPE' && planForm.endDate && planForm.endDate < planForm.startDate) {
      setError('تاريخ النهاية يجب أن يكون بعد أو مساويًا لتاريخ البداية.');
      return;
    }
    setBusy(true);
    try {
      const isAutoByType = planForm.planningMode === 'AUTO_TYPE';
      const isRangeTemplate = planForm.planningMode === 'RANGE_TEMPLATE';
      const payload = {
        ...planForm,
        endDate: isAutoByType ? calculateEndDate(planForm.startDate, planForm.type) : planForm.endDate,
        meetingDay: planForm.meetingDay || familySettings?.regularMeetingDay,
        autoGenerate: isAutoByType || isRangeTemplate,
      };
      const res = await api.post('/plans', payload);
      setNotice(
        res.data.meetingsGenerated
          ? `تم إنشاء الخطة وجدول ${res.data.meetingsGenerated} يومًا كقوالب فارغة جاهزة للتعبئة.`
          : 'تم إنشاء الخطة. يمكنك إضافة الأيام يدويًا كما تريد.'
      );
      setEditingPlanId(null);
      await loadPlans();
      await loadPlan(res.data.plan._id);
      setSessionForm({ ...blankSession, date: payload.startDate });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startEditPlan(plan) {
    setEditingPlanId(plan._id);
    setSelectedPlanId(plan._id);
    setPlanForm({
      ...blankPlan,
      type: plan.type,
      name: plan.name || '',
      description: plan.description || '',
      startDate: toDateInput(plan.startDate),
      endDate: toDateInput(plan.endDate),
      planningMode: 'EMPTY',
      meetingDay: plan.meetingDay || familySettings?.regularMeetingDay || 'FRI',
      startTime: familySettings?.regularMeetingStartTime || '18:00',
      durationMinutes: familySettings?.regularMeetingDurationMinutes || 90,
    });
    setError('');
    setNotice('');
  }

  async function savePlanChanges(e) {
    e.preventDefault();
    if (!editingPlanId) return;
    const today = todayDateInput();
    if (planForm.startDate < today) {
      setError('لا يمكن أن تبدأ الخطة قبل اليوم.');
      return;
    }
    if (planForm.endDate && planForm.endDate < planForm.startDate) {
      setError('تاريخ النهاية يجب أن يكون بعد أو مساويًا لتاريخ البداية.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.patch(`/plans/${editingPlanId}`, {
        name: planForm.name,
        description: planForm.description,
        startDate: planForm.startDate,
        endDate: planForm.endDate,
        meetingDay: planForm.meetingDay,
      });
      setNotice('تم حفظ تعديلات الخطة.');
      setEditingPlanId(null);
      await loadPlans();
      await loadPlan(editingPlanId);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deletePlan(id) {
    const plan = plans.find((item) => item._id === id);
    if (!window.confirm(`هل أنت متأكد من حذف ${plan?.name || 'هذه الخطة'}؟ سيتم حذف جميع أيامها وجلساتها أيضًا.`)) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/plans/${id}`);
      if (selectedPlanId === id) {
        setSelectedPlanId(null);
        setSessions([]);
      }
      setEditingPlanId(null);
      setNotice('تم حذف الخطة وجميع أيامها.');
      await loadPlans();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startAddSession() {
    setEditingSessionId(null);
    setHasPlanB(false);
    setSessionForm({ ...blankSession, date: selectedPlan?.startDate ? toDateInput(selectedPlan.startDate) : '' });
    setError('');
    setNotice('');
  }

  function startEditSession(session) {
    setEditingSessionId(session._id);
    const form = sessionToForm(session);
    setHasPlanB(Boolean(form.planB));
    setSessionForm(form);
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
    setSessionForm((prev) => ({ ...prev, plannedActivities: prev.plannedActivities.filter((_, i) => i !== index) }));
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
        planB: hasPlanB ? {
          ...sessionForm.planB,
          responsibleServant: sessionForm.planB?.responsibleServant || undefined,
          plannedActivities: (sessionForm.planB?.plannedActivities || []).map((x) => x.trim()).filter(Boolean),
        } : null,
      };
      if (editingSessionId) {
        await api.patch(`/plans/${selectedPlanId}/sessions/${editingSessionId}`, payload);
        setNotice('تم حفظ تعديلات اليوم.');
      } else {
        await api.post(`/plans/${selectedPlanId}/sessions`, payload);
        setNotice('تمت إضافة اليوم إلى الخطة.');
      }
      setEditingSessionId(null);
      setHasPlanB(false);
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

  const autoEndDate = calculateEndDate(planForm.startDate, planForm.type);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-deepblue">خطط الخدمة</h1>
        <p className="text-sm text-ink/60 mt-1">أنشئ الخطة بالطريقة التي تناسبك، ثم عبّي أيامها وتفاصيل اجتماعاتها بحرية.</p>
      </div>

      {error && <p className="osrty-card text-burgundy">{error}</p>}
      {notice && <p className="osrty-card border-gold/50 bg-gold/5">{notice}</p>}

      <form onSubmit={editingPlanId ? savePlanChanges : createPlan} className="osrty-card grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-deepblue">{editingPlanId ? 'تعديل الخطة' : 'إنشاء خطة جديدة'}</h2>
          {editingPlanId && <button type="button" className="osrty-btn-outline text-sm" onClick={() => setEditingPlanId(null)}>إلغاء التعديل</button>}
        </div>

        <input className="osrty-input" placeholder="اسم الخطة" required value={planForm.name} onChange={(e) => updatePlanField('name', e.target.value)} />
        <select className="osrty-input" value={planForm.type} disabled={Boolean(editingPlanId)} onChange={(e) => updatePlanField('type', e.target.value)}>
          {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>

        {!editingPlanId ? (
          <div className="sm:col-span-2 rounded-2xl border border-gold/30 bg-gold/5 p-4 space-y-3">
            <div>
              <label className="osrty-label">طريقة إنشاء الجدول</label>
              <select className="osrty-input" value={planForm.planningMode} onChange={(e) => updatePlanField('planningMode', e.target.value)}>
                <option value="AUTO_TYPE">حساب المدة تلقائيًا + إنشاء أيام الاجتماعات</option>
                <option value="RANGE_TEMPLATE">أحدد البداية والنهاية + أنشئ أيام الاجتماعات</option>
                <option value="EMPTY">خطة فارغة — أضيف الأيام بنفسي</option>
              </select>
            </div>
            <p className="text-xs text-ink/60">
              {planForm.planningMode === 'AUTO_TYPE'
                ? 'ربع سنوية = 3 أشهر، نصف سنوية = 6 أشهر، سنوية = 12 شهرًا من تاريخ البداية.'
                : planForm.planningMode === 'RANGE_TEMPLATE'
                  ? 'حدد الفترة، وسيتم إنشاء يوم اجتماع فارغ لكل مرة تقع فيها مواعيد الاجتماع داخل الفترة.'
                  : 'سيتم إنشاء الخطة بدون جلسات حتى تضيفها بنفسك.'}
            </p>
          </div>
        ) : null}

        <div>
          <label className="osrty-label">تاريخ البداية</label>
          <input className="osrty-input" type="date" min={todayDateInput()} required value={planForm.startDate} onChange={(e) => updatePlanField('startDate', e.target.value)} />
        </div>

        {planForm.planningMode === 'AUTO_TYPE' && !editingPlanId ? (
          <div>
            <label className="osrty-label">تاريخ النهاية المحسوب</label>
            <input className="osrty-input bg-black/5" type="date" value={autoEndDate} disabled readOnly />
          </div>
        ) : (
          <div>
            <label className="osrty-label">تاريخ النهاية</label>
            <input className="osrty-input" type="date" required value={planForm.endDate} onChange={(e) => updatePlanField('endDate', e.target.value)} />
          </div>
        )}

        {(!editingPlanId && (planForm.planningMode === 'AUTO_TYPE' || planForm.planningMode === 'RANGE_TEMPLATE')) || editingPlanId ? (
          <>
            <div>
              <label className="osrty-label">يوم الاجتماع</label>
              <select className="osrty-input" value={planForm.meetingDay} onChange={(e) => updatePlanField('meetingDay', e.target.value)}>
                {DAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            {!editingPlanId && (
              <>
                <div><label className="osrty-label">وقت الاجتماع</label><input className="osrty-input" type="time" value={planForm.startTime} onChange={(e) => updatePlanField('startTime', e.target.value)} /></div>
                <div><label className="osrty-label">المدة بالدقائق</label><input className="osrty-input" type="number" min="1" value={planForm.durationMinutes} onChange={(e) => updatePlanField('durationMinutes', e.target.value)} /></div>
              </>
            )}
          </>
        ) : null}

        <textarea className="osrty-input sm:col-span-2" rows={3} placeholder="وصف الخطة" value={planForm.description} onChange={(e) => updatePlanField('description', e.target.value)} />
        <button className="osrty-btn-primary sm:col-span-2" disabled={busy}>
          {busy ? '...جاري الحفظ' : editingPlanId ? 'حفظ تعديلات الخطة' : planForm.planningMode === 'AUTO_TYPE' || planForm.planningMode === 'RANGE_TEMPLATE' ? 'إنشاء الخطة والجدول' : 'إنشاء خطة فارغة'}
        </button>
      </form>

      <section className="grid lg:grid-cols-[320px_1fr] gap-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between"><h2 className="font-display font-semibold text-deepblue">الخطط</h2><span className="text-xs text-ink/50">{plans.length} خطة</span></div>
          {plans.map((p) => (
            <div key={p._id} className={`osrty-card transition ${selectedPlanId === p._id ? 'ring-2 ring-gold' : ''}`}>
              <button type="button" onClick={() => loadPlan(p._id)} className="w-full text-right">
                <p className="font-semibold">{p.name || p.type}</p>
                <p className="text-xs text-ink/60 mt-1">{toDateInput(p.startDate)} → {toDateInput(p.endDate)}</p>
                <p className="text-xs text-ink/50 mt-1">{p.sessionCount || 0} جلسة</p>
              </button>
              <div className="flex gap-2 mt-3 pt-3 border-t border-black/5">
                <button type="button" className="osrty-btn-outline text-xs" onClick={() => startEditPlan(p)}>تعديل الخطة</button>
                <button type="button" className="osrty-btn-outline text-xs text-burgundy" disabled={busy} onClick={() => deletePlan(p._id)}>حذف الخطة</button>
              </div>
            </div>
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
                  {editingSessionId && <button type="button" className="osrty-btn-outline text-sm" onClick={() => { setEditingSessionId(null); setHasPlanB(false); setSessionForm(blankSession); }}>إلغاء التعديل</button>}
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
                <div className="rounded-2xl border border-gold/30 bg-gold/5 p-4 space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" checked={hasPlanB} onChange={(e) => setHasPlanB(e.target.checked)} />
                    <span className="font-display font-semibold text-deepblue">إضافة Plan B لليوم</span>
                  </label>
                  <p className="text-xs text-ink/60">خطة بديلة لنفس اليوم، تُستخدم عند تعذر تنفيذ الخطة الأساسية أو حسب احتياج الخدمة.</p>
                  {hasPlanB && (
                    <div className="space-y-3 pt-2 border-t border-gold/20">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <input className="osrty-input" placeholder="عنوان Plan B" value={sessionForm.planB?.title || ''} onChange={(e) => setSessionForm({ ...sessionForm, planB: { ...emptyPlanB(), ...(sessionForm.planB || {}), title: e.target.value } })} />
                        <input className="osrty-input" placeholder="موضوع Plan B" value={sessionForm.planB?.topic || ''} onChange={(e) => setSessionForm({ ...sessionForm, planB: { ...emptyPlanB(), ...(sessionForm.planB || {}), topic: e.target.value } })} />
                        <select className="osrty-input" value={sessionForm.planB?.responsibleServant || ''} onChange={(e) => setSessionForm({ ...sessionForm, planB: { ...emptyPlanB(), ...(sessionForm.planB || {}), responsibleServant: e.target.value } })}>
                          <option value="">مسؤول Plan B — بدون تحديد</option>
                          {servants.map((s) => <option key={s._id} value={s._id}>{s.fullName}</option>)}
                        </select>
                        <input className="osrty-input" placeholder="مكان Plan B" value={sessionForm.planB?.location || ''} onChange={(e) => setSessionForm({ ...sessionForm, planB: { ...emptyPlanB(), ...(sessionForm.planB || {}), location: e.target.value } })} />
                      </div>
                      <textarea className="osrty-input" rows={2} placeholder="محتوى / وصف Plan B" value={sessionForm.planB?.description || ''} onChange={(e) => setSessionForm({ ...sessionForm, planB: { ...emptyPlanB(), ...(sessionForm.planB || {}), description: e.target.value } })} />
                      <div className="grid sm:grid-cols-2 gap-3">
                        <textarea className="osrty-input" rows={2} placeholder="الهدف الرئيسي لـPlan B" value={sessionForm.planB?.mainObjective || ''} onChange={(e) => setSessionForm({ ...sessionForm, planB: { ...emptyPlanB(), ...(sessionForm.planB || {}), mainObjective: e.target.value } })} />
                        <textarea className="osrty-input" rows={2} placeholder="الهدف الروحي لـPlan B" value={sessionForm.planB?.spiritualGoal || ''} onChange={(e) => setSessionForm({ ...sessionForm, planB: { ...emptyPlanB(), ...(sessionForm.planB || {}), spiritualGoal: e.target.value } })} />
                      </div>
                      <textarea className="osrty-input" rows={2} placeholder="أنشطة Plan B (افصل بين الأنشطة بأسطر)" value={(sessionForm.planB?.plannedActivities || []).join('\n')} onChange={(e) => setSessionForm({ ...sessionForm, planB: { ...emptyPlanB(), ...(sessionForm.planB || {}), plannedActivities: e.target.value.split('\n') } })} />
                      <textarea className="osrty-input" rows={2} placeholder="ملاحظات Plan B" value={sessionForm.planB?.notes || ''} onChange={(e) => setSessionForm({ ...sessionForm, planB: { ...emptyPlanB(), ...(sessionForm.planB || {}), notes: e.target.value } })} />
                    </div>
                  )}
                </div>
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
                    {s.mainObjective && <p className="text-sm text-ink/70"><strong>الهدف:</strong> {s.mainObjective}</p>}
                    {s.plannedActivities?.length > 0 && <ul className="list-disc list-inside text-sm text-ink/80">{s.plannedActivities.map((a, i) => <li key={i}>{a}</li>)}</ul>}
                    {s.planB && <div className="rounded-2xl border border-gold/30 bg-gold/5 p-3 mt-3">
                      <p className="font-display font-semibold text-deepblue">Plan B{ s.planB.title ? ` — ${s.planB.title}` : '' }</p>
                      {s.planB.topic && <p className="text-sm mt-1"><strong>الموضوع:</strong> {s.planB.topic}</p>}
                      {s.planB.description && <p className="text-sm mt-1">{s.planB.description}</p>}
                      {s.planB.responsibleServant && <p className="text-xs text-ink/60 mt-1"><strong>المسؤول:</strong> {s.planB.responsibleServant.fullName || s.planB.responsibleServant}</p>}
                    </div>}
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
