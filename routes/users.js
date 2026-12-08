const express = require("express");
const router = express.Router();
const db = require("../db");

// GET /users  (never select password_hash)
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT id, username, created_at FROM users");
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;