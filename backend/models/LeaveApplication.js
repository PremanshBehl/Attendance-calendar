const mongoose = require('mongoose');

const leaveApplicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    startDate: { type: String, required: true }, // YYYY-MM-DD
    endDate: { type: String, required: true },   // YYYY-MM-DD
    remarks: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'expired'],
      default: 'pending',
    },
    adminRemarks: { type: String, default: null },
    createdDate: { type: String, required: true }, // YYYY-MM-DD
    reviewedDate: { type: String, default: null },
  },
  { timestamps: true }
);

leaveApplicationSchema.index({ userId: 1, startDate: 1, endDate: 1 });

module.exports = mongoose.model('LeaveApplication', leaveApplicationSchema);
