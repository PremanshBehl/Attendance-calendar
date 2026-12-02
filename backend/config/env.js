require('dotenv').config();

module.exports = {
  PORT: Number(process.env.PORT) || 5001,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sapl_attendance',
  JWT_SECRET: process.env.JWT_SECRET || 'sapl-vision-dev-secret-change-in-prod',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
};
