import React, { createContext, useContext, useEffect, useState } from 'react';

// A lightweight, honest i18n layer: it is NOT a full translation system for
// every string in the app (that would need a library like react-i18next and
// a translation file per page). What it DOES do for real: it drives RTL/LTR
// direction, and it provides a shared dictionary of the navigation, layout
// chrome, and common labels used across every page, which is where the
// language switch is most visible. Individual page bodies remain in the
// Mixed Arabic/English style described in the spec regardless of mode,
// except where a page explicitly reads from useLanguage().
const DICTIONARY = {
  MIXED: {
    dashboard: 'الرئيسية · Dashboard',
    familyProfile: 'ملف الأسرة · Family Profile',
    servants: 'الخدام · Servants',
    beneficiaries: 'المخدومين · Beneficiaries',
    plans: 'خطة الخدمة · Plans',
    viewPlans: 'عرض الخطط · View Plans',
    meetings: 'الاجتماعات · Meetings',
    servantReviews: 'تقييم الخدام · Servant Reviews',
    reports: 'التقارير · Reports',
    yearManagement: 'إدارة السنة · Year',
    notifications: 'الإشعارات · Notifications',
    profile: 'الملف الشخصي · Profile',
    scanner: 'ماسح QR · Scanner',
    myAttendance: 'حضوري · My Attendance',
    myEvaluations: 'تقييماتي · My Evaluations',
    evaluateSecretary: 'تقييم الأمين · Evaluate Secretary',
    families: 'الأسر · Families',
    requests: 'الطلبات · Requests',
    library: 'المكتبة · Library',
    auditLog: 'سجل النشاط · Audit Log',
    admins: 'الإدارة · Admins',
    recovery: 'الاسترجاع · Recovery',
    logout: 'تسجيل الخروج · Logout',
    planPreview: 'الخطة القادمة · Plan Preview',
  },
  AR: {
    dashboard: 'الرئيسية', familyProfile: 'ملف الأسرة', servants: 'الخدام', beneficiaries: 'المخدومين',
    plans: 'خطة الخدمة', meetings: 'الاجتماعات', servantReviews: 'تقييم الخدام', reports: 'التقارير',
    yearManagement: 'إدارة السنة', notifications: 'الإشعارات', profile: 'الملف الشخصي', scanner: 'ماسح الحضور', viewPlans: 'عرض الخطط',
    myAttendance: 'حضوري', myEvaluations: 'تقييماتي', evaluateSecretary: 'تقييم الأمين', families: 'الأسر',
    requests: 'الطلبات', library: 'المكتبة', auditLog: 'سجل النشاط', admins: 'الإدارة', recovery: 'الاسترجاع',
    logout: 'تسجيل الخروج', planPreview: 'الخطة القادمة',
  },
  EN: {
    dashboard: 'Dashboard', familyProfile: 'Family Profile', servants: 'Servants', beneficiaries: 'Beneficiaries',
    plans: 'Plans', meetings: 'Meetings', servantReviews: 'Servant Reviews', reports: 'Reports',
    yearManagement: 'Year', notifications: 'Notifications', profile: 'Profile', scanner: 'QR Scanner',
    myAttendance: 'My Attendance', myEvaluations: 'My Evaluations', evaluateSecretary: 'Evaluate Secretary',
    families: 'Families', requests: 'Requests', library: 'Library', auditLog: 'Audit Log', admins: 'Admins',
    recovery: 'Recovery', logout: 'Logout', planPreview: 'Plan Preview', viewPlans: 'View Plans',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem('osrty_lang') || 'MIXED');

  useEffect(() => {
    localStorage.setItem('osrty_lang', mode);
    const isPureEnglish = mode === 'EN';
    document.documentElement.dir = isPureEnglish ? 'ltr' : 'rtl';
    document.documentElement.lang = isPureEnglish ? 'en' : 'ar';
  }, [mode]);

  function t(key) {
    return DICTIONARY[mode]?.[key] || DICTIONARY.MIXED[key] || key;
  }

  return (
    <LanguageContext.Provider value={{ mode, setMode, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
