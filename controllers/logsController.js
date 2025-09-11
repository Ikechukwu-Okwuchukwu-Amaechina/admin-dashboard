const ActivityLog = require('../models/ActivityLog');

// GET /logs - View activity logs with filtering
const getActivityLogs = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 50, 
      action, 
      userId, 
      startDate, 
      endDate 
    } = req.query;

    const userRole = req.user.role;
    
    // Build filter query
    let filter = {};
    
    // Managers can only see their own logs and logs of users they manage
    // Admins can see all logs
    if (userRole === 'Manager') {
      // Managers can see all logs but with limited details
      // For simplicity, they can see all logs but not sensitive user data
    } else if (userRole === 'User') {
      // Users can only see their own logs
      filter.user = req.user.id;
    }
    
    // Apply additional filters
    if (action) {
      filter.action = action;
    }
    
    if (userId && ['Admin', 'Manager'].includes(userRole)) {
      filter.user = userId;
    }
    
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        filter.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        filter.createdAt.$lte = new Date(endDate);
      }
    }

    const skip = (page - 1) * limit;

    const logs = await ActivityLog.find(filter)
      .populate('user', 'name email role')
      .populate('targetUser', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await ActivityLog.countDocuments(filter);

    res.json({
      success: true,
      data: {
        logs,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching activity logs',
      error: error.message
    });
  }
};

// GET /logs/export - Export logs to CSV/JSON
const exportLogs = async (req, res) => {
  try {
    const { format = 'json', ...filterParams } = req.query;
    
    // Build filter (similar to getActivityLogs)
    let filter = {};
    const userRole = req.user.role;
    
    if (userRole === 'User') {
      filter.user = req.user.id;
    }
    
    if (filterParams.action) {
      filter.action = filterParams.action;
    }
    
    if (filterParams.userId && ['Admin', 'Manager'].includes(userRole)) {
      filter.user = filterParams.userId;
    }
    
    if (filterParams.startDate || filterParams.endDate) {
      filter.createdAt = {};
      if (filterParams.startDate) {
        filter.createdAt.$gte = new Date(filterParams.startDate);
      }
      if (filterParams.endDate) {
        filter.createdAt.$lte = new Date(filterParams.endDate);
      }
    }

    const logs = await ActivityLog.find(filter)
      .populate('user', 'name email role')
      .populate('targetUser', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    if (format === 'csv') {
      // Simple CSV generation
      const csvHeader = 'Date,User,Role,Action,Target User,IP Address\n';
      const csvData = logs.map(log => {
        return [
          log.createdAt.toISOString(),
          log.user.name,
          log.user.role,
          log.action,
          log.targetUser ? log.targetUser.name : '',
          log.ipAddress
        ].join(',');
      }).join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=activity-logs.csv');
      res.send(csvHeader + csvData);
    } else {
      // JSON format
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename=activity-logs.json');
      res.json({
        exportDate: new Date().toISOString(),
        totalRecords: logs.length,
        data: logs
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error exporting logs',
      error: error.message
    });
  }
};

// GET /logs/summary - Get log summary statistics
const getLogSummary = async (req, res) => {
  try {
    const userRole = req.user.role;
    let matchFilter = {};
    
    // Apply role-based filtering
    if (userRole === 'User') {
      matchFilter.user = req.user.id;
    }

    const summary = await ActivityLog.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: '$action',
          count: { $sum: 1 },
          lastOccurrence: { $max: '$createdAt' }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching log summary',
      error: error.message
    });
  }
};

module.exports = {
  getActivityLogs,
  exportLogs,
  getLogSummary
};
