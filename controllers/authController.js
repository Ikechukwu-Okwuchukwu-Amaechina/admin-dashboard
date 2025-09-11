const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const { generateAccessToken, generateRefreshToken, createTokenResponse } = require('../utils/jwt');
const { logActivity, getClientIP } = require('../utils/activityLogger');

// Register a new user
const signup = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    // Create new user (password will be hashed automatically)
    const user = new User({
      name,
      email,
      password,
      role: role || 'User' // Default role is 'User'
    });

    await user.save();

    // Log user creation activity
    await logActivity(
      user._id,
      'user_created',
      getClientIP(req),
      { registeredRole: user.role },
      null,
      req.get('User-Agent')
    );

    // Generate tokens
    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken();

    // Save refresh token to database
    const refreshTokenDoc = new RefreshToken({
      token: refreshToken,
      user: user._id
    });
    await refreshTokenDoc.save();

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      tokens: createTokenResponse(accessToken, refreshToken)
    });

  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Login user
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      // Log failed login attempt
      await logActivity(
        null,
        'login_failed',
        getClientIP(req),
        { email, reason: 'user_not_found' },
        null,
        req.get('User-Agent')
      );
      
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check if account is locked
    if (user.accountLocked) {
      await logActivity(
        user._id,
        'login_failed',
        getClientIP(req),
        { email, reason: 'account_locked' },
        null,
        req.get('User-Agent')
      );
      
      return res.status(401).json({
        success: false,
        message: 'Account is locked. Please contact administrator.'
      });
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      // Increment login attempts
      user.loginAttempts += 1;
      if (user.loginAttempts >= 5) {
        user.accountLocked = true;
      }
      await user.save();

      // Log failed login attempt
      await logActivity(
        user._id,
        'login_failed',
        getClientIP(req),
        { email, reason: 'invalid_password', attempts: user.loginAttempts },
        null,
        req.get('User-Agent')
      );
      
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Reset login attempts on successful login
    user.loginAttempts = 0;
    user.lastLogin = new Date();
    await user.save();

    // Generate tokens
    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken();

    // Save refresh token to database
    const refreshTokenDoc = new RefreshToken({
      token: refreshToken,
      user: user._id
    });
    await refreshTokenDoc.save();

    // Log successful login
    await logActivity(
      user._id,
      'login',
      getClientIP(req),
      { email },
      null,
      req.get('User-Agent')
    );

    res.status(200).json({
      success: true,
      message: 'Login successful',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      tokens: createTokenResponse(accessToken, refreshToken)
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Refresh access token
const refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token is required'
      });
    }

    // Find refresh token in database
    const tokenDoc = await RefreshToken.findOne({ token: refreshToken }).populate('user');
    
    if (!tokenDoc) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token'
      });
    }

    // Check if token is expired
    if (tokenDoc.expiresAt < new Date()) {
      // Remove expired token
      await RefreshToken.findByIdAndDelete(tokenDoc._id);
      return res.status(401).json({
        success: false,
        message: 'Refresh token has expired'
      });
    }

    // Generate new access token
    const newAccessToken = generateAccessToken(tokenDoc.user._id);

    res.status(200).json({
      success: true,
      message: 'Token refreshed successfully',
      tokens: {
        accessToken: newAccessToken,
        refreshToken: refreshToken, // Keep same refresh token
        tokenType: 'Bearer',
        expiresIn: process.env.JWT_EXPIRES_IN || '15m'
      }
    });

  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Logout user (invalidate refresh token)
const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token is required'
      });
    }

    // Find and remove refresh token from database
    const tokenDoc = await RefreshToken.findOneAndDelete({ token: refreshToken }).populate('user');
    
    if (!tokenDoc) {
      return res.status(404).json({
        success: false,
        message: 'Refresh token not found'
      });
    }

    // Log logout activity
    if (tokenDoc.user) {
      await logActivity(
        tokenDoc.user._id,
        'logout',
        getClientIP(req),
        {},
        null,
        req.get('User-Agent')
      );
    }

    res.status(200).json({
      success: true,
      message: 'Logout successful'
    });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get current user profile (protected route)
const getProfile = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        createdAt: req.user.createdAt
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

module.exports = {
  signup,
  login,
  refreshToken,
  logout,
  getProfile
};
