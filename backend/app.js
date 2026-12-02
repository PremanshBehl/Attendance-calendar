const express = require('express');
const cors = require('cors');
const { FRONTEND_URL } = require('./config/env');
const authRoutes = require('./routes/auth.routes');
const employeesRoutes = require('./routes/employees.routes');
const attendanceRoutes = require('./routes/attendance.routes');
const leavesRoutes = require('./routes/leaves.routes');
const settingsRoutes = require('./routes/settings.routes');
const holidaysRoutes = require('./routes/holidays.routes');
const { notFoundHandler, errorHandler } = require('./middleware/error.middleware');

const app = express();

const allowedOrigins = FRONTEND_URL.split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.use(
  cors({
    origin(origin, cb) {
      if (
        !origin ||
        allowedOrigins.includes('*') ||
        allowedOrigins.includes(origin) ||
        /^http:\/\/localhost:\d+$/.test(origin)
      ) {
        return cb(null, true);
      }
      return cb(new Error('CORS origin not allowed'));
    },
  })
);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'sapl-vision-backend' });
});

app.use('/api/auth', authRoutes);
app.use('/api/employees', employeesRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leaves', leavesRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/holidays', holidaysRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
