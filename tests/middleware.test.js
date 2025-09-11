const request = require('supertest');
const express = require('express');
const mongoose = require('mongoose');
const { auth, requireAdmin } = require('../middleware/auth');
const { generateAccessToken } = require('../utils/jwt');
const User = require('../models/User');

// Create test app
const createTestApp = () => {
  const app = express();
  app.use(express.json());
  
  // Test route that requires auth
  app.get('/protected', auth, (req, res) => {
    res.json({ message: 'Protected route accessed', user: req.user.email });
  });
  
  // Test route that requires admin
  app.get('/admin', auth, requireAdmin, (req, res) => {
    res.json({ message: 'Admin route accessed' });
  });
  
  return app;
};

describe('Auth Middleware', () => {
  let app;
  let testUser;
  let adminUser;

  beforeAll(async () => {
    app = createTestApp();
  });

  beforeEach(async () => {
    await User.deleteMany({});
    
    // Create test users
    testUser = new User({
      name: 'Test User',
      email: 'test@example.com',
      password: 'password123',
      role: 'user'
    });
    await testUser.save();

    adminUser = new User({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'password123',
      role: 'admin'
    });
    await adminUser.save();
  });



  describe('auth middleware', () => {
    it('should allow access with valid token', async () => {
      const token = generateAccessToken(testUser._id);
      
      const response = await request(app)
        .get('/protected')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.message).toBe('Protected route accessed');
      expect(response.body.user).toBe(testUser.email);
    });

    it('should deny access without token', async () => {
      const response = await request(app)
        .get('/protected')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('No token provided');
    });

    it('should deny access with invalid token', async () => {
      const response = await request(app)
        .get('/protected')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid token');
    });

    it('should deny access with wrong token format', async () => {
      const token = generateAccessToken(testUser._id);
      
      const response = await request(app)
        .get('/protected')
        .set('Authorization', token) // Missing 'Bearer ' prefix
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('invalid format');
    });
  });

  describe('requireAdmin middleware', () => {
    it('should allow admin access', async () => {
      const token = generateAccessToken(adminUser._id);
      
      const response = await request(app)
        .get('/admin')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.message).toBe('Admin route accessed');
    });

    it('should deny regular user access to admin route', async () => {
      const token = generateAccessToken(testUser._id);
      
      const response = await request(app)
        .get('/admin')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Admin role required');
    });
  });
});
