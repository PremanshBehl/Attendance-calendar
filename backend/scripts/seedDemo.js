require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const { MONGODB_URI } = require('../config/env');
const User = require('../models/User');
const Counter = require('../models/Counter');
const AttendanceRecord = require('../models/AttendanceRecord');
const LeaveApplication = require('../models/LeaveApplication');
const Holiday = require('../models/Holiday');
const { hashPassword } = require('../services/auth.service');
const { localToday } = require('../services/attendance.service');

function addDays(baseISO, offset) {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d + offset);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function isSunday(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() === 0;
}

async function seedDemo() {
  await mongoose.connect(MONGODB_URI);
  const todayISO = localToday();

  const demoEmployees = [
    { name: 'Riya Sharma', username: 'riya', password: 'riya1234', employeeId: 'SAPL-001' },
    { name: 'Vishal Verma', username: 'vishal', password: 'vishal1234', employeeId: 'SAPL-002' },
    { name: 'Naman Gupta', username: 'naman', password: 'naman1234', employeeId: 'SAPL-003' },
  ];

  const usersByUsername = {};
  for (const emp of demoEmployees) {
    let doc = await User.findOne({ username: emp.username });
    if (!doc) {
      doc = await User.create({
        employeeId: emp.employeeId,
        name: emp.name,
        username: emp.username,
        passwordHash: hashPassword(emp.password),
        role: 'employee',
        createdDate: addDays(todayISO, -15),
      });
    }
    usersByUsername[emp.username] = doc;
  }

  // Ensure counter is at least 3 so next created employee gets SAPL-004+
  await Counter.findByIdAndUpdate(
    'employee_id',
    { $max: { seq: 3 } },
    { upsert: true }
  );

  // Sample past attendance records (last 6 days, skipping Sundays)
  const locations = [
    { lat: 28.6139, lng: 77.2090 }, // New Delhi
    { lat: 28.5355, lng: 77.3910 }, // Noida
    { lat: 28.4595, lng: 77.0266 }, // Gurugram
  ];

  for (let offset = -6; offset <= -1; offset++) {
    const d = addDays(todayISO, offset);
    if (isSunday(d)) continue;

    // Riya: present most days, absent 1 day
    await AttendanceRecord.updateOne(
      { userId: usersByUsername.riya._id, date: d },
      {
        $setOnInsert: {
          userId: usersByUsername.riya._id,
          date: d,
          status: offset === -3 ? 'absent' : 'present',
          workMode: offset === -3 ? null : offset % 2 === 0 ? 'office' : 'onsite',
          time: offset === -3 ? '23:59:59' : '09:34:12',
          location:
            offset === -3
              ? { lat: null, lng: null, mapsUrl: null }
              : {
                  lat: locations[0].lat,
                  lng: locations[0].lng,
                  mapsUrl: `https://www.google.com/maps?q=${locations[0].lat},${locations[0].lng}`,
                },
        },
      },
      { upsert: true }
    );

    // Vishal: present office
    await AttendanceRecord.updateOne(
      { userId: usersByUsername.vishal._id, date: d },
      {
        $setOnInsert: {
          userId: usersByUsername.vishal._id,
          date: d,
          status: 'present',
          workMode: 'office',
          time: '09:18:45',
          location: {
            lat: locations[1].lat,
            lng: locations[1].lng,
            mapsUrl: `https://www.google.com/maps?q=${locations[1].lat},${locations[1].lng}`,
          },
        },
      },
      { upsert: true }
    );

    // Naman: present onsite
    await AttendanceRecord.updateOne(
      { userId: usersByUsername.naman._id, date: d },
      {
        $setOnInsert: {
          userId: usersByUsername.naman._id,
          date: d,
          status: offset === -5 ? 'absent' : 'present',
          workMode: offset === -5 ? null : 'onsite',
          time: offset === -5 ? '23:59:59' : '10:05:20',
          location:
            offset === -5
              ? { lat: null, lng: null, mapsUrl: null }
              : {
                  lat: locations[2].lat,
                  lng: locations[2].lng,
                  mapsUrl: `https://www.google.com/maps?q=${locations[2].lat},${locations[2].lng}`,
                },
        },
      },
      { upsert: true }
    );
  }

  // Mark Vishal & Naman present today (leave Riya unmarked so user can test Mark Present!)
  await AttendanceRecord.updateOne(
    { userId: usersByUsername.vishal._id, date: todayISO },
    {
      $setOnInsert: {
        userId: usersByUsername.vishal._id,
        date: todayISO,
        status: 'present',
        workMode: 'office',
        time: '09:22:10',
        location: {
          lat: locations[1].lat,
          lng: locations[1].lng,
          mapsUrl: `https://www.google.com/maps?q=${locations[1].lat},${locations[1].lng}`,
        },
      },
    },
    { upsert: true }
  );

  await AttendanceRecord.updateOne(
    { userId: usersByUsername.naman._id, date: todayISO },
    {
      $setOnInsert: {
        userId: usersByUsername.naman._id,
        date: todayISO,
        status: 'present',
        workMode: 'onsite',
        time: '09:47:33',
        location: {
          lat: locations[2].lat,
          lng: locations[2].lng,
          mapsUrl: `https://www.google.com/maps?q=${locations[2].lat},${locations[2].lng}`,
        },
      },
    },
    { upsert: true }
  );

  // Sample Leave Applications
  const existingLeaves = await LeaveApplication.countDocuments({});
  if (existingLeaves === 0) {
    await LeaveApplication.insertMany([
      {
        userId: usersByUsername.riya._id,
        startDate: addDays(todayISO, 2),
        endDate: addDays(todayISO, 3),
        remarks: 'Approved family travel',
        status: 'approved',
        adminRemarks: 'Approved — enjoy your trip',
        createdDate: addDays(todayISO, -2),
        reviewedDate: addDays(todayISO, -1),
      },
      {
        userId: usersByUsername.riya._id,
        startDate: addDays(todayISO, 8),
        endDate: addDays(todayISO, 9),
        remarks: 'Attending sister wedding',
        status: 'pending',
        createdDate: todayISO,
      },
      {
        userId: usersByUsername.vishal._id,
        startDate: addDays(todayISO, 5),
        endDate: addDays(todayISO, 5),
        remarks: 'Dental appointment',
        status: 'pending',
        createdDate: todayISO,
      },
    ]);
  }

  // Sample Holiday
  await Holiday.updateOne(
    { date: '2026-12-25' },
    { $setOnInsert: { date: '2026-12-25', name: 'Christmas Day' } },
    { upsert: true }
  );

  console.log('DEMO_DATA_SEEDED');
  await mongoose.disconnect();
}

seedDemo().catch((err) => {
  console.error(err);
  process.exit(1);
});
