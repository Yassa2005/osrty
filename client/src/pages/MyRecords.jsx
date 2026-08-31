import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

const TASK_LABELS = {
  COMPLETED: 'مكتملة', PARTIALLY_COMPLETED: 'مكتملة جزئيًا', NOT_COMPLETED: 'غير مكتملة',
};

export function MyEvaluations() {
  const { user } = useAuth();
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/evaluations/servants/${user._id}`).then((res) => setHistory(res.data.evaluations)).catch((err) => setError(err.message));
  }, []);

  const average = history.length ? (history.reduce((s, e) => s + e.rating, 0) / history.length).toFixed(1) : null;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="font-display text-2xl font-bold text-deepblue">تقييماتي</h1>
        {average && <span className="text-sm bg-deepblue text-gold-light px-3 py-1 rounded-full font-semibold">المتوسط: {average}/10</span>}
      </div>
      {error && <p className="text-burgundy">{error}</p>}
      {history.length === 0 && <p className="text-ink/50">لا يوجد تقييمات بعد.</p>}
      <div className="space-y-2">
        {history.map((h) => (
          <div key={h._id} className="osrty-card">
            <div className="flex justify-between text-sm">
              <span>{h.meeting?.date ? new Date(h.meeting.date).toLocaleDateString('ar-EG') : ''} — {h.meeting?.title}</span>
              <span className="font-semibold text-deepblue">{h.rating}/10</span>
            </div>
            <p className="text-xs text-ink/50 mt-1">{TASK_LABELS[h.taskCompletion]} {h.notes && `· ${h.notes}`}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MyAttendance() {
  const { user } = useAuth();
  const [meetings, setMeetings] = useState([]);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get(`/meetings?familyId=${user.family}`).then((res) => {
      const past = res.data.meetings.filter((m) => new Date(m.date) <= new Date()).sort((a, b) => new Date(b.date) - new Date(a.date));
      setMeetings(past);
    }).catch((err) => setError(err.message));

    api.get(`/reports/servant/${user._id}`).then((res) => setStats(res.data)).catch(() => {});
  }, []);

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <h1 className="font-display text-2xl font-bold text-deepblue">حضوري</h1>
      {error && <p className="text-burgundy">{error}</p>}

      {stats && (
        <div className="grid grid-cols-3 gap-2">
          <div className="osrty-card text-center py-3">
            <div className="text-xl font-display font-extrabold text-deepblue">{stats.meetingsAttended}/{stats.meetingsExpected}</div>
            <div className="text-xs text-ink/60">الاجتماعات</div>
          </div>
          <div className="osrty-card text-center py-3">
            <div className="text-xl font-display font-extrabold text-deepblue">{stats.prayerAttendance}</div>
            <div className="text-xs text-ink/60">حضور الصلاة</div>
          </div>
          <div className="osrty-card text-center py-3">
            <div className="text-xl font-display font-extrabold text-deepblue">{stats.latenessCount}</div>
            <div className="text-xs text-ink/60">مرات التأخير</div>
          </div>
        </div>
      )}

      <p className="text-sm text-ink/50 pt-2">سجل الاجتماعات السابقة يظهر في صفحة الاجتماعات — افتح أي اجتماع لرؤية تفاصيل حضورك فيه.</p>
      <div className="space-y-2">
        {meetings.map((m) => (
          <Link key={m._id} to={`/secretary/meetings/${m._id}`} className="osrty-card flex justify-between items-center block hover:shadow-md transition-shadow">
            <span>{m.title || 'اجتماع الأسرة'}</span>
            <span className="text-sm text-ink/50">{new Date(m.date).toLocaleDateString('ar-EG')}</span>
          </Link>
        ))}
        {meetings.length === 0 && <p className="text-ink/50">لا توجد اجتماعات سابقة بعد.</p>}
      </div>
    </div>
  );
}
