# FinTech Banking Core

A secure, ACID-compliant banking core system using a Hybrid Microservices Architecture.

## Architecture

- **Core Ledger (Java/Spring Boot)**: Handles strict math, concurrency control, and database transactions.
- **API Gateway (Node.js/Express)**: Handles client connections, authentication, and routing.
- **Database (MySQL)**: Relational data store for users, accounts, and transactions.

## Setup

### Prerequisites
- Java 17+
- Node.js 18+
- MySQL 8.0+

### Installation
1.  Clone the repository.
2.  Setup Database: Run scripts in `database/`.
3.  Start Ledger Service: `cd ledger-service && ./mvnw spring-boot:run`
4.  Start API Gateway: `cd api-gateway && npm install && npm start`
