require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');

const User = require('../models/User');
const Family = require('../models/Family');
const FamilyYear = require('../models/FamilyYear');
const FamilyMembership = require('../models/FamilyMembership');
const Beneficiary = require('../models/Beneficiary');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');
const MeetingPlan = require('../models/MeetingPlan');
const Meeting = require('../models/Meeting');
const Attendance = require('../models/Attendance');
const ServantEvaluation = require('../models/ServantEvaluation');
const LibraryItem = require('../models/LibraryItem');
const Notification = require('../models/Notification');

const { newQrToken } = require('../utils/qr');
const { generateMeetingDates } = require('../routes/plans');

async function wipe() {
  const collections = await mongoose.connection.db.listCollections().toArray();
  await Promise.all(collections.map((c) => mongoose.connection.db.collection(c.name).deleteMany({})));
}

async function main() {
  await connectDB();
  console.log('[seed] clearing existing data...');
  await wipe();

  // ---------- SUPER ADMIN + ADMIN ----------
  const superAdmin = new User({
    fullName: 'Fr. Mikhail Boutros',
    nationalId: '29001010100011',
    phone: '01000000001',
    email: 'superadmin@osrty.app',
    role: 'SUPER_ADMIN',
    status: 'ACTIVE',
  });
  await superAdmin.setPassword('SuperAdmin@123');
  await superAdmin.save();

  const admin = new User({
    fullName: 'Mariam Adel',
    nationalId: '29202020200022',
    phone: '01000000002',
    email: 'admin@osrty.app',
    role: 'ADMIN',
    status: 'ACTIVE',
  });
  await admin.setPassword('Admin@123');
  await admin.save();

  // ---------- FAMILY + SECRETARY ----------
  const secretary = new User({
    fullName: 'Kirollos Samir',
    nationalId: '30003030300033',
    phone: '01000000003',
    email: 'secretary@osrty.app',
    role: 'FAMILY_SECRETARY',
    qrToken: newQrToken('SRV'),
    status: 'ACTIVE',
  });
  await secretary.setPassword('Secretary@123');

  const family = await Family.create({
    name: 'أسرة أبناء البستان',
    church: 'كنيسة السيدة العذراء - مدينة نصر',
    universities: ['جامعة عين شمس', 'الجامعة الأمريكية بالقاهرة'],
    faculties: ['هندسة', 'تجارة', 'طب'],
    targetYearsOrGroups: 'طلاب الجامعة (سنة أولى - رابعة)',
    regularMeetingDay: 'FRI',
    regularMeetingStartTime: '18:00',
    regularMeetingDurationMinutes: 120,
    usualLocation: 'قاعة مار مرقس - الكنيسة',
  });

  const now = new Date();
  const yearLabel = `${now.getFullYear()}/${now.getFullYear() + 1}`;

  const familyYear = await FamilyYear.create({
    family: family._id,
    label: yearLabel,
    startDate: now,
    secretary: secretary._id,
    status: 'ACTIVE',
  });

  family.currentFamilyYear = familyYear._id;
  await family.save();

  secretary.family = family._id;
  await secretary.save();

  await FamilyMembership.create({
    user: secretary._id,
    family: family._id,
    familyYear: familyYear._id,
    roleInFamily: 'SECRETARY',
    status: 'ACTIVE',
  });

  // ---------- SERVANTS ----------
  const servantSeed = [
    { fullName: 'Mina Ashraf', nationalId: '30104040400044', phone: '01000000004', email: 'mina.servant@osrty.app', roleInFamily: 'مسؤول الأنشطة' },
    { fullName: 'Marina Fady', nationalId: '30205050500055', phone: '01000000005', email: 'marina.servant@osrty.app', roleInFamily: 'مسؤولة الحضور' },
    { fullName: 'Youssef Nabil', nationalId: '30006060600066', phone: '01000000006', email: 'youssef.servant@osrty.app', roleInFamily: 'خادم' },
  ];

  const servants = [];
  for (const s of servantSeed) {
    const servant = new User({
      ...s,
      role: 'FAMILY_SERVANT',
      family: family._id,
      university: 'جامعة عين شمس',
      faculty: 'هندسة',
      yearOrGrade: 'سنة ثالثة',
      qrToken: newQrToken('SRV'),
      status: 'ACTIVE',
    });
    await servant.setPassword('Servant@123');
    await servant.save();
    await FamilyMembership.create({
      user: servant._id,
      family: family._id,
      familyYear: familyYear._id,
      roleInFamily: 'SERVANT',
      status: 'ACTIVE',
    });
    servants.push(servant);
  }

  // ---------- BENEFICIARIES ----------
  const beneficiarySeed = [
    { fullName: 'Mina Emad', nationalId: '30407070700077', phone: '01100000007', dateOfBirth: '2004-09-10', university: 'جامعة عين شمس', faculty: 'حقوق' },
    { fullName: 'Sara George', nationalId: '30308080800088', phone: '01100000008', dateOfBirth: '2003-06-05', university: 'جامعة عين شمس', faculty: 'طب' },
    { fullName: 'Peter Milad', nationalId: '30109090900099', phone: '01100000009', dateOfBirth: '2005-08-20', university: 'الجامعة الأمريكية بالقاهرة', faculty: 'هندسة' },
  ];

  const beneficiaries = [];
  for (const b of beneficiarySeed) {
    const beneficiary = await Beneficiary.create({
      ...b,
      qrToken: newQrToken('BEN'),
    });
    await BeneficiaryFamilyAssociation.create({
      beneficiary: beneficiary._id,
      family: family._id,
      familyYear: familyYear._id,
      addedBy: secretary._id,
    });
    beneficiaries.push(beneficiary);
  }

  // ---------- PLAN + MEETINGS ----------
  // Dates are relative to whenever this script actually runs, so there is
  // always at least one past meeting (for attendance/evaluation demo data)
  // and several upcoming meetings (so "next meeting" widgets have data),
  // regardless of what today's real date happens to be.
  const start = new Date(now.getTime() - 21 * 24 * 60 * 60000);
  const end = new Date(now.getTime() + 70 * 24 * 60 * 60000);
  const plan = await MeetingPlan.create({
    family: family._id,
    familyYear: familyYear._id,
    type: 'QUARTERLY',
    startDate: start,
    endDate: end,
    meetingDay: 'FRI',
    status: 'ACTIVE',
    createdBy: secretary._id,
  });

  const dates = generateMeetingDates(start, end, 'FRI');
  const meetings = await Meeting.insertMany(
    dates.map((date, i) => ({
      family: family._id,
      familyYear: familyYear._id,
      plan: plan._id,
      date,
      startTime: '18:00',
      durationMinutes: 120,
      location: family.usualLocation,
      title: `اجتماع الأسرة - الأسبوع ${i + 1}`,
      topic: i === 0 ? 'بداية سنة الخدمة' : 'النمو الروحي والخدمة',
      description: 'اجتماع أسبوعي يشمل صلاة، ترنيمة، عظة، ومناقشة جماعية.',
      plannedActivities: ['صلاة العشية', 'ترنيمة افتتاحية', 'كلمة روحية', 'مناقشة جماعية', 'إعلانات'],
      spiritualGoal: 'تعميق العلاقة الشخصية بالمسيح',
      serviceGoal: 'تنمية روح الخدمة والعطاء بين الأعضاء',
      mainObjective: 'بناء أسرة متماسكة روحيًا واجتماعيًا',
      expectedOutcome: 'مشاركة فعّالة من كل الحضور في أنشطة الأسرة القادمة',
      notes: 'يرجى الحضور قبل الموعد بـ 10 دقائق.',
      responsibleServant: servants[i % servants.length]._id,
      isManuallyAdded: false,
    }))
  );

  // ---------- PAST-MEETING ATTENDANCE + EVALUATIONS (for the first meeting only, so it reads as "already happened") ----------
  const pastMeeting = meetings[0];
  for (const servant of servants) {
    const scannedAt = new Date(pastMeeting.date);
    scannedAt.setHours(18, 10, 0, 0);
    await Attendance.create({
      meeting: pastMeeting._id,
      family: family._id,
      subjectType: 'SERVANT',
      servant: servant._id,
      scannedAt,
      method: 'QR',
      recordedBy: secretary._id,
      prayerPresent: true,
      meetingPresent: true,
      late: false,
    });
    await ServantEvaluation.create({
      servant: servant._id,
      meeting: pastMeeting._id,
      familyYear: familyYear._id,
      secretary: secretary._id,
      roleOnThatDay: 'إعداد الاجتماع',
      taskCompletion: 'COMPLETED',
      rating: 8,
      notes: 'أداء جيد جدًا',
    });
  }
  for (const beneficiary of beneficiaries) {
    const scannedAt = new Date(pastMeeting.date);
    scannedAt.setHours(18, 5, 0, 0);
    await Attendance.create({
      meeting: pastMeeting._id,
      family: family._id,
      subjectType: 'BENEFICIARY',
      beneficiary: beneficiary._id,
      scannedAt,
      method: 'QR',
      recordedBy: servants[0]._id,
    });
  }

  // ---------- LIBRARY ----------
  await LibraryItem.create([
    {
      title: 'كتاب: أسرار الحياة الروحية',
      description: 'كتاب تأملي عن الحياة الروحية للشباب الجامعي',
      category: 'BOOKS',
      author: 'الأنبا موسى',
      createdBy: admin._id,
    },
    {
      title: 'فكرة اجتماع: ليلة الشكر',
      description: 'خطة كاملة لاجتماع عن الشكر والعطاء',
      category: 'MEETING_IDEAS',
      createdBy: admin._id,
    },
  ]);

  // ---------- NOTIFICATION SAMPLE ----------
  await Notification.create({
    user: secretary._id,
    type: 'MEETING_REMINDER',
    title: 'اجتماع الأسبوع القادم',
    body: `اجتماع الأسرة القادم يوم ${meetings[1].date.toDateString()}`,
  });

  console.log('\n[seed] done. Test accounts (email / national ID -> password):');
  console.log('  SUPER_ADMIN       superadmin@osrty.app       SuperAdmin@123');
  console.log('  ADMIN             admin@osrty.app            Admin@123');
  console.log('  FAMILY_SECRETARY  secretary@osrty.app        Secretary@123');
  console.log('  FAMILY_SERVANT    mina.servant@osrty.app     Servant@123');
  console.log('  FAMILY_SERVANT    marina.servant@osrty.app   Servant@123');
  console.log('  FAMILY_SERVANT    youssef.servant@osrty.app  Servant@123');
  console.log(`\nFamily: ${family.name} (${familyYear.label}) - ${meetings.length} meetings generated.\n`);

  await mongoose.connection.close();
}

main().catch((err) => {
  console.error('[seed] failed', err);
  process.exit(1);
});
