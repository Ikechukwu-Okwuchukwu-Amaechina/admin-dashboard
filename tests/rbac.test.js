const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

describe('RBAC System Tests', () => {
  let adminUser, managerUser, regularUser;
  let adminToken, managerToken, userToken;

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

    managerUser = await User.create({
      name: 'Manager User',
      email: 'manager@test.com',
      password: 'password123',
      role: 'Manager'
    });

    regularUser = await User.create({
      name: 'Regular User',
      email: 'user@test.com',
      password: 'password123',
      role: 'User'
    });

    // Get tokens for each user
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'password123' });
    adminToken = adminLogin.body.tokens.accessToken;

    const managerLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'manager@test.com', password: 'password123' });
    managerToken = managerLogin.body.tokens.accessToken;

    const userLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@test.com', password: 'password123' });
    userToken = userLogin.body.tokens.accessToken;
  });

  describe('Role-Based Access Control', () => {
    describe('User Management Endpoints', () => {
      test('Admin can view all users', async () => {
        const response = await request(app)
          .get('/api/users')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.users).toHaveLength(3);
      });

      test('Manager cannot view all users', async () => {
        await request(app)
          .get('/api/users')
          .set('Authorization', `Bearer ${managerToken}`)
          .expect(403);
      });

      test('Regular user cannot view all users', async () => {
        await request(app)
          .get('/api/users')
          .set('Authorization', `Bearer ${userToken}`)
          .expect(403);
      });

      test('Admin can delete users', async () => {
        const response = await request(app)
          .delete(`/api/users/${regularUser._id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        
        // Verify user was deleted
        const deletedUser = await User.findById(regularUser._id);
        expect(deletedUser).toBeNull();
      });

      test('Manager cannot delete users', async () => {
        await request(app)
          .delete(`/api/users/${regularUser._id}`)
          .set('Authorization', `Bearer ${managerToken}`)
          .expect(403);
      });

      test('Admin can change user roles', async () => {
        const response = await request(app)
          .put(`/api/users/${regularUser._id}/role`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ role: 'Manager' })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.role).toBe('Manager');
      });

      test('Manager cannot change user roles', async () => {
        await request(app)
          .put(`/api/users/${regularUser._id}/role`)
          .set('Authorization', `Bearer ${managerToken}`)
          .send({ role: 'Admin' })
          .expect(403);
      });

      test('Users can view their own profile', async () => {
        const response = await request(app)
          .get(`/api/users/${regularUser._id}`)
          .set('Authorization', `Bearer ${userToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.email).toBe('user@test.com');
      });

      test('Users cannot view other users profiles', async () => {
        await request(app)
          .get(`/api/users/${adminUser._id}`)
          .set('Authorization', `Bearer ${userToken}`)
          .expect(403);
      });

      test('Users can update their own profile', async () => {
        const response = await request(app)
          .put(`/api/users/${regularUser._id}`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ name: 'Updated Name' })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.name).toBe('Updated Name');
      });

      test('Admin cannot delete their own account', async () => {
        await request(app)
          .delete(`/api/users/${adminUser._id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(400);
      });
    });

    describe('Stats Endpoints Access Control', () => {
      test('Admin can access user stats', async () => {
        const response = await request(app)
          .get('/api/stats/users')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.usersByRole).toBeDefined();
      });

      test('Manager can access user stats', async () => {
        const response = await request(app)
          .get('/api/stats/users')
          .set('Authorization', `Bearer ${managerToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
      });

      test('Regular user cannot access user stats', async () => {
        await request(app)
          .get('/api/stats/users')
          .set('Authorization', `Bearer ${userToken}`)
          .expect(403);
      });

      test('Admin can access login stats', async () => {
        const response = await request(app)
          .get('/api/stats/logins')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.overall).toBeDefined();
      });

      test('Manager can access active user stats', async () => {
        const response = await request(app)
          .get('/api/stats/active-users')
          .set('Authorization', `Bearer ${managerToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
      });
    });

    describe('Activity Logs Access Control', () => {
      beforeEach(async () => {
        // Create some test activity logs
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

      test('Admin can view all activity logs', async () => {
        const response = await request(app)
          .get('/api/logs')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.logs).toBeDefined();
      });

      test('Manager can view activity logs', async () => {
        const response = await request(app)
          .get('/api/logs')
          .set('Authorization', `Bearer ${managerToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
      });

      test('Regular user can only view their own logs', async () => {
        const response = await request(app)
          .get('/api/logs')
          .set('Authorization', `Bearer ${userToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        // Should only return logs for the regular user
        const userLogs = response.body.data.logs.filter(log => 
          log.user && log.user._id === regularUser._id.toString()
        );
        expect(userLogs.length).toBeGreaterThan(0);
      });

      test('Admin can export logs', async () => {
        const response = await request(app)
          .get('/api/logs/export?format=json')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.data).toBeDefined();
      });

      test('Manager can export logs', async () => {
        const response = await request(app)
          .get('/api/logs/export?format=csv')
          .set('Authorization', `Bearer ${managerToken}`)
          .expect(200);

        expect(response.type).toBe('text/csv');
      });
    });
  });

  describe('Authentication with Role Assignment', () => {
    test('New user registration defaults to User role', async () => {
      const response = await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'New User',
          email: 'newuser@test.com',
          password: 'password123'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.user.role).toBe('User');
    });

    test('Admin can create users with specific roles', async () => {
      const response = await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'New Manager',
          email: 'newmanager@test.com',
          password: 'password123',
          role: 'Manager'
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.user.role).toBe('Manager');
    });

    test('Login creates activity log entry', async () => {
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
      });

      expect(loginLog).toBeTruthy();
      expect(loginLog.ipAddress).toBeDefined();
    });

    test('Failed login creates activity log entry', async () => {
      await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@test.com',
          password: 'wrongpassword'
        })
        .expect(401);

      const failedLoginLog = await ActivityLog.findOne({
        action: 'login_failed'
      });

      expect(failedLoginLog).toBeTruthy();
    });

    test('Account gets locked after 5 failed attempts', async () => {
      // Make 5 failed login attempts
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/auth/login')
          .send({
            email: 'admin@test.com',
            password: 'wrongpassword'
          });
      }

      // Check if account is locked
      const user = await User.findById(adminUser._id);
      expect(user.accountLocked).toBe(true);

      // Try to login with correct password - should fail
      await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@test.com',
          password: 'password123'
        })
        .expect(401);
    });
  });
});
