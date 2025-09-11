const User = require('../models/User');

describe('User Model', () => {
  beforeEach(async () => {
    // Clean up before each test
    await User.deleteMany({});
  });

  it('should create a user with valid data', async () => {
    const userData = {
      name: 'Test User',
      email: 'test@example.com',
      password: 'password123'
    };

    const user = new User(userData);
    const savedUser = await user.save();

    expect(savedUser._id).toBeDefined();
    expect(savedUser.name).toBe(userData.name);
    expect(savedUser.email).toBe(userData.email);
    expect(savedUser.role).toBe('user'); // default role
    expect(savedUser.password).not.toBe(userData.password); // should be hashed
  });

  it('should hash password before saving', async () => {
    const password = 'plainpassword';
    const user = new User({
      name: 'Test User',
      email: 'test@example.com',
      password: password
    });

    await user.save();
    expect(user.password).not.toBe(password);
    expect(user.password.length).toBeGreaterThan(password.length);
  });

  it('should compare passwords correctly', async () => {
    const password = 'testpassword';
    const user = new User({
      name: 'Test User',
      email: 'test@example.com',
      password: password
    });

    await user.save();

    const isValid = await user.comparePassword(password);
    const isInvalid = await user.comparePassword('wrongpassword');

    expect(isValid).toBe(true);
    expect(isInvalid).toBe(false);
  });

  it('should not include password in JSON output', () => {
    const user = new User({
      name: 'Test User',
      email: 'test@example.com',
      password: 'password123'
    });

    const json = user.toJSON();
    expect(json.password).toBeUndefined();
    expect(json.name).toBe('Test User');
    expect(json.email).toBe('test@example.com');
  });

  it('should require name, email, and password', async () => {
    const user = new User({});

    let error;
    try {
      await user.save();
    } catch (err) {
      error = err;
    }

    expect(error).toBeDefined();
    expect(error.errors.name).toBeDefined();
    expect(error.errors.email).toBeDefined();
    expect(error.errors.password).toBeDefined();
  });

  it('should not allow duplicate emails', async () => {
    const userData = {
      name: 'Test User',
      email: 'test@example.com',
      password: 'password123'
    };

    // Create first user
    const user1 = new User(userData);
    await user1.save();

    // Try to create second user with same email
    const user2 = new User(userData);
    
    let error;
    try {
      await user2.save();
    } catch (err) {
      error = err;
    }

    expect(error).toBeDefined();
    expect(error.code).toBe(11000); // MongoDB duplicate key error
  });
});
