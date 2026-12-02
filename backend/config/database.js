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

  // Drop legacy email_1 index if an older project shared the same MongoDB database
  try {
    const indexes = await User.collection.indexes();
    if (indexes.some((idx) => idx.name === 'email_1')) {
      await User.collection.dropIndex('email_1');
      console.log('Dropped legacy email_1 index on users collection');
    }
  } catch {
    // Collection may not exist yet on a fresh database
  }

  await seedDatabase();
  console.log('MongoDB connected & seeded');
}

module.exports = { connectDatabase };
