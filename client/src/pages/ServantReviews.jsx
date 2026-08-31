import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

const TASK_LABELS = {
  COMPLETED: 'مكتملة', PARTIALLY_COMPLETED: 'مكتملة جزئيًا', NOT_COMPLETED: 'غير مكتملة',
};

export default function ServantReviews() {
  const { user } = useAuth();
  const [servants, setServants] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [selectedServant, setSelectedServant] = useState('');
  const [selectedMeeting, setSelectedMeeting] = useState('');
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState({ roleOnThatDay: '', taskCompletion: 'COMPLETED', rating: 8, notes: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/servants?familyId=${user.family}`).then((res) => setServants(res.data.servants.filter((s) => s.role === 'FAMILY_SERVANT')));
    api.get(`/meetings?familyId=${user.family}`).then((res) => {
      const past = res.data.meetings.filter((m) => new Date(m.date) <= new Date()).sort((a, b) => new Date(b.date) - new Date(a.date));
      setMeetings(past);
      if (past.length) setSelectedMeeting(past[0]._id);
    });
  }, []);

  useEffect(() => {
    if (!selectedServant) {
      setHistory([]);
      return;
    }
    api.get(`/evaluations/servants/${selectedServant}`).then((res) => setHistory(res.data.evaluations)).catch(() => setHistory([]));
  }, [selectedServant]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!selectedServant || !selectedMeeting) {
      setError('يرجى اختيار الخادم والاجتماع.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/evaluations/servants', { servantId: selectedServant, meetingId: selectedMeeting, ...form });
      setMessage('تم حفظ التقييم.');
      const res = await api.get(`/evaluations/servants/${selectedServant}`);
      setHistory(res.data.evaluations);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const yearlyAverage = history.length ? (history.reduce((s, e) => s + e.rating, 0) / history.length).toFixed(1) : null;
  const selectedServantObj = servants.find((s) => s._id === selectedServant);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">تقييم الخدام</h1>

      <div className="osrty-card grid sm:grid-cols-2 gap-3">
        <div>
          <label className="osrty-label">الخادم</label>
          <select className="osrty-input" value={selectedServant} onChange={(e) => setSelectedServant(e.target.value)}>
            <option value="">اختر خادمًا</option>
            {servants.map((s) => <option key={s._id} value={s._id}>{s.fullName}</option>)}
          </select>
        </div>
        <div>
          <label className="osrty-label">الاجتماع</label>
          <select className="osrty-input" value={selectedMeeting} onChange={(e) => setSelectedMeeting(e.target.value)}>
            <option value="">اختر اجتماعًا</option>
            {meetings.map((m) => (
              <option key={m._id} value={m._id}>{new Date(m.date).toLocaleDateString('ar-EG')} — {m.title || 'اجتماع'}</option>
            ))}
          </select>
        </div>
      </div>

      {selectedServant && (
        <form onSubmit={handleSubmit} className="osrty-card space-y-3">
          <h2 className="font-display font-semibold text-deepblue">تقييم {selectedServantObj?.fullName}</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input className="osrty-input" placeholder="الدور في هذا اليوم" value={form.roleOnThatDay} onChange={(e) => setForm({ ...form, roleOnThatDay: e.target.value })} />
            <select className="osrty-input" value={form.taskCompletion} onChange={(e) => setForm({ ...form, taskCompletion: e.target.value })}>
              {Object.entries(TASK_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="osrty-label">التقييم: {form.rating}/10</label>
            <input type="range" min="1" max="10" className="w-full" value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })} />
          </div>
          <textarea className="osrty-input" placeholder="ملاحظات" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          {error && <p className="text-burgundy text-sm">{error}</p>}
          {message && <p className="text-deepblue text-sm">{message}</p>}
          <button className="osrty-btn-primary" disabled={busy}>{busy ? '...' : 'حفظ التقييم'}</button>
        </form>
      )}

      {selectedServant && (
        <div className="osrty-card">
          <div className="flex justify-between items-center mb-3">
            <h2 className="font-display font-semibold text-deepblue">السجل السابق</h2>
            {yearlyAverage && (
              <span className="text-sm bg-gold/10 text-gold-light bg-deepblue px-3 py-1 rounded-full font-semibold">
                متوسط السنة: {yearlyAverage}/10
              </span>
            )}
          </div>
          {history.length === 0 && <p className="text-ink/50">لا يوجد تقييمات سابقة.</p>}
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h._id} className="border-b border-black/5 pb-2 last:border-0">
                <div className="flex justify-between text-sm">
                  <span>{h.meeting?.date ? new Date(h.meeting.date).toLocaleDateString('ar-EG') : ''} — {h.meeting?.title}</span>
                  <span className="font-semibold">{h.rating}/10</span>
                </div>
                <p className="text-xs text-ink/50">{TASK_LABELS[h.taskCompletion]} {h.notes && `· ${h.notes}`}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
