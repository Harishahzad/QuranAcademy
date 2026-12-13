const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());

// Connect to (or create) SQLite database file
const dbPath = path.join(__dirname, "quran_academy.db");
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("Database connection error:", err.message);
  } else {
    console.log("Connected to SQLite database at", dbPath);
  }
});

// Create tables automatically
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'Student',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_name TEXT NOT NULL,
      course_name TEXT NOT NULL,
      slot_time TEXT NOT NULL,
      status TEXT DEFAULT 'Pending'
    )
  `);
});

// Health check route
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "QuranAcademy API is running" });
});

// Register user
app.post("/api/register", (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Name, email, and password are required" });
  }

  const sql = `INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)`;
  db.run(sql, [name, email, password, role || "Student"], function (err) {
    if (err) {
      return res.status(400).json({ error: "Email already exists or invalid data" });
    }
    res.status(201).json({
      id: this.lastID,
      name,
      email,
      role: role || "Student",
      message: "User registered successfully",
    });
  });
});

// Login user
app.post("/api/login", (req, res) => {
  const { email, password } = req.body;
  const sql = `SELECT id, name, email, role FROM users WHERE email = ? AND password = ?`;
  db.get(sql, [email, password], (err, user) => {
    if (err) return res.status(500).json({ error: "Server error" });
    if (!user) return res.status(401).json({ error: "Invalid email or password" });
    res.json({ message: "Login successful", user });
  });
});

// Create a trial booking
app.post("/api/bookings", (req, res) => {
  const { student_name, course_name, slot_time } = req.body;
  const sql = `INSERT INTO bookings (student_name, course_name, slot_time) VALUES (?, ?, ?)`;
  db.run(sql, [student_name, course_name, slot_time], function (err) {
    if (err) return res.status(400).json({ error: "Could not save booking" });
    res.status(201).json({ id: this.lastID, student_name, course_name, slot_time, status: "Pending" });
  });
});

// View all bookings
app.get("/api/bookings", (req, res) => {
  db.all(`SELECT * FROM bookings`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: "Failed to fetch bookings" });
    res.json(rows);
  });
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});