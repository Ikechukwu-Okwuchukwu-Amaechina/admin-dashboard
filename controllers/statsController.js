const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

// GET /stats/users - Number of users by role
const getUserStats = async (req, res) => {
  try {
    const userStats = await User.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 }
        }
      },
      {
        $project: {
          role: '$_id',
          count: 1,
          _id: 0
        }
      }
    ]);

    const totalUsers = await User.countDocuments();

    res.json({
      success: true,
      data: {
        usersByRole: userStats,
        totalUsers
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching user statistics',
      error: error.message
    });
  }
};

// GET /stats/logins - Count of successful vs failed login attempts
const getLoginStats = async (req, res) => {
  try {
    const loginStats = await ActivityLog.aggregate([
      {
        $match: {
          action: { $in: ['login', 'login_failed'] }
        }
      },
      {
        $group: {
          _id: '$action',
          count: { $sum: 1 }
        }
      },
      {
        $project: {
          status: {
            $cond: {
              if: { $eq: ['$_id', 'login'] },
              then: 'successful',
              else: 'failed'
            }
          },
          count: 1,
          _id: 0
        }
      }
    ]);

    // Get login stats for last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentLoginStats = await ActivityLog.aggregate([
      {
        $match: {
          action: { $in: ['login', 'login_failed'] },
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            action: '$action'
          },
          count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: '$_id.date',
          successful: {
            $sum: {
              $cond: [{ $eq: ['$_id.action', 'login'] }, '$count', 0]
            }
          },
          failed: {
            $sum: {
              $cond: [{ $eq: ['$_id.action', 'login_failed'] }, '$count', 0]
            }
          }
        }
      },
      {
        $sort: { _id: 1 }
      }
    ]);

    res.json({
      success: true,
      data: {
        overall: loginStats,
        last30Days: recentLoginStats
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching login statistics',
      error: error.message
    });
  }
};

// GET /stats/active-users - Users logged in within the last 24 hours
const getActiveUserStats = async (req, res) => {
  try {
    const twentyFourHoursAgo = new Date();
    twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24);

    // Find users who logged in within last 24 hours
    const activeUsers = await ActivityLog.aggregate([
      {
        $match: {
          action: 'login',
          createdAt: { $gte: twentyFourHoursAgo }
        }
      },
      {
        $group: {
          _id: '$user'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'userInfo'
        }
      },
      {
        $unwind: '$userInfo'
      },
      {
        $group: {
          _id: '$userInfo.role',
          count: { $sum: 1 },
          users: {
            $push: {
              id: '$userInfo._id',
              name: '$userInfo.name',
              email: '$userInfo.email'
            }
          }
        }
      }
    ]);

    const totalActiveUsers = activeUsers.reduce((sum, role) => sum + role.count, 0);

    res.json({
      success: true,
      data: {
        activeUsersByRole: activeUsers,
        totalActiveUsers,
        timeframe: '24 hours'
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching active user statistics',
      error: error.message
    });
  }
};

module.exports = {
  getUserStats,
  getLoginStats,
  getActiveUserStats
};
