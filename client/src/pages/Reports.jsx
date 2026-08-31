import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';

function Stat({ label, value }) {
  return (
    <div className="osrty-card text-center">
      <div className="text-xl font-display font-extrabold text-deepblue">{value}</div>
      <div className="text-xs text-ink/60 mt-1">{label}</div>
    </div>
  );
}

function pct(x) {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  return `${Math.round(x * 100)}%`;
}

export default function Reports() {
  const { user } = useAuth();
  const isSecretary = user.role === 'FAMILY_SECRETARY';
  const [tab, setTab] = useState('family');
  const [family, setFamily] = useState(null);
  const [secretary, setSecretary] = useState(null);
  const [servant, setServant] = useState(null);
  const [beneficiary, setBeneficiary] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [meetings, setMeetings] = useState(null);
  const [error, setError] = useState('');

  const tabs = isSecretary
    ? [['family', 'الأسرة'], ['secretary', 'أمين الأسرة'], ['servant', 'الخدام'], ['beneficiary', 'المخدومين'], ['attendance', 'الحضور'], ['meetings', 'الاجتماعات']]
    : [['servant', 'حضوري وتقييماتي']];

  useEffect(() => {
    setError('');
    const loaders = {
      family: () => api.get('/reports/family').then((r) => setFamily(r.data)),
      secretary: () => (isSecretary
        ? api.get('/reports/secretary').then((r) => setSecretary(r.data))
        : api.get('/evaluations/secretary/mine/summary').then((r) => setSecretary(r.data))),
      servant: () => api.get(`/reports/servant/${user._id}`).then((r) => setServant(r.data)),
      beneficiary: () => api.get('/reports/beneficiary').then((r) => setBeneficiary(r.data)),
      attendance: () => api.get('/reports/attendance').then((r) => setAttendance(r.data)),
      meetings: () => api.get('/reports/meetings').then((r) => setMeetings(r.data)),
    };
    const effectiveTab = isSecretary ? tab : 'servant';
    loaders[effectiveTab]?.().catch((err) => setError(err.message));
  }, [tab]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-deepblue">التقارير</h1>

      {isSecretary && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {tabs.map(([v, l]) => (
            <button
              key={v}
              onClick={() => setTab(v)}
              className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-sm ${tab === v ? 'bg-deepblue text-white' : 'border border-black/10'}`}
            >
              {l}
            </button>
          ))}
        </div>
      )}

      {error && <p className="text-burgundy">{error}</p>}

      {(!isSecretary || tab === 'family') && family && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Stat label="عدد الاجتماعات" value={family.numberOfMeetings} />
          <Stat label="خدام نشطون" value={family.activeServants} />
          <Stat label="خدام غير نشطين" value={family.inactiveServants} />
          <Stat label="إجمالي المخدومين" value={family.totalBeneficiaries} />
          <Stat label="متوسط حضور الخدام" value={pct(family.averageServantAttendanceRate)} />
          <Stat label="نسبة حضور الصلاة" value={pct(family.prayerAttendanceRate)} />
        </div>
      )}

      {isSecretary && tab === 'secretary' && secretary && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Stat label="اجتماعات تمت إدارتها" value={secretary.meetingsRun ?? '—'} />
            <Stat label="متوسط تقييم الخدام له" value={secretary.averageScore ? `${secretary.averageScore.toFixed(1)}/10` : '—'} />
            <Stat label="عدد الردود" value={secretary.responseCount} />
          </div>
          {secretary.feedback?.length > 0 && (
            <div className="osrty-card">
              <h2 className="font-display font-semibold mb-2">ملاحظات مجهولة من الخدام</h2>
              <ul className="space-y-2 text-sm text-ink/70">
                {secretary.feedback.map((f, i) => <li key={i} className="border-b border-black/5 pb-2 last:border-0">"{f}"</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      {tab === 'servant' && servant && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Stat label="الاجتماعات المتوقعة" value={servant.meetingsExpected} />
          <Stat label="الحضور" value={servant.meetingsAttended} />
          <Stat label="حضور الصلاة" value={servant.prayerAttendance} />
          <Stat label="الغياب" value={servant.absenceCount} />
          <Stat label="مرات التأخير" value={servant.latenessCount} />
          <Stat label="متوسط التقييم" value={servant.averageEvaluation ? `${servant.averageEvaluation.toFixed(1)}/10` : '—'} />
          <Stat label="مهام مكتملة" value={servant.completedTasks} />
          <Stat label="مهام جزئية" value={servant.partialTasks} />
          <Stat label="مهام غير مكتملة" value={servant.incompleteTasks} />
        </div>
      )}

      {isSecretary && tab === 'beneficiary' && beneficiary && (
        <div className="osrty-card overflow-x-auto">
          <p className="text-sm text-ink/60 mb-3">{beneficiary.totalBeneficiaries} مخدوم · {beneficiary.totalMeetings} اجتماع</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-right text-ink/50 border-b"><th className="py-2">الاسم</th><th>الحضور</th><th>النسبة</th></tr>
            </thead>
            <tbody>
              {beneficiary.rows.map((r) => (
                <tr key={r.beneficiaryId} className="border-b border-black/5">
                  <td className="py-2">{r.fullName}</td>
                  <td>{r.meetingsAttended}/{r.meetingsExpected}</td>
                  <td>{pct(r.attendanceRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {beneficiary.rows.length === 0 && <p className="text-ink/50 py-4">لا توجد بيانات بعد.</p>}
        </div>
      )}

      {isSecretary && tab === 'attendance' && attendance && (
        <div className="osrty-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-right text-ink/50 border-b"><th className="py-2">التاريخ</th><th>حضور الخدام</th><th>حضور الصلاة</th><th>حضور المخدومين</th></tr>
            </thead>
            <tbody>
              {attendance.rows.map((r) => (
                <tr key={r.meetingId} className="border-b border-black/5">
                  <td className="py-2">{new Date(r.date).toLocaleDateString('ar-EG')}</td>
                  <td>{r.servantsPresent}</td>
                  <td>{r.prayerPresent}</td>
                  <td>{r.beneficiariesPresent}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {attendance.rows.length === 0 && <p className="text-ink/50 py-4">لا توجد بيانات بعد.</p>}
        </div>
      )}

      {isSecretary && tab === 'meetings' && meetings && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat label="إجمالي الاجتماعات" value={meetings.totalMeetings} />
          <Stat label="اجتماعات مكتملة" value={meetings.completedMeetings} />
          <Stat label="اجتماعات ملغاة" value={meetings.cancelledMeetings} />
          <Stat label="نسبة إنجاز الخطة" value={pct(meetings.planCompletionRate)} />
        </div>
      )}
    </div>
  );
}
