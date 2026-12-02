const User = require('../models/User');
const AttendanceRecord = require('../models/AttendanceRecord');
const LeaveApplication = require('../models/LeaveApplication');
const {
  hashPassword,
  generateTempPassword,
  generateUniqueUsername,
  sanitizeUser,
} = require('../services/auth.service');
const {
  localToday,
  generateNextEmployeeId,
  finalizeExpiredLeaves,
  enumerateDates,
} = require('../services/attendance.service');

async function listEmployees(req, res, next) {
  try {
    await finalizeExpiredLeaves();
    const todayISO = localToday();

    const users = await User.find({}).sort({ role: 1, createdAt: -1, name: 1 }).lean();
    const allRecords = await AttendanceRecord.find({}).lean();
    const approvedLeaves = await LeaveApplication.find({ status: 'approved' }).lean();

    const result = users.map((u) => {
      const uidStr = u._id.toString();
      const recs = allRecords.filter((r) => r.userId.toString() === uidStr);
      const todayRec = recs.find((r) => r.date === todayISO);

      const presentCount = recs.filter((r) => r.status === 'present').length;
      const absentCount = recs.filter((r) => r.status === 'absent').length;
      const totalMarked = presentCount + absentCount;
      const attendanceRate = totalMarked > 0 ? Math.round((presentCount / totalMarked) * 100) : 0;

      const userApprovedLeaves = approvedLeaves.filter((l) => l.userId.toString() === uidStr);
      const approvedLeaveDays = userApprovedLeaves.reduce(
        (sum, l) => sum + enumerateDates(l.startDate, l.endDate).length,
        0
      );

      return {
        ...sanitizeUser(u),
        todayStatus: todayRec ? todayRec.status : null,
        todayWorkMode: todayRec ? todayRec.workMode : null,
        stats: {
          presentCount,
          absentCount,
          approvedLeaveDays,
          totalMarked,
          attendanceRate,
        },
      };
    });

    res.json({ employees: result });
  } catch (err) {
    next(err);
  }
}

async function createEmployee(req, res, next) {
  try {
    const { name, username, password, role } = req.body || {};
    const cleanName = String(name || '').trim();
    const rawUser = String(username || '').trim().toLowerCase();
    const rawPassword = String(password || '').trim();
    const cleanRole = role === 'admin' ? 'admin' : 'employee';

    if (!cleanName) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (rawPassword && rawPassword.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters.' });
    }

    let cleanUser = rawUser;
    if (cleanUser) {
      const existing = await User.findOne({ username: cleanUser }).lean();
      if (existing) {
        return res.status(409).json({ error: 'Username already exists.' });
      }
    } else {
      cleanUser = await generateUniqueUsername(cleanName, User);
    }

    const plainPassword = rawPassword || generateTempPassword(8);
    const employeeId = await generateNextEmployeeId();

    const created = await User.create({
      employeeId,
      name: cleanName,
      username: cleanUser,
      passwordHash: hashPassword(plainPassword),
      role: cleanRole,
      createdDate: localToday(),
    });

    res.status(201).json({
      employee: sanitizeUser(created),
      generatedPassword: plainPassword,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteEmployee(req, res, next) {
  try {
    const { id } = req.params;
    if (id === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own account.' });
    }

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (target.role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Cannot delete the last remaining admin.' });
      }
    }

    await AttendanceRecord.deleteMany({ userId: target._id });
    await LeaveApplication.deleteMany({ userId: target._id });
    await target.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

async function resetEmployeePassword(req, res, next) {
  try {
    const { id } = req.params;
    const rawPassword = String((req.body && req.body.newPassword) || '').trim();
    if (rawPassword && rawPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters.' });
    }

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const plainPassword = rawPassword || generateTempPassword(8);
    target.passwordHash = hashPassword(plainPassword);
    await target.save();

    res.json({ ok: true, generatedPassword: plainPassword });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listEmployees,
  createEmployee,
  deleteEmployee,
  resetEmployeePassword,
};
