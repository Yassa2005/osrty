import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

export function Meetings() {
  const { user } = useAuth();
  const [meetings, setMeetings] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/meetings?familyId=${user.family}`).then((res) => setMeetings(res.data.meetings)).catch((err) => setError(err.message));
  }, []);

  const upcoming = meetings.filter((m) => new Date(m.date) >= new Date());
  const past = meetings.filter((m) => new Date(m.date) < new Date());

  function MeetingRow(m) {
    return (
      <Link key={m._id} to={`/secretary/meetings/${m._id}`} className="osrty-card flex justify-between items-center block hover:shadow-md transition-shadow">
        <div>
          <p className="font-semibold">{m.title || 'اجتماع الأسرة'}</p>
          <p className="text-sm text-ink/60">{new Date(m.date).toLocaleDateString('ar-EG')} · {m.startTime}
            {m.responsibleServant && ` · ${m.responsibleServant.fullName}`}
          </p>
        </div>
        <span className={`text-xs px-2 py-1 rounded-full shrink-0 ${m.isManuallyAdded ? 'bg-burgundy/10 text-burgundy' : 'bg-deepblue/10 text-deepblue'}`}>
          {m.isManuallyAdded ? 'اجتماع إضافي' : 'اجتماع مخطط'}
        </span>
      </Link>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">الاجتماعات</h1>
      {error && <p className="text-burgundy">{error}</p>}

      <section className="space-y-2">
        <h2 className="font-display font-semibold text-deepblue">القادمة</h2>
        {upcoming.length === 0 && <p className="text-ink/50">لا توجد اجتماعات قادمة.</p>}
        {upcoming.map(MeetingRow)}
      </section>

      <section className="space-y-2">
        <h2 className="font-display font-semibold text-deepblue">السابقة</h2>
        {past.length === 0 && <p className="text-ink/50">لا توجد اجتماعات سابقة بعد.</p>}
        {past.map(MeetingRow)}
      </section>
    </div>
  );
}

const editableFields = [
  ['title', 'العنوان'], ['topic', 'الموضوع'], ['location', 'المكان'],
  ['description', 'الوصف'], ['notes', 'ملاحظات'],
  ['spiritualGoal', 'الهدف الروحي'], ['serviceGoal', 'هدف الخدمة'],
  ['mainObjective', 'الهدف الرئيسي'], ['expectedOutcome', 'النتيجة المتوقعة'],
];

export function MeetingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isSecretary = user.role === 'FAMILY_SECRETARY';
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [activitiesText, setActivitiesText] = useState('');
  const [saveError, setSaveError] = useState('');
  const [busy, setBusy] = useState(false);

  function load() {
    api.get(`/meetings/${id}/summary`).then((res) => {
      setSummary(res.data);
      const m = res.data.meeting;
      setForm({
        title: m.title || '', topic: m.topic || '', location: m.location || '',
        description: m.description || '', notes: m.notes || '',
        spiritualGoal: m.spiritualGoal || '', serviceGoal: m.serviceGoal || '',
        mainObjective: m.mainObjective || '', expectedOutcome: m.expectedOutcome || '',
      });
      setActivitiesText((m.plannedActivities || []).join('\n'));
    }).catch((err) => setError(err.message));
  }
  useEffect(load, [id]);

  async function handleSave(e) {
    e.preventDefault();
    setSaveError('');
    setBusy(true);
    try {
      await api.patch(`/meetings/${id}`, {
        ...form,
        plannedActivities: activitiesText.split('\n').map((s) => s.trim()).filter(Boolean),
      });
      setEditing(false);
      load();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <p className="text-burgundy">{error}</p>;
  if (!summary) return <p className="text-ink/50">...جاري التحميل</p>;

  const { meeting, servantAttendance, beneficiaryAttendance, totals } = summary;
  const isPast = new Date(meeting.date) < new Date();

  return (
    <div className="space-y-6 print:text-black">
      <div className="flex justify-between items-start gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-deepblue">{meeting.title || 'اجتماع الأسرة'}</h1>
          <p className="text-ink/60">{new Date(meeting.date).toLocaleDateString('ar-EG')} · {meeting.startTime} · {meeting.location}</p>
        </div>
        <div className="flex gap-2 print:hidden shrink-0">
          {isSecretary && !editing && <button className="osrty-btn-outline text-sm" onClick={() => setEditing(true)}>تعديل</button>}
          <button onClick={() => window.print()} className="osrty-btn-outline text-sm">طباعة الملخص</button>
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="osrty-card space-y-3">
          <h2 className="font-display font-semibold text-deepblue">تعديل بيانات الاجتماع</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {editableFields.map(([key, label]) => (
              <div key={key} className={['description', 'notes', 'expectedOutcome'].includes(key) ? 'sm:col-span-2' : ''}>
                <label className="osrty-label">{label}</label>
                <input className="osrty-input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
              </div>
            ))}
          </div>
          <div>
            <label className="osrty-label">الأنشطة المخططة (سطر لكل نشاط)</label>
            <textarea className="osrty-input" rows={4} value={activitiesText} onChange={(e) => setActivitiesText(e.target.value)} />
          </div>
          {saveError && <p className="text-burgundy text-sm">{saveError}</p>}
          <div className="flex gap-2">
            <button className="osrty-btn-primary" disabled={busy}>{busy ? '...' : 'حفظ'}</button>
            <button type="button" className="osrty-btn-outline" onClick={() => setEditing(false)}>إلغاء</button>
          </div>
        </form>
      ) : (
        <div className="osrty-card space-y-2">
          <h2 className="font-display font-semibold text-deepblue mb-1">تفاصيل الاجتماع</h2>
          {meeting.topic && <p><span className="text-ink/50">الموضوع:</span> {meeting.topic}</p>}
          {meeting.responsibleServant && <p><span className="text-ink/50">المسؤول:</span> {meeting.responsibleServant.fullName}</p>}
          {meeting.description && <p><span className="text-ink/50">الوصف:</span> {meeting.description}</p>}
          {meeting.plannedActivities?.length > 0 && (
            <div>
              <span className="text-ink/50">الأنشطة المخططة:</span>
              <ul className="list-disc list-inside mt-1 text-sm">
                {meeting.plannedActivities.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            </div>
          )}
          {meeting.spiritualGoal && <p><span className="text-ink/50">الهدف الروحي:</span> {meeting.spiritualGoal}</p>}
          {meeting.serviceGoal && <p><span className="text-ink/50">هدف الخدمة:</span> {meeting.serviceGoal}</p>}
          {meeting.mainObjective && <p><span className="text-ink/50">الهدف الرئيسي:</span> {meeting.mainObjective}</p>}
          {meeting.expectedOutcome && <p><span className="text-ink/50">النتيجة المتوقعة:</span> {meeting.expectedOutcome}</p>}
          {meeting.notes && <p><span className="text-ink/50">ملاحظات:</span> {meeting.notes}</p>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 print:hidden">
        <div className="osrty-card text-center">
          <div className="text-2xl font-display font-extrabold text-deepblue">{totals.servantsPresent}/{totals.servantsTotal}</div>
          <div className="text-sm text-ink/60">حضور الخدام</div>
        </div>
        <div className="osrty-card text-center">
          <div className="text-2xl font-display font-extrabold text-deepblue">{totals.beneficiariesPresent}/{totals.beneficiariesTotal}</div>
          <div className="text-sm text-ink/60">حضور المخدومين</div>
        </div>
      </div>

      {isSecretary && isPast && (
        <Link to="/secretary/servant-reviews" className="osrty-btn-gold inline-block print:hidden">تقييم الخدام عن هذا الاجتماع</Link>
      )}

      <div className="osrty-card overflow-x-auto">
        <h2 className="font-display font-semibold mb-3">حضور الخدام</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-right text-ink/50 border-b">
              <th className="py-2">الاسم</th><th>الحالة</th><th>الصلاة</th><th>الاجتماع</th><th>الطريقة</th>
            </tr>
          </thead>
          <tbody>
            {servantAttendance.map((s) => (
              <tr key={s.name} className="border-b border-black/5">
                <td className="py-2">{s.name}</td>
                <td>{s.present ? '✅ حاضر' : '❌ غائب'}</td>
                <td>{s.prayerPresent ? '✅' : '—'}</td>
                <td>{s.meetingPresent ? '✅' : '—'}</td>
                <td className="text-ink/50">{s.method || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="osrty-card overflow-x-auto">
        <h2 className="font-display font-semibold mb-3">حضور المخدومين</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-right text-ink/50 border-b"><th className="py-2">الاسم</th><th>الحالة</th><th>الطريقة</th></tr>
          </thead>
          <tbody>
            {beneficiaryAttendance.map((b) => (
              <tr key={b.name} className="border-b border-black/5">
                <td className="py-2">{b.name}</td>
                <td>{b.present ? '✅ حاضر' : '❌ غائب'}</td>
                <td className="text-ink/50">{b.method || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
