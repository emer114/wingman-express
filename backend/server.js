require('dotenv').config();
const express = require('express');
const sql = require('mssql');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    options: {
        encrypt: false, // set true if using Azure SQL
        trustServerCertificate: true // helpful for local SQL Server instances
    }
};

let poolPromise;
function getPool() {
    if (!poolPromise) {
        poolPromise = sql.connect(dbConfig).catch(err => {
            poolPromise = null;
            throw err;
        });
    }
    return poolPromise;
}

function hashPasswordSha256(plainText) {
    return crypto
        .createHash('sha256')
        .update(plainText)
        .digest('hex')
        .toUpperCase();
}

// POST /api/auth/staff-login
app.post('/api/auth/staff-login', async (req, res) => {
    const { username, password } = req.body || {};

    if (!username || !password) {
        return res.status(400).json({
            success: false,
            message: 'Username and password are required.'
        });
    }

    try {
        const pool = await getPool();
        const passwordHash = hashPasswordSha256(password);

        const result = await pool.request()
            .input('Username', sql.VarChar(50), username.trim())
            .input('PasswordHash', sql.VarChar(255), passwordHash)
            .query(`
                SELECT StaffID, Username, RoleName, AccountStatus
                FROM StaffUsers
                WHERE Username = @Username
                  AND PasswordHash = @PasswordHash
            `);

        if (result.recordset.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password.'
            });
        }

        const staff = result.recordset[0];

        if (staff.AccountStatus !== 'Active') {
            return res.status(403).json({
                success: false,
                message: 'This staff account is inactive.'
            });
        }

        return res.json({
            success: true,
            staff: {
                staffId: staff.StaffID,
                username: staff.Username,
                roleName: staff.RoleName
            }
        });
    } catch (err) {
        console.error('Staff login error:', err);
        return res.status(500).json({
            success: false,
            message: 'Database connection or query error.'
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Wingman Express API running at http://localhost:${PORT}`);
});