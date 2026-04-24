# BazikPay API

A production-ready fintech backend for Haiti, integrating MonCash payments, verification, and webhooks through the Bazik API.

## Features

- 🔐 **JWT Authentication** - Secure user registration and login
- 💰 **MonCash Deposits** - Deposit money via MonCash payment flow
- ✅ **Payment Verification** - Verify transactions securely with Bazik API
- 🔔 **Webhook System** - Real-time payment notifications with duplicate prevention
- 👛 **Wallet System** - Atomic balance operations, never negative
- 🛒 **Multi-Service Payments** - Pay for telecom, internet, utilities, and more
- 💸 **MonCash Withdrawals** - Send money to MonCash numbers
- 🏦 **NatCash Transfers** - Transfer funds to NatCash accounts
- 🛡️ **Security** - Helmet, CORS, rate limiting, input validation, bcrypt
- 📝 **Logging** - Comprehensive Winston logging

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB + Mongoose
- **Auth**: JWT + bcrypt
- **HTTP Client**: Axios
- **Validation**: Joi
- **Security**: Helmet, express-rate-limit, CORS

## Quick Start

### Prerequisites

- Node.js 18+
- MongoDB 6+
- Bazik API credentials

### Installation

```bash
# Clone the repository
git clone https://github.com/<your-username>/bazikpay.git
cd bazikpay

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your configuration

# Start the server
npm run dev
```

### Environment Variables

Create a `.env` file based on `.env.example`:

| Variable | Description | Required |
|----------|-------------|----------|
| `PORT` | Server port (default: 5000) | No |
| `NODE_ENV` | Environment (development/production) | Yes |
| `MONGO_URI` | MongoDB connection string | Yes |
| `JWT_SECRET` | Secret key for JWT tokens | Yes |
| `JWT_EXPIRES_IN` | Token expiration (default: 7d) | No |
| `BAZIK_USER_ID` | Bazik API user ID | Yes |
| `BAZIK_SECRET_KEY` | Bazik API secret key | Yes |
| `BASE_URL` | Your backend URL (for webhooks) | Yes |
| `FRONTEND_SUCCESS_URL` | Frontend success redirect URL | No |
| `FRONTEND_ERROR_URL` | Frontend error redirect URL | No |

### Seed the Database

```bash
node src/seed.js
```

This creates sample services and a test user:
- Email: `test@bazikpay.com`
- Password: `password123`
- Balance: 5,000 HTG

---

## API Documentation

### Base URL

```
http://localhost:5000/api
```

### Authentication

All protected endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

---

### Auth Endpoints

#### Register

```
POST /api/auth/register
```

**Body:**
```json
{
  "firstName": "Jean",
  "lastName": "Pierre",
  "email": "jean@example.com",
  "phone": "+50937000000",
  "password": "password123"
}
```

**Response:**
```json
{
  "status": "success",
  "message": "Account created successfully",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "6507f1e2...",
      "firstName": "Jean",
      "lastName": "Pierre",
      "email": "jean@example.com",
      "phone": "+50937000000",
      "balance": 0,
      "role": "user"
    }
  }
}
```

#### Login

```
POST /api/auth/login
```

**Body:**
```json
{
  "email": "jean@example.com",
  "password": "password123"
}
```

#### Get Profile

```
GET /api/auth/me
```

#### Update Password

```
PATCH /api/auth/update-password
```

**Body:**
```json
{
  "currentPassword": "password123",
  "newPassword": "newpassword456"
}
```

---

### Deposit Endpoints

#### Create Deposit (MonCash Payment)

```
POST /api/deposit
```

**Body:**
```json
{
  "amount": 1000
}
```

**Response:**
```json
{
  "status": "success",
  "message": "Payment initiated. Please complete the MonCash payment.",
  "data": {
    "transactionId": "6507f2a3...",
    "referenceId": "DEP-M1K2N3-ABC123",
    "amount": 1000,
    "paymentData": {
      "paymentUrl": "https://moncash.bazik.io/pay/..."
    }
  }
}
```

**Limits:**
- Minimum: 10 HTG
- Maximum: 75,000 HTG

#### Verify Payment

```
GET /api/verify/:orderId
```

**Response:**
```json
{
  "status": "success",
  "message": "Payment verified and wallet credited successfully.",
  "data": {
    "transactionId": "6507f2a3...",
    "referenceId": "DEP-M1K2N3-ABC123",
    "amount": 1000,
    "status": "success",
    "orderStatus": "completed"
  }
}
```

---

### Wallet Endpoints

#### Get Balance

```
GET /api/wallet/balance
```

**Response:**
```json
{
  "status": "success",
  "data": {
    "balance": 5000,
    "currency": "HTG"
  }
}
```

#### Get Wallet Summary

```
GET /api/wallet/summary
```

**Response:**
```json
{
  "status": "success",
  "data": {
    "balance": 5000,
    "currency": "HTG",
    "summary": {
      "deposits": { "total": 10000, "count": 5 },
      "payments": { "total": 3000, "count": 3 },
      "withdrawals": { "total": 2000, "count": 1 },
      "transfers": { "total": 0, "count": 0 }
    },
    "recentTransactions": [...]
  }
}
```

---

### Service & Payment Endpoints

#### List Services

```
GET /api/services
```

