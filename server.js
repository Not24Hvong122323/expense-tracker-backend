const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

const db = new sqlite3.Database("./expenses.db", (err) => {
  if (err) {
    console.error("Error opening database:", err.message);
  } else {
    console.log("Connected to SQLite database (expenses.db).");
  }
});

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL,
      created_at TEXT
    )
  `);

  // បើ table មានស្រាប់ដោយមិនទាន់មាន created_at នឹងបន្ថែមឱ្យដោយស្វ័យប្រវត្តិ
  db.all("PRAGMA table_info(transactions)", [], (err, columns) => {
    if (!err && Array.isArray(columns)) {
      const hasCreatedAt = columns.some((c) => c.name === "created_at");
      if (!hasCreatedAt) {
        db.run("ALTER TABLE transactions ADD COLUMN created_at TEXT");
      }
    }
  });
});

// GET: ទាញយកទិន្នន័យទាំងអស់
app.get("/api/transactions", (req, res) => {
  db.all("SELECT * FROM transactions ORDER BY id DESC", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// POST: បន្ថែមប្រតិបត្តិការថ្មី
app.post("/api/transactions", (req, res) => {
  const { title, amount, type } = req.body;
  if (!title || typeof amount !== "number" || amount <= 0 || !type) {
    return res.status(400).json({ error: "Invalid transaction data" });
  }

  const createdAt = new Date().toISOString();
  const sql =
    "INSERT INTO transactions (title, amount, type, created_at) VALUES (?, ?, ?, ?)";
  db.run(sql, [title, amount, type, createdAt], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({
      id: this.lastID,
      title,
      amount,
      type,
      created_at: createdAt,
    });
  });
});

// PUT: កែប្រែប្រតិបត្តិការតាម id
app.put("/api/transactions/:id", (req, res) => {
  const { id } = req.params;
  const { title, amount, type } = req.body;

  if (!title || typeof amount !== "number" || amount <= 0 || !type) {
    return res.status(400).json({ error: "Invalid transaction data" });
  }

  const sql =
    "UPDATE transactions SET title = ?, amount = ?, type = ? WHERE id = ?";
  db.run(sql, [title, amount, type, id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) {
      return res.status(404).json({ error: "Transaction not found" });
    }

    db.get("SELECT * FROM transactions WHERE id = ?", [id], (err2, row) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json(row);
    });
  });
});

// DELETE: លុបប្រតិបត្តិការតាម id
app.delete("/api/transactions/:id", (req, res) => {
  const { id } = req.params;
  db.run("DELETE FROM transactions WHERE id = ?", [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) {
      return res.status(404).json({ error: "Transaction not found" });
    }
    res.json({ deletedId: Number(id) });
  });
});

app.listen(PORT, () => {
  console.log(`Backend server running at http://localhost:${PORT}`);
});
