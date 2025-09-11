const express = require('express');
const router = express.Router();
const { requireManagerOrAdmin } = require('../middleware/rbac');
const { getUserStats, getLoginStats, getActiveUserStats } = require('../controllers/statsController');

// All stats routes require Manager or Admin role
router.use(requireManagerOrAdmin);

// Stats routes
router.get('/users', getUserStats);
router.get('/logins', getLoginStats);
router.get('/active-users', getActiveUserStats);

module.exports = router;
