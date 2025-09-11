const { generateAccessToken, generateRefreshToken, verifyAccessToken, createTokenResponse } = require('../utils/jwt');

describe('JWT Utils', () => {
  describe('generateAccessToken', () => {
    it('should generate an access token', () => {
      const userId = '507f1f77bcf86cd799439011';
      const token = generateAccessToken(userId);
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(0);
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate a refresh token', () => {
      const token = generateRefreshToken();
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBe(80); // 40 bytes = 80 hex characters
    });

    it('should generate unique tokens', () => {
      const token1 = generateRefreshToken();
      const token2 = generateRefreshToken();
      
      expect(token1).not.toBe(token2);
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify a valid token', () => {
      const userId = '507f1f77bcf86cd799439011';
      const token = generateAccessToken(userId);
      
      const decoded = verifyAccessToken(token);
      
      expect(decoded).toBeDefined();
      expect(decoded.userId).toBe(userId);
    });

    it('should throw error for invalid token', () => {
      expect(() => {
        verifyAccessToken('invalid-token');
      }).toThrow('Invalid token');
    });
  });

  describe('createTokenResponse', () => {
    it('should create token response object', () => {
      const accessToken = 'access-token';
      const refreshToken = 'refresh-token';
      
      const response = createTokenResponse(accessToken, refreshToken);
      
      expect(response).toEqual({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        tokenType: 'Bearer',
        expiresIn: process.env.JWT_EXPIRES_IN || '15m'
      });
    });
  });
});
