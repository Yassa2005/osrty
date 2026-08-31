import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

export default function Scanner() {
  const { user } = useAuth();
  const isSecretary = user.role === 'FAMILY_SECRETARY';
  const [meeting, setMeeting] = useState(null);
  const [subject, setSubject] = useState(isSecretary ? 'SERVANT' : 'BENEFICIARY');
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const scannerRef = useRef(null);
  const containerId = 'osrty-qr-reader';

  useEffect(() => {
    api.get('/meetings/next').then((res) => setMeeting(res.data.meeting)).catch((err) => setError(err.message));
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  async function startScan() {
    setError('');
    setResult(null);
    setScanning(true);
    const scanner = new Html5Qrcode(containerId);
    scannerRef.current = scanner;
    try {
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: 250 },
        async (decodedText) => {
          await scanner.stop();
          setScanning(false);
          await handleScan(decodedText);
        },
        () => {} // ignore per-frame scan failures
      );
    } catch (err) {
      setError('تعذّر الوصول إلى الكاميرا. يمكنك استخدام الإدخال اليدوي بالأسفل.');
      setScanning(false);
    }
  }

  async function stopScan() {
    if (scannerRef.current) {
      await scannerRef.current.stop().catch(() => {});
    }
    setScanning(false);
  }

  async function handleScan(qrToken) {
    if (!meeting) return;
    try {
      const endpoint = subject === 'SERVANT' ? '/attendance/servant/scan' : '/attendance/beneficiary/scan';
      const res = await api.post(endpoint, { meetingId: meeting._id, qrToken });
      setResult({ ok: true, data: res.data });
    } catch (err) {
      setResult({ ok: false, message: err.message });
    }
  }

  const [manualToken, setManualToken] = useState('');
  async function handleManualSubmit(e) {
    e.preventDefault();
    if (!manualToken) return;
    await handleScan(manualToken);
    setManualToken('');
  }

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">ماسح الحضور</h1>

      {!meeting && !error && <p className="text-ink/50">لا يوجد اجتماع قادم ضمن نافذة الحضور الآن.</p>}
      {error && <p className="text-burgundy">{error}</p>}

      {meeting && (
        <div className="osrty-card">
          <p className="font-semibold">{meeting.title || 'اجتماع الأسرة'}</p>
          <p className="text-sm text-ink/60">{new Date(meeting.date).toLocaleDateString('ar-EG')} · {meeting.startTime}</p>
          <p className="text-xs text-ink/40 mt-1">الحضور متاح من ساعة قبل الاجتماع حتى ساعة بعده.</p>
        </div>
      )}

      {isSecretary && (
        <div className="flex gap-2">
          <button className={`osrty-btn-outline flex-1 ${subject === 'SERVANT' ? 'bg-deepblue text-white' : ''}`} onClick={() => setSubject('SERVANT')}>
            حضور خادم
          </button>
          <button className={`osrty-btn-outline flex-1 ${subject === 'BENEFICIARY' ? 'bg-deepblue text-white' : ''}`} onClick={() => setSubject('BENEFICIARY')}>
            حضور مخدوم
          </button>
        </div>
      )}

      <div className="osrty-card text-center">
        <div id={containerId} className="mx-auto" style={{ width: '100%', maxWidth: 320 }} />
        {!scanning ? (
          <button className="osrty-btn-primary mt-3" onClick={startScan} disabled={!meeting}>تشغيل الكاميرا ومسح QR</button>
        ) : (
          <button className="osrty-btn-outline mt-3" onClick={stopScan}>إيقاف المسح</button>
        )}
      </div>

      <form onSubmit={handleManualSubmit} className="osrty-card space-y-2">
        <label className="osrty-label">أو أدخل رمز QR يدويًا (لو الكاميرا غير متاحة)</label>
        <div className="flex gap-2">
          <input className="osrty-input" value={manualToken} onChange={(e) => setManualToken(e.target.value)} placeholder="SRV_... أو BEN_..." />
          <button className="osrty-btn-outline" disabled={!meeting}>تسجيل</button>
        </div>
      </form>

      {result && (
        <div className={`osrty-card ${result.ok ? 'border-gold' : 'border-burgundy'}`}>
          {result.ok ? (
            <div>
              <p className="text-lg">✅ تم تسجيل الحضور</p>
              {result.data.servant && <p className="font-semibold mt-1">{result.data.servant.fullName}</p>}
              {result.data.beneficiary && <p className="font-semibold mt-1">{result.data.beneficiary.fullName}</p>}
              {'prayerPresent' in result.data && (
                <p className="text-sm text-ink/60 mt-1">{result.data.prayerPresent ? 'حاضر الصلاة والاجتماع' : 'حاضر الاجتماع فقط'}</p>
              )}
            </div>
          ) : (
            <p className="text-burgundy">{result.message}</p>
          )}
        </div>
      )}
    </div>
  );
}
