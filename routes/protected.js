const express = require('express');
const { auth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Protected route - requires authentication
router.get('/dashboard', auth, (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to your dashboard!',
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role
    }
  });
});

// Admin only route
router.get('/admin', auth, requireAdmin, (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to admin panel!',
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role
    }
  });
});

module.exports = router;
