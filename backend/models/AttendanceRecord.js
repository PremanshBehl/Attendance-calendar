const mongoose = require('mongoose');

const attendanceRecordSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    status: { type: String, enum: ['present', 'absent'], required: true },
    workMode: { type: String, enum: ['office', 'onsite', null], default: null },
    time: { type: String, required: true }, // HH:MM:SS
    location: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      mapsUrl: { type: String, default: null },
    },
  },
  { timestamps: true }
);

attendanceRecordSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('AttendanceRecord', attendanceRecordSchema);
