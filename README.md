# Admin Dashboard API

A secure Node.js/Express API with JWT authentication, refresh tokens, role‑based access control, activity logging, and usage analytics for admin dashboard applications.

## Deployment Link
link https://admin-dashboard-9r2m.onrender.com

## Contents
- Features
- Quick Start
- Environment Variables
- Run & Dev Scripts
- Authentication Flow
- API Overview (Copy‑Ready)
- Models
- Role Matrix
- Logs & Stats
- Testing
- Security Notes
- Known Issues / TODO

## Features
- ✅ User registration & login
- ✅ Bcrypt password hashing
- ✅ Short‑lived JWT access tokens (default 15m)
- ✅ Refresh tokens persisted in MongoDB (default 7d)
- ✅ Role Based Access Control: User | Manager | Admin
- ✅ Ownership checks (user can only modify own profile unless elevated)
- ✅ Activity logging (login, logout, role changes, profile updates, user CRUD, exports)
- ✅ Rate limiting on login
- ✅ Security headers (Helmet) + basic hardening
- ✅ Exportable activity logs (JSON / CSV)
- ✅ Aggregated statistics (users, logins, active users)
- ✅ Jest + Supertest test setup with in‑memory Mongo

## Quick Start
```bash
npm install
cp .env.example .env   # if you add an example file
# edit .env values
npm run dev
```
Server default: http://localhost:3000

## Environment Variables
```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/admin-dashboard
JWT_SECRET=change_me
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_SECRET=change_me_refresh
REFRESH_TOKEN_EXPIRES_IN=7d
```

## Run & Dev Scripts
```bash
npm run dev   # nodemon
npm start     # production
npm test      # run Jest test suite
```

## Authentication Flow
1. Signup/Login -> returns access + refresh tokens
2. Use access token in: `Authorization: Bearer <accessToken>`
3. When access token expires -> call refresh endpoint with refresh token to get new access token
4. Logout -> refresh token deleted (server‑side invalidation)

## API Overview (Copy‑Ready Endpoints)
Base path may be prefixed (`/api`) depending on how `app.js` mounts routers. Examples below assume `/api` prefix; remove if not used.

### Auth
```http
POST /api/auth/signup
Content-Type: application/json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "StrongPass123!",
  "role": "User"   // optional: User | Manager | Admin
}
```
```http
POST /api/auth/login
Content-Type: application/json
{
  "email": "jane@example.com",
  "password": "StrongPass123!"
}
```
```http
POST /api/auth/refresh
Content-Type: application/json
{ "refreshToken": "<refresh-token>" }
```
```http
POST /api/auth/logout
Content-Type: application/json
{ "refreshToken": "<refresh-token>" }
```
```http
GET /api/auth/profile
Authorization: Bearer <access-token>
```

### Users
```http
GET /api/users?role=Admin&search=jane&page=1&limit=20  # Admin only
```
```http
GET /api/users/:id        # Owner OR Manager/Admin
```
```http
PUT /api/users/:id        # Owner OR Manager/Admin
Content-Type: application/json
{ "name": "Jane Updated", "email": "jane2@example.com" }
```
```http
PUT /api/users/:id/role   # Admin only
Content-Type: application/json
{ "role": "Manager" }  # User | Manager | Admin
```
```http
DELETE /api/users/:id     # Admin only
```

### Logs (Authenticated)
Visibility varies by role: User (own), Manager (broader), Admin (all).
```http
GET /api/logs?action=login&userId=<id>&startDate=2025-01-01&endDate=2025-01-31&page=1&limit=50
```
```http
GET /api/logs/export?format=csv&action=login_failed
```
```http
GET /api/logs/summary
```

### Stats (Manager or Admin)
```http
GET /api/stats/users
```
```http
GET /api/stats/logins
```
```http
GET /api/stats/active-users
```

### Protected Demo
```http
GET /api/protected/dashboard   # Any authenticated user
```
```http
GET /api/protected/admin       # Admin only (NOTE: middleware checks lowercase 'admin')
```

### cURL Snippets (Windows PowerShell adapt quotes as needed)
```bash
curl -X POST http://localhost:3000/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{ \"email\":\"jane@example.com\", \"password\":\"StrongPass123!\" }"
```
```bash
curl -X GET http://localhost:3000/api/users ^
  -H "Authorization: Bearer <admin-access-token>"
```
```bash
curl -X PUT http://localhost:3000/api/users/<id>/role ^
  -H "Authorization: Bearer <admin-access-token>" ^
  -H "Content-Type: application/json" ^
  -d "{ \"role\":\"Manager\" }"
```

## Models (Key Fields)
User: name, email, password (hashed), role, loginAttempts, accountLocked, lastLogin, createdAt
RefreshToken: token, user (ref), expiresAt, createdAt
ActivityLog: user, action, ipAddress, userAgent, targetUser, metadata, createdAt

## Role Matrix
| Action | User | Manager | Admin |
|--------|------|---------|-------|
| View own profile | ✅ | ✅ | ✅ |
| List all users | ❌ | ❌ | ✅ |
| View other user | ❌ | ✅ | ✅ |
| Update own profile | ✅ | ✅ | ✅ |
| Update other profile | ❌ | ✅ | ✅ |
| Change roles | ❌ | ❌ | ✅ |
| Delete user | ❌ | ❌ | ✅ |
| View logs (all) | ❌ | Partial | ✅ |
| Export logs | Own scope | Partial | ✅ |
| Stats endpoints | ❌ | ✅ | ✅ |

(“Partial” = broader visibility but possibly restricted fields.)

## Logs & Stats
- Activity types: user_created, login, login_failed, logout, role_changed, profile_updated, user_deleted, logs_viewed, data_exported
- Stats aggregate login success/failure + active users last 24h.

## Testing
```bash
npm test
```
Uses: jest + supertest + mongodb-memory-server. Test setup in `tests/setup.js`.

## Security Notes
- Ensure strong secrets in production
- Consider rotating refresh tokens instead of reusing
- Add account unlock process for locked users
- Implement input validation expansion (express-validator imported)
- Consider audit log retention policies

## Known Issues / TODO
- In `middleware/auth.js` the helper `requireAdmin` checks for role === 'admin' (lowercase) while roles elsewhere are capitalized (e.g., 'Admin'). Harmonize casing.
- Add OpenAPI/Swagger doc generation.
- Add pagination metadata to logs export (JSON) if needed.
- Add password reset & email verification.

## License
ISC

## Author
Ikechukwu Okwuchukwu Amaechina
