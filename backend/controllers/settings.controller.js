const Setting = require('../models/Setting');
const { getWindowSettings, getLeaveExpiryDays, getWeeklyOffDays } = require('../services/attendance.service');

async function getSettings(req, res, next) {
  try {
    const [window, leaveExpiryDays, weeklyOffDays] = await Promise.all([
      getWindowSettings(),
      getLeaveExpiryDays(),
      getWeeklyOffDays(),
    ]);
    res.json({ window, leaveExpiryDays, weeklyOffDays });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const { window: winBody, leaveExpiryDays, weeklyOffDays } = req.body || {};

    if (winBody !== undefined) {
      const isEnabled = Boolean(winBody.enabled);
      const timeRegex = /^\d{2}:\d{2}$/;
      if (isEnabled) {
        if (!timeRegex.test(winBody.startTime || '') || !timeRegex.test(winBody.endTime || '')) {
          return res.status(400).json({ error: 'Please set valid start and end times (HH:MM).' });
        }
        if (winBody.startTime >= winBody.endTime) {
          return res.status(400).json({ error: 'Start time must be before end time.' });
        }
      }
      const nextWin = {
        enabled: isEnabled,
        startTime: winBody.startTime || '09:00',
        endTime: winBody.endTime || '18:00',
      };
      await Setting.updateOne(
        { key: 'attendance_window' },
        { $set: { key: 'attendance_window', value: nextWin } },
        { upsert: true }
      );
    }

    if (leaveExpiryDays !== undefined) {
      const days = Number(leaveExpiryDays);
      if (!Number.isInteger(days) || days < 1 || days > 60) {
        return res.status(400).json({ error: 'Leave expiry days must be between 1 and 60.' });
      }
      await Setting.updateOne(
        { key: 'leave_expiry_days' },
        { $set: { key: 'leave_expiry_days', value: days } },
        { upsert: true }
      );
    }

    if (weeklyOffDays !== undefined) {
      if (!Array.isArray(weeklyOffDays) || weeklyOffDays.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
        return res.status(400).json({ error: 'Invalid weekly off days.' });
      }
      await Setting.updateOne(
        { key: 'weekly_off_days' },
        { $set: { key: 'weekly_off_days', value: [...new Set(weeklyOffDays)] } },
        { upsert: true }
      );
    }

    const [window, updatedDays, updatedOffDays] = await Promise.all([
      getWindowSettings(),
      getLeaveExpiryDays(),
      getWeeklyOffDays(),
    ]);
    res.json({ window, leaveExpiryDays: updatedDays, weeklyOffDays: updatedOffDays });
  } catch (err) {
    next(err);
  }
}

module.exports = { getSettings, updateSettings };
