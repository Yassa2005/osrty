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

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-deepblue">الاجتماعات</h1>
      {error && <p className="text-burgundy">{error}</p>}
      <div className="space-y-2">
        {meetings.map((m) => (
          <Link key={m._id} to={`/secretary/meetings/${m._id}`} className="osrty-card flex justify-between items-center block hover:shadow-md transition-shadow">
            <div>
              <p className="font-semibold">{m.title || 'اجتماع الأسرة'}</p>
              <p className="text-sm text-ink/60">{new Date(m.date).toLocaleDateString('ar-EG')} · {m.startTime}</p>
            </div>
            <span className={`text-xs px-2 py-1 rounded-full ${m.isManuallyAdded ? 'bg-burgundy/10 text-burgundy' : 'bg-deepblue/10 text-deepblue'}`}>
              {m.isManuallyAdded ? 'اجتماع إضافي' : 'اجتماع مخطط'}
            </span>
          </Link>
        ))}
        {meetings.length === 0 && <p className="text-ink/50">لا توجد اجتماعات بعد.</p>}
      </div>
    </div>
  );
}

export function MeetingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  function load() {
    api.get(`/meetings/${id}/summary`).then((res) => setSummary(res.data)).catch((err) => setError(err.message));
  }
  useEffect(load, [id]);

  if (error) return <p className="text-burgundy">{error}</p>;
  if (!summary) return <p className="text-ink/50">...جاري التحميل</p>;

  const { meeting, servantAttendance, beneficiaryAttendance, totals } = summary;

  return (
    <div className="space-y-6 print:text-black">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="font-display text-2xl font-bold text-deepblue">{meeting.title || 'ملخص يوم الاجتماع'}</h1>
          <p className="text-ink/60">{new Date(meeting.date).toLocaleDateString('ar-EG')} · {meeting.startTime} · {meeting.location}</p>
          {meeting.topic && <p className="text-ink/70 mt-1">الموضوع: {meeting.topic}</p>}
        </div>
        <button onClick={() => window.print()} className="osrty-btn-outline print:hidden">طباعة الملخص</button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="osrty-card text-center">
          <div className="text-2xl font-display font-extrabold text-deepblue">{totals.servantsPresent}/{totals.servantsTotal}</div>
          <div className="text-sm text-ink/60">حضور الخدام</div>
        </div>
        <div className="osrty-card text-center">
          <div className="text-2xl font-display font-extrabold text-deepblue">{totals.beneficiariesPresent}/{totals.beneficiariesTotal}</div>
          <div className="text-sm text-ink/60">حضور المخدومين</div>
        </div>
      </div>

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
