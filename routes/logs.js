const express = require('express');
const router = express.Router();
const { getActivityLogs, exportLogs, getLogSummary } = require('../controllers/logsController');
const { logActivity, getClientIP } = require('../utils/activityLogger');

// GET /logs - View activity logs (role-based filtering handled in controller)
router.get('/', async (req, res, next) => {
  // Log the logs viewing activity
  await logActivity(
    req.user.id, 
    'logs_viewed', 
    getClientIP(req),
    { filters: req.query },
    null,
    req.get('User-Agent')
  );
  next();
}, getActivityLogs);

// GET /logs/export - Export logs
router.get('/export', async (req, res, next) => {
  // Log the export activity
  await logActivity(
    req.user.id, 
    'data_exported', 
    getClientIP(req),
    { exportType: 'activity_logs', format: req.query.format || 'json' },
    null,
    req.get('User-Agent')
  );
  next();
}, exportLogs);

// GET /logs/summary - Get log summary
router.get('/summary', getLogSummary);

module.exports = router;
