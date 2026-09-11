import React, { useEffect, useState } from 'react';
import api from '../api.js';

function toDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

function IconChevron() {
  return <svg className="expand-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>;
}

export default function PlanViewer() {
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [plan, setPlan] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [openDay, setOpenDay] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadPlans() {
    setBusy(true); setError('');
    try { const res = await api.get('/plans'); setPlans(res.data.plans || []); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function openPlan(id) {
    setBusy(true); setError(''); setOpenDay(null);
    try {
      const res = await api.get(`/plans/${id}`);
      setSelectedPlanId(id); setPlan(res.data.plan); setSessions(res.data.sessions || []);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  useEffect(() => { loadPlans(); }, []);

  return (
    <div className="space-y-6 animate-page-in">
      <section className="premium-frame p-6 sm:p-8">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="hero-cross">✝</div>
            <div>
              <p className="eyebrow">OSRTY • Service Plans</p>
              <h1 className="font-display text-2xl sm:text-3xl font-black text-deepblue">عرض الخطط</h1>
              <p className="text-sm text-ink/60 mt-2 max-w-2xl">اضغط على أي يوم لفتح تفاصيله كاملة، بدون الدخول إلى وضع التعديل.</p>
            </div>
          </div>
          <div className="hero-orb hidden md:block" aria-hidden="true" />
        </div>
      </section>

      {error && <div className="osrty-alert osrty-alert-error">{error}</div>}

      <section className="grid lg:grid-cols-[300px_1fr] gap-6">
        <aside className="space-y-3">
          <div className="flex items-center justify-between"><h2 className="font-display font-bold text-deepblue">الخطط المتاحة</h2><span className="text-xs text-ink/45">{plans.length} خطة</span></div>
          <div className="space-y-2.5">
            {plans.map((item) => (
              <button key={item._id} type="button" onClick={() => openPlan(item._id)} className={`osrty-card card-pop shine-hover w-full text-right ${selectedPlanId === item._id ? 'ring-2 ring-gold bg-white' : 'bg-white/75'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display font-bold text-deepblue">{item.name || item.type}</p>
                    <p className="text-xs text-ink/55 mt-1">{toDate(item.startDate)}</p>
                  </div>
                  <span className="text-[10px] px-2 py-1 rounded-full bg-gold/10 text-deepblue">{item.sessionCount || 0} جلسة</span>
                </div>
                <p className="text-[11px] text-ink/40 mt-2">حتى {toDate(item.endDate)}</p>
              </button>
            ))}
            {!busy && plans.length === 0 && <div className="osrty-card text-sm text-ink/50">لا توجد خطط متاحة حاليًا.</div>}
          </div>
        </aside>

        <div className="space-y-4">
          {busy && !plan && <div className="premium-frame p-8 text-center text-ink/55">جاري تجهيز الخطط…</div>}
          {plan ? (
            <>
              <div className="premium-frame p-6 sm:p-7">
                <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div>
                    <p className="eyebrow">الخطة المختارة</p>
                    <h2 className="font-display text-2xl font-black text-deepblue">{plan.name || plan.type}</h2>
                    <p className="text-sm text-ink/55 mt-1">{toDate(plan.startDate)} → {toDate(plan.endDate)}</p>
                    {plan.description && <p className="mt-3 text-sm leading-7 max-w-3xl">{plan.description}</p>}
                  </div>
                  <div className="glass-card rounded-2xl px-4 py-3 text-center min-w-[120px]">
                    <div className="text-2xl font-black text-gold">{sessions.length}</div>
                    <div className="text-xs text-ink/55">جلسة في الخطة</div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between"><h3 className="font-display font-bold text-deepblue text-lg">أيام الخطة</h3><span className="text-xs text-ink/45">اضغط على اليوم للتفاصيل</span></div>
                {sessions.map((session, index) => {
                  const isOpen = openDay === session._id;
                  const label = session.title || 'اجتماع بدون عنوان';
                  return (
                    <article key={session._id} className={`plan-day-card ${isOpen ? 'open' : ''}`}>
                      <button type="button" onClick={() => setOpenDay(isOpen ? null : session._id)} className="w-full text-right p-4 sm:p-5">
                        <div className="flex items-center gap-4">
                          <div className="shrink-0 w-11 h-11 rounded-2xl bg-deepblue text-gold grid place-items-center font-display font-black">{String(index + 1).padStart(2, '0')}</div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] uppercase tracking-[.16em] text-gold font-bold">{toDate(session.date)}</p>
                            <p className="font-display text-base sm:text-lg font-bold text-deepblue truncate mt-1">{label}</p>
                            <p className="text-xs text-ink/50 mt-1">{session.startTime || '—'} · {session.durationMinutes || 90} دقيقة{session.responsibleServant ? ` · ${session.responsibleServant.fullName}` : ''}</p>
                          </div>
                          <IconChevron />
                        </div>
                      </button>

                      {isOpen && (
                        <div className="reveal-panel px-4 sm:px-5 pb-5">
                          <div className="border-t border-black/5 pt-4 space-y-4">
                            {session.topic && <div><p className="text-xs text-ink/45">الموضوع</p><p className="mt-1 text-sm font-semibold">{session.topic}</p></div>}
                            {session.description && <div><p className="text-xs text-ink/45">المحتوى / الوصف</p><p className="mt-1 text-sm leading-7 whitespace-pre-wrap">{session.description}</p></div>}
                            {session.mainObjective && <div><p className="text-xs text-ink/45">الهدف الرئيسي</p><p className="mt-1 text-sm">{session.mainObjective}</p></div>}
                            {session.plannedActivities?.length > 0 && <div><p className="text-xs text-ink/45 mb-1">الأنشطة</p><ul className="list-disc list-inside text-sm space-y-1">{session.plannedActivities.map((activity, i) => <li key={i}>{activity}</li>)}</ul></div>}
                            <div className="grid sm:grid-cols-2 gap-3 text-sm">
                              {session.spiritualGoal && <div className="rounded-2xl bg-deepblue/5 p-3"><p className="text-xs text-ink/45">الهدف الروحي</p><p className="mt-1">{session.spiritualGoal}</p></div>}
                              {session.serviceGoal && <div className="rounded-2xl bg-deepblue/5 p-3"><p className="text-xs text-ink/45">هدف الخدمة</p><p className="mt-1">{session.serviceGoal}</p></div>}
                              {session.expectedOutcome && <div className="rounded-2xl bg-deepblue/5 p-3"><p className="text-xs text-ink/45">النتيجة المتوقعة</p><p className="mt-1">{session.expectedOutcome}</p></div>}
                              {session.location && <div className="rounded-2xl bg-deepblue/5 p-3"><p className="text-xs text-ink/45">المكان</p><p className="mt-1">{session.location}</p></div>}
                            </div>
                            {session.notes && <div className="rounded-2xl border border-gold/25 bg-gold/5 p-3 text-sm"><p className="text-xs text-ink/45">ملاحظات</p><p className="mt-1 whitespace-pre-wrap leading-7">{session.notes}</p></div>}
                            {session.planB && (
                              <div className="rounded-3xl border border-burgundy/15 bg-burgundy/5 p-4">
                                <div className="flex items-center justify-between gap-3">
                                  <div><p className="text-[10px] uppercase tracking-[.16em] text-burgundy font-black">الخطة البديلة · Plan B</p><p className="font-display font-bold text-deepblue mt-1">{session.planB.title || 'خطة بديلة'}</p></div>
                                  <span className="text-[10px] rounded-full px-2 py-1 bg-white text-burgundy border border-burgundy/10">بديل اليوم</span>
                                </div>
                                {session.planB.topic && <p className="text-sm mt-3"><span className="text-ink/45">الموضوع:</span> {session.planB.topic}</p>}
                                {session.planB.description && <p className="text-sm leading-7 mt-2 whitespace-pre-wrap">{session.planB.description}</p>}
                              </div>
                            )}
                            <div className="flex items-center justify-between gap-3 pt-1"><span className="text-xs text-ink/40">وضع العرض فقط — لا يوجد تعديل من هنا</span><button type="button" onClick={() => setOpenDay(null)} className="osrty-btn-outline text-xs">إغلاق</button></div>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
                {sessions.length === 0 && <div className="osrty-card text-sm text-ink/50">هذه الخطة لم تتم إضافة أيام إليها بعد.</div>}
              </div>
            </>
          ) : (
            <div className="premium-frame p-10 text-center"><div className="hero-cross mx-auto mb-4">✝</div><p className="font-display font-bold text-deepblue">اختر خطة من القائمة</p><p className="text-sm text-ink/50 mt-1">ستظهر الأيام هنا ويمكنك فتح كل يوم لرؤية التفاصيل الكاملة.</p></div>
          )}
        </div>
      </section>
    </div>
  );
}
