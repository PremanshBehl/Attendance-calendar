const mongoose = require('mongoose');
const { MONGODB_URI } = require('./env');
const User = require('../models/User');
const Setting = require('../models/Setting');
const { hashPassword } = require('../services/auth.service');
const { localToday } = require('../services/attendance.service');

async function seedDatabase() {
  const adminExists = await User.findOne({ username: 'admin' }).lean();
  if (!adminExists) {
    await User.create({
      employeeId: 'SAPL-ADMIN',
      name: 'Administrator',
      username: 'admin',
      passwordHash: hashPassword('admin123'),
      role: 'admin',
      createdDate: localToday(),
    });
  }

  await Setting.updateOne(
    { key: 'attendance_window' },
    { $setOnInsert: { key: 'attendance_window', value: { enabled: false, startTime: '09:00', endTime: '18:00' } } },
    { upsert: true }
  );

  await Setting.updateOne(
    { key: 'leave_expiry_days' },
    { $setOnInsert: { key: 'leave_expiry_days', value: 10 } },
    { upsert: true }
  );

  await Setting.updateOne(
    { key: 'weekly_off_days' },
    { $setOnInsert: { key: 'weekly_off_days', value: [0] } },
    { upsert: true }
  );
}

async function connectDatabase() {
  await mongoose.connect(MONGODB_URI);
  await seedDatabase();
  console.log('MongoDB connected & seeded');
}

module.exports = { connectDatabase };
