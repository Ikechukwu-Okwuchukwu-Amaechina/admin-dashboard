// Role-Based Access Control Middleware

const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    const userRole = req.user.role;
    
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Insufficient permissions.'
      });
    }
    
    next();
  };
};

// Admin only access
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'Admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin role required.'
    });
  }
  next();
};

// Manager or Admin access
const requireManagerOrAdmin = (req, res, next) => {
  if (!['Manager', 'Admin'].includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Manager or Admin role required.'
    });
  }
  next();
};

// Check if user can access resource (own data or has admin/manager privileges)
const requireOwnershipOrElevated = (req, res, next) => {
  const userId = req.params.userId || req.params.id;
  const userRole = req.user.role;
  const currentUserId = req.user.id;
  
  // Admin and Manager can access any user data
  if (['Admin', 'Manager'].includes(userRole)) {
    return next();
  }
  
  // Regular users can only access their own data
  if (userId === currentUserId) {
    return next();
  }
  
  return res.status(403).json({
    success: false,
    message: 'Access denied. You can only access your own data.'
  });
};

module.exports = {
  requireRole,
  requireAdmin,
  requireManagerOrAdmin,
  requireOwnershipOrElevated
};
