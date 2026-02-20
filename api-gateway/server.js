const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const axios = require('axios');
require('dotenv').config();

const db = require('./db');
const checkAuth = require('./middleware/check-auth');

const app = express();

app.use(cors());
app.use(bodyParser.json());

// --- AUTH ROUTES ---

// Register
app.post('/api/auth/register', async (req, res) => {
    try {
        const { username, password } = req.body;
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert into DB
        const [result] = await db.execute(
            'INSERT INTO users (username, password_hash) VALUES (?, ?)',
            [username, hashedPassword]
        );

        // Create default account for user
        const userId = result.insertId;
        await db.execute(
            'INSERT INTO accounts (user_id, currency, balance) VALUES (?, ?, ?)',
            [userId, 'USD', 1000.00] // Offering initial bonus for testing
        );

        res.status(201).json({ message: 'User created' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message });
    }
});

// Login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const [rows] = await db.execute('SELECT * FROM users WHERE username = ?', [username]);

        if (rows.length === 0) {
            return res.status(401).json({ message: 'Auth failed' });
        }

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);

        if (!isMatch) {
            return res.status(401).json({ message: 'Auth failed' });
        }

        const token = jwt.sign(
            { userId: user.id, username: user.username },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        res.status(200).json({ token, userId: user.id });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- LEDGER ROUTES ---

// Get Balance
app.get('/api/balance', checkAuth, async (req, res) => {
    try {
        // Find user's account ID
        const [rows] = await db.execute('SELECT id FROM accounts WHERE user_id = ?', [req.userData.userId]);
        if (rows.length === 0) return res.status(404).json({ message: "Account not found" });
        const accountId = rows[0].id;

        // Call Ledger Service
        const response = await axios.get(`${process.env.INTERNAL_API_URL}/accounts/${accountId}/balance`, {
            headers: { 'X-Internal-Secret': process.env.INTERNAL_SECRET }
        });

        res.status(200).json(response.data);
    } catch (error) {
        console.error(error);
        if (error.response) {
            res.status(error.response.status).json(error.response.data);
        } else {
            res.status(500).json({ error: "Internal Server Error" });
        }
    }
});

// Transfer
app.post('/api/transfer', checkAuth, async (req, res) => {
    try {
        const { toAccountId, amount } = req.body;

        // Find user's "from" account ID
        const [rows] = await db.execute('SELECT id FROM accounts WHERE user_id = ?', [req.userData.userId]);
        if (rows.length === 0) return res.status(404).json({ message: "Sender account not found" });
        const fromAccountId = rows[0].id;

        // Idempotency Key
        const idempotencyKey = req.headers['idempotency-key'] || require('crypto').randomUUID();

        // Call Ledger Service
        const payload = {
            fromAccountId,
            toAccountId,
            amount,
            currency: 'USD',
            idempotencyKey
        };

        const response = await axios.post(`${process.env.INTERNAL_API_URL}/transfer`, payload, {
            headers: { 'X-Internal-Secret': process.env.INTERNAL_SECRET }
        });

        res.status(200).json(response.data);

    } catch (error) {
        console.error(error);
        if (error.response) {
            res.status(error.response.status).json(error.response.data);
        } else {
            res.status(500).json({ error: "Internal Server Error" });
        }
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`API Gateway running on port ${PORT}`);
});
