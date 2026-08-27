require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const mealRoutes = require('./routes/meals');
const leaveRoutes = require('./routes/leave');
const parentRoutes = require('./routes/parent');
const wardenRoutes = require('./routes/warden');
const noticeRoutes = require('./routes/notices');
const complaintRoutes = require('./routes/complaints');
const notificationRoutes = require('./routes/notifications');
const paymentRoutes = require('./routes/payments');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/meals', mealRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/parent', parentRoutes);
app.use('/api/warden', wardenRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/payments', paymentRoutes);

// Serve the frontend
app.use(express.static(path.join(__dirname, '..', 'frontend')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`HostelMate running at http://localhost:${PORT}`);
});
