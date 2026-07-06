const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = 'your_super_secret_key_change_this'; // In production, put this in a .env file

// SQL Connection Pool
const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: 'your_sql_password',
    database: 'chisango_trust'
});

// LOGIN ROUTE
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;

    pool.query('SELECT * FROM Users WHERE email = ?', [email], async (err, results) => {
        if (err) return res.status(500).json({ message: "Database error" });
        if (results.length === 0) return res.status(401).json({ message: "User not found" });

        const user = results[0];
        
        // Compare typed password with SQL hashed password
        const match = await bcrypt.compare(password, user.password_hash);
        
        if (!match) return res.status(401).json({ message: "Incorrect password" });

        // Generate Token
        const token = jwt.sign({ uid: user.uid, role: user.role }, JWT_SECRET, { expiresIn: '8h' });

        res.json({
            message: "Login successful",
            token,
            user: { full_name: user.full_name, role: user.role }
        });
    });
});

// Middleware to verify token for protected routes
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
}

// GET: Load the 3 Pots (Protected)
app.get('/api/funds', authenticateToken, (req, res) => {
    pool.query('SELECT * FROM Funds', (err, results) => {
        if (err) return res.status(500).json(err);
        res.json(results);
    });
});

// GET: Load the Master Ledger (Protected)
app.get('/api/transactions', authenticateToken, (req, res) => {
    const query = `
        SELECT t.transaction_date, t.type, f.name AS fund_name, t.amount, u.ec_number, t.reference 
        FROM Transactions t
        JOIN Funds f ON t.fund_id = f.id
        JOIN Users u ON t.user_uid = u.uid
        ORDER BY t.transaction_date DESC LIMIT 20
    `;
    pool.query(query, (err, results) => {
        if (err) return res.status(500).json(err);
        res.json(results);
    });
});

// POST: Add a new transaction (Admin Only)
app.post('/api/transactions', authenticateToken, (req, res) => {
    if (req.user.role !== 'Admin') return res.status(403).json({ message: "Admin access required" });

    const { uid, ec_number, fund_id, amount, type, date, reference, proof_of_payment } = req.body;

    // Ensure user exists before transaction
    const userQuery = `INSERT IGNORE INTO Users (uid, full_name, email, password_hash, ec_number) VALUES (?, 'Unknown', 'no email', 'unassigned', ?)`;
    pool.query(userQuery, [uid, ec_number], (err) => {
        if (err) return res.status(500).json(err);

        const txQuery = `INSERT INTO Transactions (user_uid, fund_id, amount, type, transaction_date, reference, proof_of_payment_url) VALUES (?, ?, ?, ?, ?, ?, ?)`;
        pool.query(txQuery, [uid, fund_id, amount, type, date, reference, proof_of_payment], (txErr) => {
            if (txErr) return res.status(500).json(txErr);

            const operator = type === 'Deposit' ? '+' : '-';
            const updateFund = `UPDATE Funds SET current_balance = current_balance ${operator} ? WHERE id = ?`;
            pool.query(updateFund, [amount, fund_id], (updErr) => {
                if (updErr) return res.status(500).json(updErr);
                res.status(200).json({ message: 'Success' });
            });
        });
    });
});

app.listen(3000, () => {
    console.log('Chisango Trust API running on port 3000');
});