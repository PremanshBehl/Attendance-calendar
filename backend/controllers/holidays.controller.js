const Holiday = require('../models/Holiday');

async function listHolidays(req, res, next) {
  try {
    const holidays = await Holiday.find({}).sort({ date: 1 }).lean();
    res.json({
      holidays: holidays.map((h) => ({
        id: h._id.toString(),
        date: h.date,
        name: h.name,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function createHoliday(req, res, next) {
  try {
    const { date, name } = req.body || {};
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    const cleanName = String(name || '').trim();

    if (!dateRe.test(date || '') || !cleanName) {
      return res.status(400).json({ error: 'Valid date and holiday name are required.' });
    }

    const exists = await Holiday.findOne({ date }).lean();
    if (exists) {
      return res.status(409).json({ error: `A holiday is already set for ${date}.` });
    }

    const created = await Holiday.create({ date, name: cleanName });
    res.status(201).json({
      holiday: { id: created._id.toString(), date: created.date, name: created.name },
    });
  } catch (err) {
    next(err);
  }
}

async function deleteHoliday(req, res, next) {
  try {
    const { id } = req.params;
    const deleted = await Holiday.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Holiday not found.' });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { listHolidays, createHoliday, deleteHoliday };
