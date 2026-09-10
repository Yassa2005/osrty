import React, { useEffect, useState } from 'react';
import api from '../api.js';

function toDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function PlanViewer() {
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [plan, setPlan] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadPlans() {
    setBusy(true);
    setError('');
    try {
      const res = await api.get('/plans');
      setPlans(res.data.plans || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function openPlan(id) {
    setBusy(true);
    setError('');
    try {
      const res = await api.get(`/plans/${id}`);
      setSelectedPlanId(id);
      setPlan(res.data.plan);
      setSessions(res.data.sessions || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    loadPlans();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-deepblue">عرض الخطط</h1>
        <p className="text-sm text-ink/60 mt-1">عرض الخطط وأيامها وتفاصيل كل يوم بدون الدخول في وضع التعديل.</p>
      </div>

      {error && <p className="osrty-card text-burgundy">{error}</p>}

      <section className="grid lg:grid-cols-[280px_1fr] gap-5">
        <div className="space-y-2">
          <h2 className="font-display font-semibold text-deepblue">الخطط المتاحة</h2>
          {plans.map((item) => (
            <button
              key={item._id}
              type="button"
              onClick={() => openPlan(item._id)}
              className={`osrty-card w-full text-right ${selectedPlanId === item._id ? 'ring-2 ring-gold' : ''}`}
            >
              <p className="font-semibold">{item.name || item.type}</p>
              <p className="text-xs text-ink/60 mt-1">{toDate(item.startDate)} → {toDate(item.endDate)}</p>
              <p className="text-xs text-ink/50 mt-1">{item.sessionCount || 0} يوم / جلسة</p>
            </button>
          ))}
          {!busy && plans.length === 0 && <p className="text-sm text-ink/50">لا توجد خطط متاحة حاليًا.</p>}
        </div>

        <div className="space-y-4">
          {plan ? (
            <>
              <div className="osrty-card">
                <h2 className="font-display text-xl font-bold text-deepblue">{plan.name || plan.type}</h2>
                <p className="text-sm text-ink/60 mt-1">{toDate(plan.startDate)} → {toDate(plan.endDate)}</p>
                {plan.description && <p className="mt-2 text-sm">{plan.description}</p>}
              </div>

              <div className="space-y-3">
                <h3 className="font-display font-semibold text-deepblue">أيام الخطة ({sessions.length})</h3>
                {sessions.map((session, index) => (
                  <article key={session._id} className="osrty-card space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-gold font-semibold">اليوم {index + 1}</p>
                        <h4 className="font-display font-semibold text-lg text-deepblue mt-1">{session.title || 'اجتماع بدون عنوان'}</h4>
                        <p className="text-sm text-ink/60 mt-1">{toDate(session.date)} · {session.startTime || '—'} · {session.durationMinutes || 90} دقيقة</p>
                      </div>
                      {session.responsibleServant && (
                        <span className="text-sm px-3 py-1 rounded-full bg-deepblue/10 text-deepblue">
                          المسؤول: {session.responsibleServant.fullName}
                        </span>
                      )}
                    </div>

                    {session.topic && <div><p className="text-xs text-ink/50">الموضوع</p><p className="text-sm mt-1">{session.topic}</p></div>}
                    {session.description && <div><p className="text-xs text-ink/50">المحتوى / الوصف</p><p className="text-sm mt-1 whitespace-pre-wrap">{session.description}</p></div>}
                    {session.mainObjective && <div><p className="text-xs text-ink/50">الهدف الرئيسي</p><p className="text-sm mt-1">{session.mainObjective}</p></div>}

                    {session.plannedActivities?.length > 0 && (
                      <div>
                        <p className="text-xs text-ink/50 mb-1">الأنشطة</p>
                        <ul className="list-disc list-inside text-sm space-y-1">
                          {session.plannedActivities.map((activity, i) => <li key={i}>{activity}</li>)}
                        </ul>
                      </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-3 text-sm">
                      {session.spiritualGoal && <div className="rounded-lg bg-deepblue/5 p-3"><p className="text-xs text-ink/50">الهدف الروحي</p><p className="mt-1">{session.spiritualGoal}</p></div>}
                      {session.serviceGoal && <div className="rounded-lg bg-deepblue/5 p-3"><p className="text-xs text-ink/50">هدف الخدمة</p><p className="mt-1">{session.serviceGoal}</p></div>}
                      {session.expectedOutcome && <div className="rounded-lg bg-deepblue/5 p-3"><p className="text-xs text-ink/50">النتيجة المتوقعة</p><p className="mt-1">{session.expectedOutcome}</p></div>}
                      {session.location && <div className="rounded-lg bg-deepblue/5 p-3"><p className="text-xs text-ink/50">المكان</p><p className="mt-1">{session.location}</p></div>}
                    </div>

                    {session.notes && <div className="rounded-lg border border-gold/30 p-3 text-sm"><p className="text-xs text-ink/50">ملاحظات</p><p className="mt-1 whitespace-pre-wrap">{session.notes}</p></div>}
                  </article>
                ))}
                {sessions.length === 0 && <div className="osrty-card text-sm text-ink/50">هذه الخطة لم تتم إضافة أيام إليها بعد.</div>}
              </div>
            </>
          ) : (
            <div className="osrty-card text-sm text-ink/50">اختر خطة من القائمة لعرض أيامها وتفاصيلها.</div>
          )}
        </div>
      </section>
    </div>
  );
}
