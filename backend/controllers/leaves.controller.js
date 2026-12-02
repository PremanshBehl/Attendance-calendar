const LeaveApplication = require('../models/LeaveApplication');
const {
  localToday,
  enumerateDates,
  finalizeExpiredLeaves,
  formatLeaveRecord,
} = require('../services/attendance.service');

async function listMyLeaves(req, res, next) {
  try {
    await finalizeExpiredLeaves();
    const rows = await LeaveApplication.find({ userId: req.user.id })
      .sort({ createdDate: -1, startDate: -1 })
      .lean();
    res.json({ leaves: rows.map(formatLeaveRecord) });
  } catch (err) {
    next(err);
  }
}

async function createLeave(req, res, next) {
  try {
    await finalizeExpiredLeaves();
    const { startDate, endDate, remarks } = req.body || {};
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    const cleanRemarks = String(remarks || '').trim();

    if (!dateRe.test(startDate || '') || !dateRe.test(endDate || '')) {
      return res.status(400).json({ error: 'Please select valid From and To dates.' });
    }
    const todayISO = localToday();
    if (startDate < todayISO) {
      return res.status(400).json({ error: 'Leave start date cannot be in the past.' });
    }
    if (endDate < startDate) {
      return res.status(400).json({ error: 'To date must be on or after From date.' });
    }
    if (!cleanRemarks || cleanRemarks.length < 3) {
      return res.status(400).json({ error: 'Please enter remarks explaining the reason for leave.' });
    }

    const dates = enumerateDates(startDate, endDate);
    if (dates.length > 30) {
      return res.status(400).json({ error: 'Leave application cannot exceed 30 days at once.' });
    }

    const overlap = await LeaveApplication.findOne({
      userId: req.user.id,
      status: { $in: ['pending', 'approved'] },
      startDate: { $lte: endDate },
      endDate: { $gte: startDate },
    }).lean();

    if (overlap) {
      return res.status(409).json({
        error: 'You already have a pending or approved leave overlapping these dates.',
      });
    }

    const created = await LeaveApplication.create({
      userId: req.user.id,
      startDate,
      endDate,
      remarks: cleanRemarks,
      status: 'pending',
      createdDate: todayISO,
    });

    res.status(201).json({ leave: formatLeaveRecord(created) });
  } catch (err) {
    next(err);
  }
}

async function listAllLeaves(req, res, next) {
  try {
    await finalizeExpiredLeaves();
    const { status } = req.query;
    const query = {};
    if (status && ['pending', 'approved', 'rejected', 'expired'].includes(status)) {
      query.status = status;
    }

    const rows = await LeaveApplication.find(query)
      .populate('userId', 'employeeId name username role')
      .sort({ createdDate: -1, startDate: -1 })
      .lean();

    const formatted = rows
      .filter((r) => r.userId)
      .map(formatLeaveRecord);

    res.json({ leaves: formatted });
  } catch (err) {
    next(err);
  }
}

async function reviewLeave(req, res, next) {
  try {
    await finalizeExpiredLeaves();
    const { id } = req.params;
    const { decision, adminRemarks } = req.body || {};
    if (decision !== 'approved' && decision !== 'rejected') {
      return res.status(400).json({ error: 'Decision must be "approved" or "rejected".' });
    }

    const leave = await LeaveApplication.findById(id);
    if (!leave) {
      return res.status(404).json({ error: 'Leave application not found.' });
    }
    if (leave.userId.toString() === req.user.id) {
      return res.status(403).json({ error: 'Another admin must review your own leave application.' });
    }
    if (leave.status !== 'pending') {
      return res.status(400).json({ error: `Leave application is already ${leave.status}.` });
    }

    leave.status = decision;
    leave.adminRemarks = adminRemarks ? String(adminRemarks).trim() : null;
    leave.reviewedDate = localToday();
    await leave.save();

    await finalizeExpiredLeaves();
    const populated = await LeaveApplication.findById(id)
      .populate('userId', 'employeeId name username role')
      .lean();

    res.json({ leave: formatLeaveRecord(populated) });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listMyLeaves,
  createLeave,
  listAllLeaves,
  reviewLeave,
};
