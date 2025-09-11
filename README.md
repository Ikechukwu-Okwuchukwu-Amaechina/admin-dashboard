# Admin Dashboard API

A secure Node.js/Express API with JWT authentication and refresh tokens for admin dashboard applications.

## Features

- ✅ User registration with email validation
- ✅ Secure password hashing with bcrypt
- ✅ JWT access tokens (short-lived, 15 minutes)
- ✅ Refresh tokens (long-lived, 7 days) stored in database
- ✅ Role-based access control (user/admin)
- ✅ Protected routes with Bearer token authentication
- ✅ Token refresh endpoint
- ✅ Secure logout with token invalidation

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file with your configuration:
```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/admin-dashboard
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_SECRET=your_refresh_token_secret_key_here
REFRESH_TOKEN_EXPIRES_IN=7d
```

3. Start the server:
```bash
# Development mode
npm run dev

# Production mode
npm start
```

## API Endpoints

### Authentication

#### Register User
```http
POST /api/auth/signup
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "user"  // optional, defaults to "user"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

#### Refresh Token
```http
POST /api/auth/refresh
Content-Type: application/json

{
  "refreshToken": "your_refresh_token_here"
}
```

#### Logout
```http
POST /api/auth/logout
Content-Type: application/json

{
  "refreshToken": "your_refresh_token_here"
}
```

#### Get User Profile
```http
GET /api/auth/profile
Authorization: Bearer your_access_token_here
```

### Protected Routes

#### User Dashboard
```http
GET /api/dashboard
Authorization: Bearer your_access_token_here
```

#### Admin Panel (Admin only)
```http
GET /api/admin
Authorization: Bearer your_access_token_here
```

## Authentication Flow

1. **Register/Login**: Receive both access token (15min) and refresh token (7 days)
2. **Make requests**: Use access token in `Authorization: Bearer <token>` header
3. **Token expires**: Use refresh token to get new access token
4. **Logout**: Invalidate refresh token in database

## Token Usage

All protected routes require the access token in the Authorization header:
```
Authorization: Bearer your_access_token_here
```

## Database Models

### User
- `name`: String (required)
- `email`: String (required, unique)
- `password`: String (required, hashed with bcrypt)
- `role`: String (enum: 'user', 'admin', default: 'user')

### RefreshToken
- `token`: String (required, unique)
- `user`: ObjectId (reference to User)
- `expiresAt`: Date (auto-expires after 7 days)

## Security Features

- Passwords hashed with bcrypt (salt rounds: 12)
- JWT tokens with short expiration (15 minutes)
- Refresh tokens stored in database for invalidation
- CORS enabled
- Input validation and sanitization
- Role-based access control

## Project Structure
```
admin-dashboard/
├─ config/        # App configuration (env, db, app settings)
├─ controllers/   # Route handlers and controller logic
├─ middleware/    # Custom middleware (auth, logging, validation)
├─ models/        # Data models or schemas (e.g., Mongoose/Prisma)
├─ routes/        # Route definitions and routers
├─ README.md
├─ package.json
└─ .gitignore
```

Notes:
- Place reusable logic in `controllers/` and wire them in `routes/`.
- Add any environment variables to `.env` (already git-ignored).
- Typical entry file is `server.js` or `app.js` at the project root that loads config, middleware, models, and routes.

## Installation & Usage
1. Ensure you have Node.js (LTS) and npm installed.
2. Install dependencies:

```bash
npm install
```

3. Add your application entry file (e.g., `index.js` or `src/server.js`).
4. Define run scripts in `package.json` (e.g., `start`, `dev`). Example:

```json
{
  "scripts": {
    "start": "node index.js",
    "dev": "nodemon index.js"
  }
}
```

Run your app:

```bash
npm run start
```

## Technologies Used
- Node.js
- npm

## Author
Ikechukwu Okwuchukwu Amaechina
