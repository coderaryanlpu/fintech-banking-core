# API Contract: FinTech Banking Core

## Overview
This document defines the communication interface between the Node.js API Gateway and the Java Ledger Service.

## Authentication
Inter-service communication is secured via a shared secret header:
`X-Internal-Secret: <ENV_VAR_SECRET>`

## Java Ledger Service API (Internal)
Base URL: `http://localhost:8080/internal`

### 1. Get Balance
- **GET** `/accounts/{accountId}/balance`
- **Response**:
  ```json
  {
    "accountId": 1,
    "balance": 1000.50,
    "currency": "USD"
  }
  ```

### 2. Execute Transfer
- **POST** `/transfer`
- **Body**:
  ```json
  {
    "fromAccountId": 1,
    "toAccountId": 2,
    "amount": 50.00,
    "currency": "USD",
    "idempotencyKey": "uuid-v4"
  }
  ```
- **Response (200)**:
  ```json
  {
    "transactionId": 101,
    "status": "COMPLETED",
    "timestamp": "2023-10-27T10:00:00Z"
  }
  ```
- **Error (400/409/500)**:
  ```json
  {
    "error": "INSUFFICIENT_FUNDS"
  }
  ```

## Node.js Gateway API (Public)
Base URL: `http://localhost:3000/api`

### 1. Register User
- **POST** `/auth/register`
- **Body**: `{"username": "alice", "password": "secure_password"}`

### 2. Login
- **POST** `/auth/login`
- **Body**: `{"username": "alice", "password": "secure_password"}`
- **Response**: `{"token": "jwt_token"}`

### 3. Initiate Transfer
- **POST** `/transfer` (Protected)
- **Body**: `{"toAccountId": 2, "amount": 50.00}`

### 4. Transaction History
- **GET** `/transactions` (Protected)
