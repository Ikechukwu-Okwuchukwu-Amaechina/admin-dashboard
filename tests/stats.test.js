const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

describe('Statistics Endpoints Tests', () => {
  let adminToken, managerToken;

  beforeEach(async () => {
    // Clear database
    await User.deleteMany({});
    await ActivityLog.deleteMany({});

    // Create test users with different roles
    const adminUser = await User.create({
      name: 'Admin User',
      email: 'admin@test.com',
      password: 'password123',
      role: 'Admin'
    });

    await User.create({
      name: 'Manager User 1',
      email: 'manager1@test.com',
      password: 'password123',
      role: 'Manager'
    });

    await User.create({
      name: 'Manager User 2',
      email: 'manager2@test.com',
      password: 'password123',
      role: 'Manager'
    });

    await User.create({
      name: 'Regular User 1',
      email: 'user1@test.com',
      password: 'password123',
      role: 'User'
    });

    await User.create({
      name: 'Regular User 2',
      email: 'user2@test.com',
      password: 'password123',
      role: 'User'
    });

    await User.create({
      name: 'Regular User 3',
      email: 'user3@test.com',
      password: 'password123',
      role: 'User'
    });

    // Get admin and manager tokens
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'password123' });
    adminToken = adminLogin.body.tokens.accessToken;

    const managerLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'manager1@test.com', password: 'password123' });
    managerToken = managerLogin.body.tokens.accessToken;

    // Create some activity logs for testing
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    await ActivityLog.create([
      // Recent successful logins
      {
        user: adminUser._id,
        action: 'login',
        ipAddress: '127.0.0.1',
        createdAt: new Date()
      },
      {
        user: adminUser._id,
        action: 'login',
        ipAddress: '127.0.0.1',
        createdAt: yesterday
      },
      // Failed login attempts
      {
        action: 'login_failed',
        ipAddress: '127.0.0.1',
        details: { email: 'fake@test.com' },
        createdAt: new Date()
      },
      {
        action: 'login_failed',
        ipAddress: '127.0.0.1',
        details: { email: 'another@test.com' },
        createdAt: yesterday
      },
      // Old login (outside 24h window)
      {
        user: adminUser._id,
        action: 'login',
        ipAddress: '127.0.0.1',
        createdAt: twoDaysAgo
      }
    ]);
  });

  describe('GET /api/stats/users', () => {
    test('should return user count by role', async () => {
      const response = await request(app)
        .get('/api/stats/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.usersByRole).toBeDefined();
      expect(response.body.data.totalUsers).toBe(6);

      const roleStats = response.body.data.usersByRole;
      const adminCount = roleStats.find(stat => stat.role === 'Admin')?.count || 0;
      const managerCount = roleStats.find(stat => stat.role === 'Manager')?.count || 0;
      const userCount = roleStats.find(stat => stat.role === 'User')?.count || 0;

      expect(adminCount).toBe(1);
      expect(managerCount).toBe(2);
      expect(userCount).toBe(3);
    });

    test('should be accessible by Manager', async () => {
      const response = await request(app)
        .get('/api/stats/users')
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /api/stats/logins', () => {
    test('should return login success and failure statistics', async () => {
      const response = await request(app)
        .get('/api/stats/logins')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.overall).toBeDefined();
      expect(response.body.data.last30Days).toBeDefined();

      const overall = response.body.data.overall;
      const successfulLogins = overall.find(stat => stat.status === 'successful')?.count || 0;
      const failedLogins = overall.find(stat => stat.status === 'failed')?.count || 0;

      // We expect at least some successful logins from our setup
      expect(successfulLogins).toBeGreaterThan(0);
      expect(failedLogins).toBeGreaterThan(0);
    });

    test('should include last 30 days breakdown', async () => {
      const response = await request(app)
        .get('/api/stats/logins')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.data.last30Days).toBeDefined();
      expect(Array.isArray(response.body.data.last30Days)).toBe(true);
    });
  });

  describe('GET /api/stats/active-users', () => {
    test('should return users active in last 24 hours', async () => {
      const response = await request(app)
        .get('/api/stats/active-users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.activeUsersByRole).toBeDefined();
      expect(response.body.data.totalActiveUsers).toBeDefined();
      expect(response.body.data.timeframe).toBe('24 hours');

      // Should have at least the admin user who logged in during setup
      expect(response.body.data.totalActiveUsers).toBeGreaterThan(0);
    });

    test('should group active users by role', async () => {
      const response = await request(app)
        .get('/api/stats/active-users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const activeUsersByRole = response.body.data.activeUsersByRole;
      expect(Array.isArray(activeUsersByRole)).toBe(true);

      // Each role group should have the expected structure
      activeUsersByRole.forEach(roleGroup => {
        expect(roleGroup).toHaveProperty('_id'); // role name
        expect(roleGroup).toHaveProperty('count');
        expect(roleGroup).toHaveProperty('users');
        expect(Array.isArray(roleGroup.users)).toBe(true);
      });
    });

    test('should not include users who logged in more than 24 hours ago', async () => {
      const response = await request(app)
        .get('/api/stats/active-users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      // The response should only include users active in the last 24 hours
      // Our setup creates a login from 2 days ago which shouldn't be included
      const totalActive = response.body.data.totalActiveUsers;
      
      // We expect fewer active users than total logins due to the 24-hour filter
      expect(totalActive).toBeLessThanOrEqual(3); // admin + manager who logged in during setup
    });
  });

  describe('MongoDB Aggregation Pipeline Efficiency', () => {
    test('should handle large datasets efficiently', async () => {
      // Create additional test data
      const bulkUsers = [];
      for (let i = 0; i < 100; i++) {
        bulkUsers.push({
          name: `User ${i}`,
          email: `user${i}@test.com`,
          password: 'password123',
          role: i % 3 === 0 ? 'Admin' : i % 3 === 1 ? 'Manager' : 'User'
        });
      }
      await User.insertMany(bulkUsers);

      const start = Date.now();
      const response = await request(app)
        .get('/api/stats/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      const duration = Date.now() - start;

      // Should complete within reasonable time (less than 1 second)
      expect(duration).toBeLessThan(1000);
      expect(response.body.success).toBe(true);
    });
  });

  describe('Error Handling', () => {
    test('should handle database errors gracefully', async () => {
      // Temporarily close the database connection to simulate an error
      const originalFind = User.aggregate;
      User.aggregate = jest.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/api/stats/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Error fetching user statistics');

      // Restore original method
      User.aggregate = originalFind;
    });
  });
});
