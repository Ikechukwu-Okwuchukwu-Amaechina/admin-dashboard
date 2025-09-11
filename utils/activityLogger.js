const ActivityLog = require('../models/ActivityLog');

const logActivity = async (userId, action, ipAddress, details = {}, targetUserId = null, userAgent = null) => {
  try {
    const logEntry = new ActivityLog({
      user: userId, // Can be null for failed login attempts where user doesn't exist
      action,
      targetUser: targetUserId,
      ipAddress,
      userAgent,
      details
    });
    
    await logEntry.save();
  } catch (error) {
    console.error('Error logging activity:', error);
    // Don't throw error to prevent breaking main functionality
  }
};

// Middleware to extract IP address
const getClientIP = (req) => {
  return req.ip || 
         req.connection.remoteAddress || 
         req.socket.remoteAddress ||
         (req.connection.socket ? req.connection.socket.remoteAddress : '0.0.0.0');
};

module.exports = {
  logActivity,
  getClientIP
};
