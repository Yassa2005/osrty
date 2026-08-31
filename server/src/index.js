require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const { connectDB } = require('./config/db');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const servantsRoutes = require('./routes/servants');
const beneficiariesRoutes = require('./routes/beneficiaries');
const plansRoutes = require('./routes/plans');
const meetingsRoutes = require('./routes/meetings');
const attendanceRoutes = require('./routes/attendance');
const evaluationsRoutes = require('./routes/evaluations');
const libraryRoutes = require('./routes/library');
const speakersRoutes = require('./routes/speakers');
const notificationsRoutes = require('./routes/notifications');
const reportsRoutes = require('./routes/reports');
const dashboardRoutes = require('./routes/dashboard');
const familyYearsRoutes = require('./routes/familyYears');
const familyRoutes = require('./routes/family');
const profileRoutes = require('./routes/profile');

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(express.json({ limit: '5mb' })); // generous-ish limit for base64 image uploads
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

const limiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MIN || 15) * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX || 300),
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'osrty-api' }));

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/servants', servantsRoutes);
app.use('/api/beneficiaries', beneficiariesRoutes);
app.use('/api/plans', plansRoutes);
app.use('/api/meetings', meetingsRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/evaluations', evaluationsRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/speakers', speakersRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/family-years', familyYearsRoutes);
app.use('/api/family', familyRoutes);
app.use('/api/profile', profileRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`[osrty-api] listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('[osrty-api] failed to start', err);
  process.exit(1);
});

module.exports = app;
