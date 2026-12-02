const Counter = require('../models/Counter');
const Setting = require('../models/Setting');
const AttendanceRecord = require('../models/AttendanceRecord');
const LeaveApplication = require('../models/LeaveApplication');
const Holiday = require('../models/Holiday');

function localToday() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function enumerateDates(startISO, endISO) {
  const dates = [];
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const cur = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  while (cur <= end) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

function daysBetweenISO(startISO, endISO) {
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  return Math.floor((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / (24 * 60 * 60 * 1000));
}

async function generateNextEmployeeId() {
  const counter = await Counter.findByIdAndUpdate(
    'employee_id',
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `SAPL-${String(counter.seq).padStart(3, '0')}`;
}

async function getWindowSettings() {
  const doc = await Setting.findOne({ key: 'attendance_window' }).lean();
  return doc ? doc.value : { enabled: false, startTime: '09:00', endTime: '18:00' };
}

async function getLeaveExpiryDays() {
  const doc = await Setting.findOne({ key: 'leave_expiry_days' }).lean();
  const days = doc && Number(doc.value);
  return days >= 1 ? days : 10;
}

async function getWeeklyOffDays() {
  const doc = await Setting.findOne({ key: 'weekly_off_days' }).lean();
  return doc && Array.isArray(doc.value) ? doc.value : [0];
}

function isWeeklyOff(dateISO, weeklyOffDays) {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  return weeklyOffDays.includes(dow);
}

async function finalizeExpiredLeaves() {
  const todayISO = localToday();
  const expiryDays = await getLeaveExpiryDays();

  const pendingLeaves = await LeaveApplication.find({ status: 'pending' });
  for (const leave of pendingLeaves) {
    if (daysBetweenISO(leave.createdDate, todayISO) >= expiryDays) {
      leave.status = 'expired';
      leave.reviewedDate = todayISO;
      await leave.save();
    }
  }

  const win = await getWindowSettings();
  const now = new Date();
  const hhmm =
    String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const todayClosed = Boolean(win.enabled && hhmm > win.endTime);

  const closedLeaves = await LeaveApplication.find({
    status: { $in: ['expired', 'rejected'] },
  }).lean();

  const [holidays, weeklyOffDays] = await Promise.all([
    Holiday.find({}).select('date').lean(),
    getWeeklyOffDays(),
  ]);
  const holidaySet = new Set(holidays.map((h) => h.date));

  for (const leave of closedLeaves) {
    const dates = enumerateDates(leave.startDate, leave.endDate);
    for (const d of dates) {
      if (holidaySet.has(d) || isWeeklyOff(d, weeklyOffDays)) continue;
      if (d < todayISO || (d === todayISO && todayClosed)) {
        await AttendanceRecord.updateOne(
          { userId: leave.userId, date: d },
          {
            $setOnInsert: {
              userId: leave.userId,
              date: d,
              status: 'absent',
              workMode: null,
              time: '23:59:59',
              location: { lat: null, lng: null, mapsUrl: null },
            },
          },
          { upsert: true }
        );
      }
    }
  }
}

function formatAttendanceRecord(doc, userDoc = null) {
  const loc =
    doc.location && doc.location.lat !== null && doc.location.lng !== null
      ? {
          lat: doc.location.lat,
          lng: doc.location.lng,
          mapsUrl: doc.location.mapsUrl,
        }
      : null;

  const base = {
    id: doc._id.toString(),
    userId: doc.userId._id ? doc.userId._id.toString() : doc.userId.toString(),
    date: doc.date,
    status: doc.status,
    workMode: doc.workMode || null,
    time: doc.time,
    location: loc,
  };

  if (userDoc) {
    base.employeeId = userDoc.employeeId;
    base.userName = userDoc.name;
    base.username = userDoc.username;
  } else if (doc.userId && doc.userId.name) {
    base.employeeId = doc.userId.employeeId;
    base.userName = doc.userId.name;
    base.username = doc.userId.username;
  }

  return base;
}

function formatLeaveRecord(doc) {
  const userObj = doc.userId && doc.userId.name ? doc.userId : null;
  return {
    id: doc._id.toString(),
    userId: userObj ? userObj._id.toString() : doc.userId.toString(),
    startDate: doc.startDate,
    endDate: doc.endDate,
    remarks: doc.remarks,
    status: doc.status,
    adminRemarks: doc.adminRemarks || null,
    createdAt: doc.createdDate,
    reviewedAt: doc.reviewedDate || null,
    ...(userObj
      ? {
          employeeId: userObj.employeeId,
          userName: userObj.name,
          username: userObj.username,
        }
      : {}),
  };
}

module.exports = {
  localToday,
  enumerateDates,
  generateNextEmployeeId,
  getWindowSettings,
  getLeaveExpiryDays,
  getWeeklyOffDays,
  finalizeExpiredLeaves,
  formatAttendanceRecord,
  formatLeaveRecord,
};
