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
  const camerasRef = useRef(null);
  const containerId = 'osrty-qr-reader';

  useEffect(() => {
    api.get('/meetings/next').then((res) => setMeeting(res.data.meeting)).catch((err) => setError(err.message));
    return () => { stopScanner(); };
  }, []);

  async function stopScanner() {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      try { if (scanner.isScanning) await scanner.stop(); } catch (_) {}
      try { scanner.clear(); } catch (_) {}
    }
    setScanning(false);
  }

  async function startScan() {
    setError(''); setResult(null);
    if (!window.isSecureContext && location.hostname !== 'localhost') {
      setError('الكاميرا تحتاج اتصال HTTPS. افتح الموقع من رابط Vercel الرسمي وليس من اتصال غير آمن.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('المتصفح لا يدعم الوصول للكاميرا. جرّب Chrome أو Safari بإصدار حديث.');
      return;
    }
    try {
      const permissionStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      permissionStream.getTracks().forEach((track) => track.stop());
      const scanner = new Html5Qrcode(containerId, { verbose: false });
      scannerRef.current = scanner;
      camerasRef.current = await Html5Qrcode.getCameras();
      const preferred = camerasRef.current.find((c) => /back|rear|environment|خلف/i.test(c.label || '')) || camerasRef.current[0];
      const camera = preferred?.id || { facingMode: 'environment' };
      setScanning(true);
      await scanner.start(camera, { fps: 10, qrbox: { width: 240, height: 240 }, aspectRatio: 1 }, async (decodedText) => {
        await stopScanner();
        await handleScan(decodedText);
      }, () => {});
    } catch (err) {
      await stopScanner();
      const message = err?.name === 'NotAllowedError'
        ? 'تم رفض صلاحية الكاميرا. اسمح لـChrome بالكاميرا من إعدادات الموقع ثم جرّب مرة أخرى.'
        : 'تعذّر تشغيل الكاميرا. تأكد من عدم استخدام الكاميرا بواسطة تطبيق آخر، ثم جرّب مرة أخرى.';
      setError(message);
    }
  }

  async function handleScan(qrToken) {
    if (!meeting) return;
    try {
      const endpoint = subject === 'SERVANT' ? '/attendance/servant/scan' : '/attendance/beneficiary/scan';
      const res = await api.post(endpoint, { meetingId: meeting._id, qrToken });
      setResult({ ok: true, data: res.data });
    } catch (err) { setResult({ ok: false, message: err.message }); }
  }
  const [manualToken, setManualToken] = useState('');
  async function handleManualSubmit(e) { e.preventDefault(); if (!manualToken) return; await handleScan(manualToken.trim()); setManualToken(''); }

  return <div className="page-shell max-w-2xl mx-auto space-y-6 animate-page-in">
    <div className="hero-panel"><div className="cross-crest">✝</div><div><p className="eyebrow">OSRTY · الحضور</p><h1 className="font-display text-3xl font-bold text-deepblue">ماسح QR</h1><p className="text-sm text-ink/60 mt-1">سجّل حضور الخدام والمخدومين بسرعة، مع بديل يدوي عند تعذر الكاميرا.</p></div></div>
    {error && <div className="osrty-alert osrty-alert-error">{error}</div>}
    {!meeting && !error && <div className="osrty-card">لا يوجد اجتماع داخل نافذة الحضور الآن.</div>}
    {meeting && <div className="osrty-card gradient-border"><p className="font-semibold">{meeting.title || 'اجتماع الأسرة'}</p><p className="text-sm text-ink/60">{new Date(meeting.date).toLocaleDateString('ar-EG')} · {meeting.startTime}</p><p className="text-xs text-ink/40 mt-1">الحضور متاح من ساعة قبل الاجتماع حتى ساعة بعده.</p></div>}
    {isSecretary && <div className="grid grid-cols-2 gap-2"><button className={`mode-pill ${subject === 'SERVANT' ? 'mode-pill-active' : ''}`} onClick={() => setSubject('SERVANT')}>حضور خادم</button><button className={`mode-pill ${subject === 'BENEFICIARY' ? 'mode-pill-active' : ''}`} onClick={() => setSubject('BENEFICIARY')}>حضور مخدوم</button></div>}
    <div className="osrty-card text-center overflow-hidden"><div id={containerId} className="mx-auto min-h-[40px] rounded-2xl overflow-hidden" style={{ width: '100%', maxWidth: 360 }} />{!scanning ? <button className="osrty-btn-primary mt-4 w-full" onClick={startScan} disabled={!meeting}>تشغيل الكاميرا ومسح QR</button> : <button className="osrty-btn-outline mt-4 w-full" onClick={stopScanner}>إيقاف المسح</button>}<p className="text-xs text-ink/50 mt-3">على الموبايل: اسمح للمتصفح باستخدام الكاميرا عند ظهور رسالة الصلاحية.</p></div>
    <form onSubmit={handleManualSubmit} className="osrty-card space-y-2"><label className="osrty-label">بديل عند تعذر الكاميرا</label><div className="flex gap-2"><input className="osrty-input" value={manualToken} onChange={(e) => setManualToken(e.target.value)} placeholder="SRV_... أو BEN_..."/><button className="osrty-btn-outline" disabled={!meeting || !manualToken.trim()}>تسجيل</button></div></form>
    {result && <div className={`osrty-card ${result.ok ? 'border-gold' : 'border-burgundy'}`}>{result.ok ? <div><p className="text-lg">✅ تم تسجيل الحضور</p>{result.data.servant && <p className="font-semibold mt-1">{result.data.servant.fullName}</p>}{result.data.beneficiary && <p className="font-semibold mt-1">{result.data.beneficiary.fullName}</p>}{'prayerPresent' in result.data && <p className="text-sm text-ink/60 mt-1">{result.data.prayerPresent ? 'حاضر الصلاة والاجتماع' : 'حاضر الاجتماع فقط'}</p>}</div> : <p className="text-burgundy">{result.message}</p>}</div>}
  </div>;
}