#### Get Service Details

```
GET /api/services/:id
```

#### Pay for Service

```
POST /api/pay
```

**Body:**
```json
{
  "serviceId": "6507f3b4...",
  "amount": 500,
  "metadata": {
    "phoneNumber": "+50937000000"
  }
}
```

**Response:**
```json
{
  "status": "success",
  "message": "Payment of 500 HTG for Digicel Top-Up processed successfully.",
  "data": {
    "transaction": {
      "id": "6507f4c5...",
      "type": "payment",
      "amount": 500,
      "fee": 0,
      "totalAmount": 500,
      "status": "success",
      "serviceName": "Digicel Top-Up",
      "createdAt": "2024-01-15T10:30:00Z"
    },
    "newBalance": 4500
  }
}
```

---

### Transfer Endpoints

#### MonCash Withdrawal

```
POST /api/moncash/withdraw
```

**Body:**
```json
{
  "amount": 1000,
  "phoneNumber": "+50937000000"
}
```

**Fee:** 1.5% of amount

#### NatCash Transfer

```
POST /api/natcash/transfer
```

**Body:**
```json
{
  "amount": 1000,
  "phoneNumber": "+50938000000",
  "description": "Transfer to family"
}
```

**Fee:** 1% of amount

---

### Transaction Endpoints

#### List Transactions

```
GET /api/transactions?type=deposit&status=success&page=1&limit=20
```

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `type` | string | Filter by type: deposit, payment, withdrawal, transfer |
| `status` | string | Filter by status: pending, success, failed |
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 20) |

#### Get Transaction

```
GET /api/transactions/:id
```

---

### Webhook Endpoint

#### Bazik Payment Notification

```
POST /api/webhook/bazik
```

This endpoint is called by the Bazik API when a payment status changes. It should **not** be called directly by clients.

**Expected Payload from Bazik:**
```json
{
  "orderId": "MC-123456",
  "referenceId": "DEP-M1K2N3-ABC123",
  "status": "success",
  "gdes": 1000,
  "userId": "bazik-user-id"
}
```

**Features:**
- ✅ Duplicate prevention (idempotent)
- ✅ Atomic balance updates
- ✅ Race condition protection
- ✅ Automatic logging

---

## Project Structure

```
src/
├── config/
│   └── index.js              # App configuration
├── controllers/
│   ├── authController.js     # Auth operations
│   ├── depositController.js  # Deposit & verification
│   ├── paymentController.js  # Service payments
│   ├── transferController.js # MonCash/NatCash transfers
│   ├── walletController.js   # Wallet operations
│   └── webhookController.js  # Webhook handler
├── middleware/
│   └── auth.js               # JWT authentication middleware
├── models/
│   ├── User.js               # User model with balance
│   ├── Transaction.js        # Transaction model
│   └── Service.js            # Service configuration model
├── routes/
│   ├── authRoutes.js
│   ├── depositRoutes.js
│   ├── paymentRoutes.js
│   ├── transferRoutes.js
│   ├── walletRoutes.js
│   └── webhookRoutes.js
├── services/
│   ├── bazik.service.js      # Bazik auth & API client
│   └── moncash.service.js    # MonCash operations
├── utils/
│   ├── errors.js             # Error classes & handler
│   └── logger.js             # Winston logger
├── validators/
│   └── index.js              # Joi validation schemas
├── app.js                    # Express app entry point
└── seed.js                   # Database seeder
```

---

## Payment Flow

### Deposit Flow

```
1. User → POST /api/deposit { amount: 1000 }
2. Server → Creates pending transaction
3. Server → Calls Bazik MonCash API
4. Bazik → Returns payment URL
5. Server → Returns payment URL to user
6. User → Completes payment on MonCash
7. Bazik → POST /api/webhook/bazik (notification)
8. Server → Verifies payment, credits balance
```

### Payment Flow (Service)

```
1. User → POST /api/pay { serviceId, amount, metadata }
2. Server → Validates service & fields
3. Server → Calculates fee & total
4. Server → Checks balance
5. Server → Deducts balance atomically
6. Server → Creates success transaction
7. Server → Optionally calls Bazik service endpoint
8. Server → Returns confirmation
```

---

## Security Measures

- **JWT Authentication** - Secure token-based auth
- **bcrypt** - Password hashing with salt rounds
- **Helmet** - Security HTTP headers
- **CORS** - Cross-origin resource control
- **Rate Limiting** - 100 req/min (general), 200 req/min (webhooks)
- **Input Validation** - Joi schemas on all endpoints
- **Atomic Operations** - MongoDB `$inc` for balance updates
- **Duplicate Prevention** - Transaction status checks before processing
- **Race Condition Protection** - MongoDB sessions for critical operations
- **Never Negative Balance** - Model-level validation + pre-update hooks

---

## Error Responses

All errors follow a consistent format:

```json
{
  "status": "fail",
  "message": "Description of the error"
}
```

| Status Code | Meaning |
|-------------|---------|
| 400 | Bad Request / Validation Error |
| 401 | Unauthorized / Invalid Token |
| 403 | Forbidden / Insufficient Permissions |
| 404 | Resource Not Found |
| 409 | Conflict (e.g., duplicate email) |
| 502 | External API Failure |

---

## License

MIT
