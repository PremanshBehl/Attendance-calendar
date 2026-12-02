const AttendanceRecord = require('../models/AttendanceRecord');
const LeaveApplication = require('../models/LeaveApplication');
const User = require('../models/User');
const {
  localToday,
  getWindowSettings,
  finalizeExpiredLeaves,
  formatAttendanceRecord,
} = require('../services/attendance.service');

async function getMyAttendance(req, res, next) {
  try {
    await finalizeExpiredLeaves();
    const rows = await AttendanceRecord.find({ userId: req.user.id })
      .sort({ date: -1, time: -1 })
      .lean();
    res.json({ records: rows.map((r) => formatAttendanceRecord(r)) });
  } catch (err) {
    next(err);
  }
}

async function markAttendance(req, res, next) {
  try {
    await finalizeExpiredLeaves();
    const { status, workMode, location } = req.body || {};
    if (status !== 'present') {
      return res.status(400).json({ error: 'Only "present" can be marked manually.' });
    }

    let resolvedWorkMode = null;
    if (status === 'present') {
      resolvedWorkMode = workMode === 'onsite' ? 'onsite' : 'office';
    }

    const date = localToday();
    const existing = await AttendanceRecord.findOne({ userId: req.user.id, date }).lean();
    if (existing) {
      return res.json({ record: formatAttendanceRecord(existing), alreadyMarked: true });
    }

    const win = await getWindowSettings();
    const now = new Date();
    if (win.enabled) {
      const hhmm =
        String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      if (hhmm < win.startTime || hhmm > win.endTime) {
        return res.status(403).json({
          error: `Attendance window is closed (${win.startTime} – ${win.endTime}).`,
        });
      }
    }

    const timeStr = now.toTimeString().split(' ')[0];
    let lat = null;
    let lng = null;
    let mapsUrl = null;

    if (
      status === 'present' &&
      location &&
      typeof location.lat === 'number' &&
      typeof location.lng === 'number'
    ) {
      lat = location.lat;
      lng = location.lng;
      mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
    }

    const created = await AttendanceRecord.create({
      userId: req.user.id,
      date,
      status,
      workMode: resolvedWorkMode,
      time: timeStr,
      location: { lat, lng, mapsUrl },
    });

    res.status(201).json({ record: formatAttendanceRecord(created) });
  } catch (err) {
    next(err);
  }
}

async function getStats(req, res, next) {
  try {
    await finalizeExpiredLeaves();
    const todayISO = localToday();

    const employees = await User.find({ role: 'employee' }).select('_id').lean();
    const empIds = employees.map((e) => e._id);

    const [present, absent, pendingLeaves] = await Promise.all([
      AttendanceRecord.countDocuments({ userId: { $in: empIds }, date: todayISO, status: 'present' }),
      AttendanceRecord.countDocuments({ userId: { $in: empIds }, date: todayISO, status: 'absent' }),
      LeaveApplication.countDocuments({ userId: { $in: empIds }, status: 'pending' }),
    ]);

    const total = employees.length;
    res.json({
      total,
      present,
      absent,
      notMarked: Math.max(0, total - present - absent),
      pendingLeaves,
    });
  } catch (err) {
    next(err);
  }
}

async function listAllAttendance(req, res, next) {
  try {
    await finalizeExpiredLeaves();
    const { name, date, status, workMode, sort } = req.query;

    const query = {};
    if (date) query.date = String(date);
    if (status === 'present' || status === 'absent') query.status = status;
    if (workMode === 'office' || workMode === 'onsite') query.workMode = workMode;

    const rows = await AttendanceRecord.find(query)
      .populate('userId', 'employeeId name username role')
      .lean();

    let formatted = rows
      .filter((r) => r.userId && r.userId.role === 'employee')
      .map((r) => formatAttendanceRecord(r));

    if (name) {
      const q = String(name).trim().toLowerCase();
      formatted = formatted.filter(
        (r) =>
          (r.userName && r.userName.toLowerCase().includes(q)) ||
          (r.username && r.username.toLowerCase().includes(q)) ||
          (r.employeeId && r.employeeId.toLowerCase().includes(q))
      );
    }

    if (sort === 'oldest') {
      formatted.sort((a, b) => (a.date + a.time > b.date + b.time ? 1 : -1));
    } else if (sort === 'name_asc') {
      formatted.sort((a, b) => (a.userName || '').localeCompare(b.userName || ''));
    } else if (sort === 'name_desc') {
      formatted.sort((a, b) => (b.userName || '').localeCompare(a.userName || ''));
    } else {
      formatted.sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1));
    }

    res.json({ records: formatted });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getMyAttendance,
  markAttendance,
  getStats,
  listAllAttendance,
};
