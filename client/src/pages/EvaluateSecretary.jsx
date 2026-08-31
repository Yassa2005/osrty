import React, { useState } from 'react';
import api from '../api.js';

export default function EvaluateSecretary() {
  const [score, setScore] = useState(8);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post('/evaluations/secretary', { score, feedback });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="max-w-md mx-auto mt-10 osrty-card text-center">
        <p className="text-lg">🙏 شكرًا لك</p>
        <p className="text-ink/60 mt-2">تم إرسال تقييمك بشكل مجهول تمامًا. لا يمكن لأمين الأسرة معرفة من قام بإرساله.</p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto space-y-4">
      <h1 className="font-display text-2xl font-bold text-deepblue">تقييم أمين الأسرة</h1>
      <p className="text-sm text-ink/60">هذا التقييم مجهول تمامًا — لن يتم الكشف عن هويتك لأمين الأسرة بأي شكل.</p>
      <form onSubmit={handleSubmit} className="osrty-card space-y-4">
        <div>
          <label className="osrty-label">التقييم: {score}/10</label>
          <input type="range" min="1" max="10" className="w-full" value={score} onChange={(e) => setScore(Number(e.target.value))} />
        </div>
        <textarea className="osrty-input" rows={4} placeholder="ملاحظات (اختياري)" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
        {error && <p className="text-burgundy text-sm">{error}</p>}
        <button className="osrty-btn-primary w-full" disabled={busy}>{busy ? '...' : 'إرسال التقييم بشكل مجهول'}</button>
      </form>
    </div>
  );
}
