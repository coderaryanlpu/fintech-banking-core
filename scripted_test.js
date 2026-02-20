const axios = require('axios');

// Configuration
const API_URL = 'http://localhost:3000/api';
let USER_TOKEN = '';
let USER_ID = 0;

async function bootstrap() {
    try {
        console.log('1. Registering User...');
        // Create a random user
        const username = `user_${Date.now()}`;
        const password = 'password123';

        await axios.post(`${API_URL}/auth/register`, { username, password });

        console.log('2. Logging in...');
        const loginRes = await axios.post(`${API_URL}/auth/login`, { username, password });
        USER_TOKEN = loginRes.data.token;
        USER_ID = loginRes.data.userId;
        console.log(`Logged in as User ${USER_ID}`);

        // Get initial balance
        const balanceRes = await axios.get(`${API_URL}/balance`, {
            headers: { Authorization: `Bearer ${USER_TOKEN}` }
        });
        console.log(`Initial Balance: ${balanceRes.data.balance}`);

        // Need a second account to transfer TO.
        // For this test, we'll create another user
        const username2 = `user2_${Date.now()}`;
        await axios.post(`${API_URL}/auth/register`, { username: username2, password });
        const loginRes2 = await axios.post(`${API_URL}/auth/login`, { username: username2, password });
        const user2Id = loginRes2.data.userId;

        console.log(`Created Recipient User ${user2Id}`);

        // Find Account ID of User 2? 
        // The API only exposes "transfer to AccountId". 
        // We can't easily get Account ID of user 2 without logging in as them and checking balance.
        const balanceRes2 = await axios.get(`${API_URL}/balance`, {
            headers: { Authorization: `Bearer ${loginRes2.data.token}` }
        });
        const toAccountId = balanceRes2.data.accountId; // Accounts entity was returned

        console.log(`Target Account ID: ${toAccountId}`);

        console.log('3. Starting Concurrent Transfers...');
        const attempts = 10;
        const amount = 10;

        // We will fire 10 requests of $10 each.
        // If ACID works, balance should decrease by 100 (or fail if insufficient).
        // Initial balance is 1000.

        const promises = [];
        for (let i = 0; i < attempts; i++) {
            promises.push(
                axios.post(`${API_URL}/transfer`, {
                    toAccountId: toAccountId,
                    amount: amount
                }, {
                    headers: { Authorization: `Bearer ${USER_TOKEN}` }
                }).then(res => ({ status: 'success', data: res.data }))
                    .catch(err => ({ status: 'failed', error: err.response ? err.response.data : err.message }))
            );
        }

        const results = await Promise.all(promises);

        const successCount = results.filter(r => r.status === 'success').length;
        const failCount = results.filter(r => r.status === 'failed').length;

        console.log(`Results: ${successCount} Success, ${failCount} Failed`);

        console.log('4. Verifying Final Balance...');
        const finalBalanceRes = await axios.get(`${API_URL}/balance`, {
            headers: { Authorization: `Bearer ${USER_TOKEN}` }
        });

        console.log(`Final Balance: ${finalBalanceRes.data.balance}`);
        const expected = 1000 - (successCount * amount);

        if (parseFloat(finalBalanceRes.data.balance) === expected) {
            console.log('TEST PASSED: Balance matches expected value.');
        } else {
            console.error(`TEST FAILED: Expected ${expected}, got ${finalBalanceRes.data.balance}`);
        }

    } catch (error) {
        console.error('Test Initialization Failed:', error.response ? error.response.data : error.message);
    }
}

bootstrap();
