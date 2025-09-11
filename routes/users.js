const express = require('express');
const router = express.Router();
const { requireAdmin, requireOwnershipOrElevated } = require('../middleware/rbac');
const { 
  getAllUsers, 
  getUserById, 
  updateUserRole, 
  deleteUser, 
  updateUserProfile 
} = require('../controllers/userController');

// GET /users - List all users (Admin only)
router.get('/', requireAdmin, getAllUsers);

// GET /users/:id - Get single user (ownership or elevated privileges required)
router.get('/:id', requireOwnershipOrElevated, getUserById);

// PUT /users/:id - Update user profile (ownership or elevated privileges required)
router.put('/:id', requireOwnershipOrElevated, updateUserProfile);

// PUT /users/:id/role - Update user role (Admin only)
router.put('/:id/role', requireAdmin, updateUserRole);

// DELETE /users/:id - Delete user (Admin only)
router.delete('/:id', requireAdmin, deleteUser);

module.exports = router;
