require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const protectedRoutes = require('./routes/protected');
const statsRoutes = require('./routes/stats');
const logsRoutes = require('./routes/logs');
const usersRoutes = require('./routes/users');
// Import only the auth middleware function (previously imported entire module object causing TypeError in app.use)
const { auth: authMiddleware } = require('./middleware/auth');
const { securityHeaders, apiLimiter, errorHandler, notFoundHandler } = require('./middleware/security');

const app = express();

// Trust proxy for accurate IP addresses
app.set('trust proxy', 1);

// Security middleware
app.use(securityHeaders);
app.use(apiLimiter);

// Basic middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api', protectedRoutes);
app.use('/api/stats', authMiddleware, statsRoutes);
app.use('/api/logs', authMiddleware, logsRoutes);
app.use('/api/users', authMiddleware, usersRoutes);

// Test route
app.get('/', (req, res) => {
  res.json({ message: 'Admin Dashboard API is running!' });
});

// Error handling middleware
app.use(notFoundHandler);
app.use(errorHandler);

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/admin-dashboard')
  .then(() => {
    console.log('Connected to MongoDB');
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
  });

module.exports = app;
