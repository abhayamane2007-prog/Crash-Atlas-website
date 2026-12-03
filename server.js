
const express = require("express");
const mysql = require("mysql2/promise");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({
    path: path.join(__dirname, ".env")
});

console.log("MySQL username loaded:", process.env.DB_USER || "NOT FOUND");

const app = express();
const PORT = process.env.PORT || 3000;

// MySQL connection
// MySQL connection
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    allowPublicKeyRetrieval: true
});

// Serve your existing website
app.use(express.static(__dirname));

// Test API
app.get("/api/test", async (req, res) => {
    try {
        const [rows] = await db.query("SELECT 1 AS connected");
        res.json({
            success: true,
            message: "MySQL connected successfully!",
            result: rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Database connection failed"
        });
    }
});


// Fetch live aircraft crash records
app.get("/api/crashes", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                ce.Crash_ID,
                ce.Year,
                ce.Quarter,
                ce.Month,
                ce.Day,
                ce.Date,
                ce.Location,
                ce.Ground,
                ce.\`Fatalities (air)\`,
                ce.Aboard,
                ce.Decade,
                ce.Fatality_Rate,
                a.Aircraft,
                a.\`Aircraft Manufacturer\`,
                c.\`Country/Region\`,
                o.Operator
            FROM CRASH_EVENT ce
            LEFT JOIN AIRCRAFT a
                ON ce.Aircraft_ID = a.Aircraft_ID
            LEFT JOIN COUNTRY c
                ON ce.Country_ID = c.Country_ID
            LEFT JOIN OPERATOR o
                ON ce.Operator_ID = o.Operator_ID
            ORDER BY ce.Year DESC, ce.Month DESC, ce.Day DESC
        `);

        res.json({
            success: true,
            total: rows.length,
            data: rows
        });

    } catch (error) {
        console.error("Crash records API error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch crash records"
        });
    }
});

app.listen(PORT, () => {
    console.log(`CrashAtlas running at http://localhost:${PORT}`);
});