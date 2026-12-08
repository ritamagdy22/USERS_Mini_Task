require("dotenv").config();                 // read the .env file
const mysql = require("mysql2/promise");    // library that talks to MySQL

const db = mysql.createPool({               // a pool = ready-to-use connections
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

module.exports = db;                        // share it with other files