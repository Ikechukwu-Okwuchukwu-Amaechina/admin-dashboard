const express = require('express');
const { signup, login, refreshToken, logout, getProfile } = require('../controllers/authController');
const { auth } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/security');

const router = express.Router();

// Public routes
router.post('/signup', signup);
router.post('/login', loginLimiter, login);
router.post('/refresh', refreshToken);
router.post('/logout', logout);

// Protected routes
router.get('/profile', auth, getProfile);

module.exports = router;
