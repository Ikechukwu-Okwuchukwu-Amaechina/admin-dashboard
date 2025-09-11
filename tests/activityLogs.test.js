const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const { logActivity, getClientIP } = require('../utils/activityLogger');

describe('Activity Logging Tests', () => {
  let adminUser, regularUser;
  let adminToken, userToken;

  beforeEach(async () => {
    // Clear database
    await User.deleteMany({});
    await ActivityLog.deleteMany({});

    // Create test users
    adminUser = await User.create({
      name: 'Admin User',
      email: 'admin@test.com',
      password: 'password123',
      role: 'Admin'
    });

    regularUser = await User.create({
      name: 'Regular User',
      email: 'user@test.com',
      password: 'password123',
      role: 'User'
    });

    // Get tokens
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'password123' });
    adminToken = adminLogin.body.tokens.accessToken;

    const userLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@test.com', password: 'password123' });
    userToken = userLogin.body.tokens.accessToken;
  });

  describe('Activity Logger Utility', () => {
    test('should log activity with all parameters', async () => {
      await logActivity(
        adminUser._id,
        'user_created',
        '127.0.0.1',
        { createdUser: 'test@example.com' },
        regularUser._id,
        'Mozilla/5.0'
      );

      const log = await ActivityLog.findOne({
        user: adminUser._id,
        action: 'user_created'
      });

      expect(log).toBeTruthy();
      expect(log.action).toBe('user_created');
      expect(log.ipAddress).toBe('127.0.0.1');
      expect(log.userAgent).toBe('Mozilla/5.0');
      expect(log.targetUser.toString()).toBe(regularUser._id.toString());
      expect(log.details.createdUser).toBe('test@example.com');
    });

    test('should handle null user ID for failed login attempts', async () => {
      await logActivity(
        null,
        'login_failed',
        '127.0.0.1',
        { email: 'nonexistent@test.com' }
      );

      const log = await ActivityLog.findOne({
        action: 'login_failed'
      });

      expect(log).toBeTruthy();
      expect(log.user).toBeNull();
      expect(log.details.email).toBe('nonexistent@test.com');
    });

    test('should not throw error if logging fails', async () => {
      // Mock ActivityLog.save to throw an error
      const originalSave = ActivityLog.prototype.save;
      ActivityLog.prototype.save = jest.fn().mockRejectedValue(new Error('DB Error'));

      // This should not throw an error
      await expect(logActivity(adminUser._id, 'test_action', '127.0.0.1')).resolves.toBeUndefined();

      // Restore original method
      ActivityLog.prototype.save = originalSave;
    });
  });

  describe('Authentication Activity Logging', () => {
    test('should log successful login', async () => {
      await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@test.com',
          password: 'password123'
        })
        .expect(200);

      const loginLog = await ActivityLog.findOne({
        user: adminUser._id,
        action: 'login'
      }).sort({ createdAt: -1 });

      expect(loginLog).toBeTruthy();
      expect(loginLog.ipAddress).toBeDefined();
      expect(loginLog.details.email).toBe('admin@test.com');
    });

    test('should log failed login with user ID when user exists', async () => {
      await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@test.com',
          password: 'wrongpassword'
        })
        .expect(401);

      const failedLog = await ActivityLog.findOne({
        user: adminUser._id,
        action: 'login_failed'
      });

      expect(failedLog).toBeTruthy();
      expect(failedLog.details.reason).toBe('invalid_password');
    });

    test('should log failed login without user ID when user does not exist', async () => {
      await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@test.com',
          password: 'password123'
        })
        .expect(401);

      const failedLog = await ActivityLog.findOne({
        action: 'login_failed',
        user: null
      });

      expect(failedLog).toBeTruthy();
      expect(failedLog.details.reason).toBe('user_not_found');
    });

    test('should log user registration', async () => {
      await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'New User',
          email: 'newuser@test.com',
          password: 'password123'
        })
        .expect(201);

      const newUser = await User.findOne({ email: 'newuser@test.com' });
      const creationLog = await ActivityLog.findOne({
        user: newUser._id,
        action: 'user_created'
      });

      expect(creationLog).toBeTruthy();
      expect(creationLog.details.registeredRole).toBe('User');
    });

    test('should log logout activity', async () => {
      // First login to get refresh token
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@test.com',
          password: 'password123'
        });

      const refreshToken = loginResponse.body.tokens.refreshToken;

      // Then logout
      await request(app)
        .post('/api/auth/logout')
        .send({ refreshToken })
        .expect(200);

      const logoutLog = await ActivityLog.findOne({
        user: adminUser._id,
        action: 'logout'
      });

      expect(logoutLog).toBeTruthy();
    });
  });

  describe('User Management Activity Logging', () => {
    test('should log role changes', async () => {
      await request(app)
        .put(`/api/users/${regularUser._id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'Manager' })
        .expect(200);

      const roleChangeLog = await ActivityLog.findOne({
        user: adminUser._id,
        action: 'role_changed',
        targetUser: regularUser._id
      });

      expect(roleChangeLog).toBeTruthy();
      expect(roleChangeLog.details.oldRole).toBe('User');
      expect(roleChangeLog.details.newRole).toBe('Manager');
    });

    test('should log user deletion', async () => {
      await request(app)
        .delete(`/api/users/${regularUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const deletionLog = await ActivityLog.findOne({
        user: adminUser._id,
        action: 'user_deleted',
        targetUser: regularUser._id
      });

      expect(deletionLog).toBeTruthy();
      expect(deletionLog.details.deletedUser.email).toBe('user@test.com');
    });

    test('should log profile updates', async () => {
      await request(app)
        .put(`/api/users/${regularUser._id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Updated Name' })
        .expect(200);

      const updateLog = await ActivityLog.findOne({
        user: regularUser._id,
        action: 'profile_updated',
        targetUser: regularUser._id
      });

      expect(updateLog).toBeTruthy();
      expect(updateLog.details.oldData.name).toBe('Regular User');
      expect(updateLog.details.newData.name).toBe('Updated Name');
    });
  });

  describe('Data Access Activity Logging', () => {
    beforeEach(async () => {
      // Create some test logs
      await ActivityLog.create([
        {
          user: adminUser._id,
          action: 'login',
          ipAddress: '127.0.0.1'
        },
        {
          user: regularUser._id,
          action: 'profile_updated',
          ipAddress: '127.0.0.1'
        }
      ]);
    });

    test('should log viewing activity logs', async () => {
      await request(app)
        .get('/api/logs')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const viewLog = await ActivityLog.findOne({
        user: adminUser._id,
        action: 'logs_viewed'
      }).sort({ createdAt: -1 });

      expect(viewLog).toBeTruthy();
      expect(viewLog.details.filters).toBeDefined();
    });

    test('should log data export', async () => {
      await request(app)
        .get('/api/logs/export?format=json')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const exportLog = await ActivityLog.findOne({
        user: adminUser._id,
        action: 'data_exported'
      }).sort({ createdAt: -1 });

      expect(exportLog).toBeTruthy();
      expect(exportLog.details.exportType).toBe('activity_logs');
      expect(exportLog.details.format).toBe('json');
    });
  });

  describe('Activity Log Retrieval and Filtering', () => {
    beforeEach(async () => {
      // Create test logs with different actions and dates
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      await ActivityLog.create([
        {
          user: adminUser._id,
          action: 'login',
          ipAddress: '127.0.0.1',
          createdAt: new Date()
        },
        {
          user: adminUser._id,
          action: 'user_created',
          ipAddress: '127.0.0.1',
          createdAt: yesterday
        },
        {
          user: regularUser._id,
          action: 'profile_updated',
          ipAddress: '127.0.0.1',
          createdAt: new Date()
        }
      ]);
    });

    test('should filter logs by action', async () => {
      const response = await request(app)
        .get('/api/logs?action=login')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      const logs = response.body.data.logs;
      expect(logs.every(log => log.action === 'login')).toBe(true);
    });

    test('should filter logs by user ID', async () => {
      const response = await request(app)
        .get(`/api/logs?userId=${adminUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const logs = response.body.data.logs;
      expect(logs.every(log => log.user && log.user._id === adminUser._id.toString())).toBe(true);
    });

    test('should filter logs by date range', async () => {
      const today = new Date().toISOString().split('T')[0];
      
      const response = await request(app)
        .get(`/api/logs?startDate=${today}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const logs = response.body.data.logs;
      expect(logs.length).toBeGreaterThan(0);
      logs.forEach(log => {
        expect(new Date(log.createdAt).toDateString()).toBe(new Date().toDateString());
      });
    });

    test('should paginate results', async () => {
      const response = await request(app)
        .get('/api/logs?page=1&limit=2')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.limit).toBe(2);
      expect(response.body.data.logs.length).toBeLessThanOrEqual(2);
    });

    test('regular users should only see their own logs', async () => {
      const response = await request(app)
        .get('/api/logs')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      const logs = response.body.data.logs;
      expect(logs.every(log => 
        !log.user || log.user._id === regularUser._id.toString()
      )).toBe(true);
    });
  });

  describe('Log Summary Statistics', () => {
    beforeEach(async () => {
      await ActivityLog.create([
        {
          user: adminUser._id,
          action: 'login',
          ipAddress: '127.0.0.1'
        },
        {
          user: adminUser._id,
          action: 'login',
          ipAddress: '127.0.0.1'
        },
        {
          user: regularUser._id,
          action: 'profile_updated',
          ipAddress: '127.0.0.1'
        }
      ]);
    });

    test('should return activity summary', async () => {
      const response = await request(app)
        .get('/api/logs/summary')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      const summary = response.body.data;
      
      expect(Array.isArray(summary)).toBe(true);
      const loginStat = summary.find(stat => stat._id === 'login');
      expect(loginStat).toBeTruthy();
      expect(loginStat.count).toBeGreaterThan(0);
    });
  });
});
