# Node.js Authentication & Authorization Reference

**Express + MySQL + bcrypt + JWT + Role-Based Access Control (RBAC)**

A small, complete project that I use as a **copy-and-adapt reference** for every future project that needs:

- User **registration** with hashed passwords (bcrypt)
- User **login** that returns a signed token (JWT)
- **Authentication** middleware (who are you?)
- **Authorization** middleware (what are you allowed to do?)

If I understand this README, I can build any login/roles task without asking for help.

---

## Table of Contents

1. [The big picture](#1-the-big-picture)
2. [Key concepts](#2-key-concepts)
3. [Tech stack and why each library exists](#3-tech-stack-and-why-each-library-exists)
4. [Project structure](#4-project-structure)
5. [Start a project from zero](#5-start-a-project-from-zero)
6. [Environment variables (.env)](#6-environment-variables-env)
7. [Database schema](#7-database-schema)
8. [The code, file by file](#8-the-code-file-by-file)
9. [API endpoints](#9-api-endpoints)
10. [Testing with Thunder Client / Postman](#10-testing-with-thunder-client--postman)
11. [Request lifecycle (what happens on each request)](#11-request-lifecycle)
12. [HTTP status codes cheat sheet](#12-http-status-codes-cheat-sheet)
13. [Common errors and fixes](#13-common-errors-and-fixes)
14. [Security checklist](#14-security-checklist)
15. [Recipe: build a NEW task with this pattern](#15-recipe-build-a-new-task-with-this-pattern)
16. [Next steps](#16-next-steps)

---

## 1. The big picture

```
REGISTER                         LOGIN                              PROTECTED ROUTE
--------                         -----                              ---------------
client                           client                             client
  | username + password            | username + password              | Authorization: Bearer <token>
  v                                v                                  v
server hashes password           server finds user by username      verifyToken  -> is the token valid?
(bcrypt.hash)                    bcrypt.compare(password, hash)       |  yes: req.user = { id, username, role }
  |                                |  match: jwt.sign({...})          v
  v                                v                                checkRole("admin") -> is the role allowed?
saves hash in DB                 sends token to client                |  yes: run the route
(never the real password)        (client stores it)                   v
                                                                    response
```

One sentence: **bcrypt protects passwords in the database, JWT proves who you are on each request, and role middleware decides what you can do.**

---

## 2. Key concepts

| Concept | Meaning | In this project |
|---|---|---|
| **Authentication** | Proving *who you are* | `/auth/login` + `verifyToken` |
| **Authorization** | Deciding *what you may do* | `checkRole(...)` |
| **Hashing** | One-way scrambling. You can never turn it back into the password | `bcrypt.hash` |
| **Encryption** | Two-way scrambling (can be decrypted with a key) | not used for passwords |
| **Salt** | Random data added before hashing so identical passwords give different hashes | bcrypt does it automatically |
| **Salt rounds (cost)** | How slow/expensive hashing is. Higher = safer but slower | `saltRounds = 10` |
| **JWT** | A signed token: `header.payload.signature` | `jwt.sign` / `jwt.verify` |
| **Bearer token** | The way the client sends the JWT in a header | `Authorization: Bearer <token>` |
| **Middleware** | A function that runs *before* the route: `(req, res, next)` | `verifyToken`, `checkRole` |
| **RBAC** | Role-Based Access Control: permissions depend on the user's role | `role` column: `user` / `admin` |

### Important facts about JWT

- The payload is **only encoded (Base64), not encrypted**. Anyone can read it (try pasting a token at jwt.io). **Never put passwords or secrets in it.**
- The **signature** is what makes it trustworthy: if someone changes the payload, the signature no longer matches and `jwt.verify` throws an error.
- The token is signed with `JWT_SECRET_KEY`. If this secret leaks, anyone can forge tokens, even admin ones.
- `expiresIn: "1h"` makes the token invalid after one hour.
- The role is stored **inside the token**, so if you change a user's role in the DB, the old token keeps the old role until it expires.

### bcrypt facts

- `bcrypt.hash(password, saltRounds)` returns a string like `$2b$10$N9qo8uLOickgx2ZMRZoMye...` (always about 60 characters).
- `bcrypt.compare(plainPassword, storedHash)` returns `true` or `false`.
- You **cannot** compare with `===` because each hash has a different random salt.
- Store the hash in a `VARCHAR(255)` column.

---

## 3. Tech stack and why each library exists

| Library | Install | Why |
|---|---|---|
| `express` | `npm i express` | Web framework: routes, middleware, JSON |
| `mysql2` | `npm i mysql2` | MySQL driver with `async/await` (`mysql2/promise`) |
| `bcrypt` | `npm i bcrypt` | Hash and compare passwords |
| `jsonwebtoken` | `npm i jsonwebtoken` | Create and verify JWTs |
| `dotenv` | `npm i dotenv` | Load `.env` into `process.env` |
| `nodemon` (dev) | `npm i -D nodemon` | Auto-restart server on file changes |

One command:

```bash
npm i express mysql2 bcrypt jsonwebtoken dotenv
npm i -D nodemon
```

---

## 4. Project structure

```
project/
├── .env                  # secrets (NEVER commit)
├── .env.example          # same keys, fake values (commit this)
├── .gitignore            # must contain .env and node_modules
├── package.json
├── db.js                 # MySQL connection pool
├── index.js              # app entry: middleware + route mounting
├── routes/
│   ├── auth.js           # register + login
│   └── users.js          # protected user routes
└── middleware/
    ├── verifyToken.js    # authentication
    └── checkRole.js      # authorization
```

> **File names must match your `require()` paths exactly.** `require("./routes/users")` needs `routes/users.js`, not `user.js`. On Windows this is the #1 reason for "Cannot find module".

---

## 5. Start a project from zero

```bash
mkdir my-auth-project
cd my-auth-project
npm init -y
npm i express mysql2 bcrypt jsonwebtoken dotenv
npm i -D nodemon
```

Add scripts to `package.json`:

```json
"scripts": {
  "start": "node index.js",
  "dev": "nodemon index.js"
}
```

Create `.gitignore`:

```
node_modules
.env
```

Run:

```bash
npm run dev
```

---

## 6. Environment variables (.env)

`.env` (real values, **never on GitHub**):

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_real_db_password
DB_NAME=auth_db
JWT_SECRET_KEY=put_a_long_random_string_here
JWT_EXPIRES_IN=1h
```

`.env.example` (fake values, **this one goes on GitHub**):

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=change_me
DB_NAME=auth_db
JWT_SECRET_KEY=change_me
JWT_EXPIRES_IN=1h
```

Generate a strong secret (run in the terminal):

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Rules:

- `require("dotenv").config()` must run **before** anything reads `process.env`. Put it on the first line of `index.js`.
- No quotes needed, no spaces are required around `=`.
- After editing `.env`, **restart the server**.

---

## 7. Database schema

Run in MySQL Workbench:

```sql
CREATE DATABASE IF NOT EXISTS auth_db;
USE auth_db;

CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

Why each part matters:

- `UNIQUE` on `username` is what triggers `ER_DUP_ENTRY` (used to return 409).
- `password_hash VARCHAR(255)` leaves room for the bcrypt hash.
- `role` with `DEFAULT 'user'` means everyone who registers is a normal user.

Make someone an admin (do it manually in the database, **never** through the public register route):

```sql
UPDATE users SET role = 'admin' WHERE username = 'rita';
```

---

## 8. The code, file by file

### `db.js` (connection pool)

```javascript
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

module.exports = pool;
```

- `mysql2/promise` lets you use `await db.query(...)`.
- `const [rows] = await db.query(...)` : the result is `[rows, fields]`, so we destructure the first item.
- `?` placeholders are **parameterized queries**. They stop SQL injection. **Never** build SQL with string concatenation or template literals.

---

### `index.js` (entry point)

```javascript
require("dotenv").config(); // 1) load .env FIRST

const express = require("express");
const app = express();

app.use(express.json()); // 2) lets req.body read JSON

const verifyToken = require("./middleware/verifyToken");

// Public routes (no token needed)
app.use("/auth", require("./routes/auth"));

// Protected routes (token required for everything under /users)
app.use("/users", verifyToken, require("./routes/users"));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
```

Order matters in Express: `express.json()` must come **before** the routes, otherwise `req.body` is `undefined`.

---

### `routes/auth.js` (register + login)

```javascript
const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../db");

const saltRounds = 10;

// POST /auth/register
router.post("/register", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: "username and password are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "password must be at least 8 characters" });
    }

    // Turn the plain password into a hash (never store the real password)
    const hash = await bcrypt.hash(password, saltRounds);

    // Role is NOT taken from req.body. The DB default ('user') is used.
    await db.query(
      "INSERT INTO users (username, password_hash) VALUES (?, ?)",
      [username, hash]
    );

    res.status(201).json({ message: "Account created" });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Username already exists" });
    }
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /auth/login
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: "username and password are required" });
    }

    const [rows] = await db.query("SELECT * FROM users WHERE username = ?", [username]);

    // Same message for "no user" and "wrong password" so attackers can't tell which one failed
    if (rows.length === 0) {
      return res.status(401).json({ message: "Wrong username or password" });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({ message: "Wrong username or password" });
    }

    // Password is correct -> create the token (the "ticket")
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role }, // payload
      process.env.JWT_SECRET_KEY,                                // secret
      { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }          // options
    );

    res.json({ message: "Login successful", token });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
```

Why these choices:

- **Don't take `role` from the request body.** If you did, anyone could register as `"role": "admin"`.
- **Don't return `error.message` to the client in production.** It can leak table names or SQL details. Log it on the server instead.
- **Same error for wrong username and wrong password.** Otherwise attackers can discover which usernames exist.

---

### `middleware/verifyToken.js` (authentication)

```javascript
const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
  // Client sends:  Authorization: Bearer <token>
  const authHeader = req.header("Authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No token provided" });
  }

  const token = authHeader.split(" ")[1]; // remove the word "Bearer"

  try {
    // Throws if the token is fake, tampered with, or expired
    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
    req.user = decoded; // { id, username, role, iat, exp } is now available in the route
    next();             // let the request continue
  } catch (error) {
    res.status(401).json({ message: "Invalid or expired token" });
  }
};
```

- `req.user` is how every later function knows who is calling.
- `iat` = issued at, `exp` = expiry (both are Unix timestamps added automatically).

---

### `middleware/checkRole.js` (authorization)

```javascript
// Usage: checkRole("admin")  or  checkRole("admin", "manager")
module.exports = (...allowedRoles) => {
  return (req, res, next) => {
    // req.user was filled by verifyToken, so verifyToken MUST run first
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }
    next();
  };
};
```

- `...allowedRoles` (rest parameter) collects all arguments into an array.
- It returns a function because Express needs `(req, res, next)`, and we want to pass roles in when we set up the route. That pattern is called a **middleware factory**.

---

### `routes/users.js` (protected routes)

```javascript
const express = require("express");
const router = express.Router();
const db = require("../db");
const checkRole = require("../middleware/checkRole");

// verifyToken already ran in index.js for everything under /users

// GET /users/me   -> any logged-in user
router.get("/me", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, username, role, created_at FROM users WHERE id = ?",
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ message: "User not found" });
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /users   -> admin only
router.get("/", checkRole("admin"), async (req, res) => {
  try {
    // never select password_hash
    const [rows] = await db.query("SELECT id, username, role, created_at FROM users");
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

// DELETE /users/:id   -> admin only
router.delete("/:id", checkRole("admin"), async (req, res) => {
  try {
    const [result] = await db.query("DELETE FROM users WHERE id = ?", [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json({ message: "User deleted" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
```

How to read the route line:

```javascript
router.get("/", checkRole("admin"), handler);
//          ^path   ^middleware       ^final function
```

Express runs them **left to right**. If a middleware does not call `next()`, the chain stops.

---

## 9. API endpoints

Base URL (local): `http://localhost:3000`

| # | Method | URL | Token needed? | Role | Meaning (one line) |
|---|---|---|---|---|---|
| 1 | POST | `/auth/register` | No | none | Create a new account |
| 2 | POST | `/auth/login` | No | none | Prove who I am, get a token |
| 3 | GET | `/users/me` | Yes | any logged-in user | Show my own profile |
| 4 | GET | `/users` | Yes | `admin` | List every user |
| 5 | DELETE | `/users/:id` | Yes | `admin` | Delete one user by id |

How to remember the groups:

- `/auth/...` = **public** doors (no token, because you don't have one yet)
- `/users/...` = **protected** doors (token required, `verifyToken` runs in `index.js`)
- `checkRole("admin")` = an extra lock on specific routes

---

## 10. Testing with Thunder Client / Postman

### 10.0 Thunder Client basics (read once)

A request in Thunder Client has these tabs:

| Tab | What it is | When I use it |
|---|---|---|
| **Method + URL bar** | `GET`, `POST`, `DELETE` + the address | Always |
| **Query** | `?key=value` parameters | Not used in this project |
| **Headers** | Extra info sent with the request | Rarely (Bearer goes in Auth tab) |
| **Auth** | Sends the token for me | Protected routes: **Auth -> Bearer** |
| **Body** | Data sent to the server (JSON) | `POST` requests: **Body -> JSON** |
| **Tests / Pre Run** | Automation | Optional (see 10.7) |

Golden rules:

1. **Method must match the route.** A route made with `router.post` only answers `POST`. Wrong method gives `404 Cannot GET/POST ...`.
2. **The server must be running** (`npm run dev`) and you must see `Server running on http://localhost:3000`.
3. **Body -> JSON** needs valid JSON: double quotes `"` only, no comma after the last field.
4. **Restart the server after changing code or `.env`** (nodemon does it for code automatically).

Suggested order to test (each step needs the previous one):

```
1. Register  ->  2. Login (copy token)  ->  3. /users/me  ->  4. /users (403)
   ->  5. make admin in DB  ->  6. Login again  ->  7. /users (200)  ->  8. DELETE
```

---

### 10.1 API 1: Register  `POST /auth/register`

**Meaning:** creates a new account. The password is hashed with bcrypt and only the hash is saved. The new user always gets the role `user`.

**Token needed:** No.

**Thunder Client setup**

1. Method: `POST`
2. URL: `http://localhost:3000/auth/register`
3. Go to **Body -> JSON** and paste:

```json
{
  "username": "rita",
  "password": "StrongPass123!"
}
```

4. Click **Send**.

**Success: `201 Created`**

```json
{ "message": "Account created" }
```

Then check in MySQL Workbench: `SELECT * FROM users;` You must see a long `password_hash` starting with `$2b$10$`, **not** the real password.

**Possible errors and what they mean**

| Status | Response | Meaning | Fix |
|---|---|---|---|
| 400 | `username and password are required` | A field is missing or empty | Send both fields |
| 400 | `password must be at least 8 characters` | Password too short | Use 8+ characters |
| 409 | `Username already exists` | `UNIQUE` rule on username was hit | Use another username |
| 404 | `Cannot POST /auth/register` | Wrong URL or method | Check spelling and that it's `POST` |
| 500 | `Server error` | Crash (DB down, wrong table/column) | Read the terminal error |

---

### 10.2 API 2: Login  `POST /auth/login`

**Meaning:** checks the username and password. If correct, the server creates a **JWT token** (a signed ticket containing `id`, `username`, `role`) valid for 1 hour. I must send this token on every protected request.

**Token needed:** No (this is where I get it).

**Thunder Client setup**

1. Method: `POST`
2. URL: `http://localhost:3000/auth/login`
3. **Body -> JSON**:

```json
{
  "username": "rita",
  "password": "StrongPass123!"
}
```

4. Click **Send**.

**Success: `200 OK`**

```json
{
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MS..."
}
```

**Copy only the token value** (without the quotes). The token has 3 parts separated by dots: `header.payload.signature`. Paste it at jwt.io to see what's inside (id, username, role, iat, exp).

**Possible errors and what they mean**

| Status | Response | Meaning | Fix |
|---|---|---|---|
| 400 | `username and password are required` | Missing field | Send both |
| 401 | `Wrong username or password` | User doesn't exist **or** password is wrong (same message on purpose) | Check spelling, register first |
| 500 | `secretOrPrivateKey must have a value` | `JWT_SECRET_KEY` not loaded | `dotenv.config()` first line + restart |
| 500 | `Server error` | DB problem | Read the terminal |

> The headers `gfg_token_header_key` or any custom token header are **not** needed here. Login is public.

---

### 10.3 API 3: My profile  `GET /users/me`

**Meaning:** returns the data of the user who owns the token. The server finds who I am from `req.user.id` (decoded from the token), so I never send my id.

**Token needed:** Yes. **Role:** any logged-in user.

**Thunder Client setup**

1. Method: `GET`
2. URL: `http://localhost:3000/users/me`
3. Go to **Auth -> Bearer** and paste the token (just the token, no word `Bearer`, no quotes).
   - Alternative: **Headers** tab, name `Authorization`, value `Bearer <token>` (here the word `Bearer` + a space **is** required).
4. No body. Click **Send**.

**Success: `200 OK`**

```json
{
  "id": 1,
  "username": "rita",
  "role": "user",
  "created_at": "2026-12-12T10:30:00.000Z"
}
```

**Possible errors and what they mean**

| Status | Response | Meaning | Fix |
|---|---|---|---|
| 401 | `No token provided` | No `Authorization` header, or it doesn't start with `Bearer ` | Fill the Auth tab |
| 401 | `Invalid or expired token` | Token is fake, edited, expired (after 1h), or signed with a different secret | Log in again for a new token |
| 404 | `User not found` | Token is valid but the user was deleted | Register again |
| 404 | `Cannot GET /user/me` | Typo: it's `/users` (with **s**) | Fix the URL |

---

### 10.4 API 4: List all users  `GET /users`  (admin only)

**Meaning:** returns every user (never the password hash). Only admins may call it. This is the route that tests **authorization**.

**Token needed:** Yes. **Role:** `admin`.

**Thunder Client setup**

1. Method: `GET`
2. URL: `http://localhost:3000/users`
3. **Auth -> Bearer** with the token.
4. Click **Send**.

**Two results to test**

**A) With a normal user token: `403 Forbidden`**

```json
{ "message": "Access denied" }
```

Meaning: the server knows who I am (token is valid) but my role is `user`, not `admin`.

**B) With an admin token: `200 OK`**

```json
[
  { "id": 1, "username": "rita", "role": "admin", "created_at": "..." },
  { "id": 2, "username": "sara", "role": "user",  "created_at": "..." }
]
```

**How to become admin for testing** (run in MySQL Workbench):

```sql
UPDATE users SET role = 'admin' WHERE username = 'rita';
```

Then **log in again** (API 2) and use the **new** token. The old token still says `user` because the role is stored inside the token.

**Possible errors and what they mean**

| Status | Meaning | Fix |
|---|---|---|
| 401 | No token or bad/expired token | Fill Auth tab / log in again |
| 403 | Token is valid but role is not `admin` | Promote in DB, then log in again |
| 200 but role still `user` in token | Using the old token | Log in again |

---

### 10.5 API 5: Delete a user  `DELETE /users/:id`  (admin only)

**Meaning:** deletes the user whose id is in the URL. `:id` is a **URL parameter**; replace it with a number. Read in code as `req.params.id`.

**Token needed:** Yes. **Role:** `admin`.

**Thunder Client setup**

1. Method: `DELETE`
2. URL: `http://localhost:3000/users/2` (deletes the user with id 2)
3. **Auth -> Bearer** with the **admin** token.
4. No body. Click **Send**.

**Success: `200 OK`**

```json
{ "message": "User deleted" }
```

**Possible errors and what they mean**

| Status | Response | Meaning |
|---|---|---|
| 401 | `No token provided` / `Invalid or expired token` | Authentication failed |
| 403 | `Access denied` | Not an admin |
| 404 | `User not found` | No user has that id (`affectedRows` was 0) |

> Tip: first call `GET /users` to see the real ids, then delete one. Don't delete yourself while testing.

---

### 10.6 Full test scenario (copy this order)

| Step | Request | Expected |
|---|---|---|
| 1 | `POST /auth/register` (rita) | 201 |
| 2 | `POST /auth/register` (rita again) | 409 |
| 3 | `POST /auth/register` with empty body `{}` | 400 |
| 4 | `POST /auth/login` wrong password | 401 |
| 5 | `POST /auth/login` correct | 200 + token |
| 6 | `GET /users/me` with **no** token | 401 |
| 7 | `GET /users/me` with a **changed** token (edit a few characters) | 401 |
| 8 | `GET /users/me` with correct token | 200 |
| 9 | `GET /users` with a `user` token | 403 |
| 10 | SQL: promote to admin, then `POST /auth/login` again | new token |
| 11 | `GET /users` with the admin token | 200 + list |
| 12 | `DELETE /users/<id>` with the admin token | 200 |
| 13 | `DELETE /users/9999` | 404 |

If all 13 behave as expected, authentication and authorization both work.

---

### 10.7 Optional: save the token automatically (Thunder Client)

Copying the token each time is slow. Thunder Client can store it in a variable:

1. Create an **Environment** (Thunder Client sidebar -> Env) with a variable `baseUrl` = `http://localhost:3000`, and an empty `token`.
2. In the **Login** request, open the **Tests** tab -> **Set Env Variable** -> from `json.token` to `token`.
3. In every protected request, use `{{baseUrl}}/users/me` as the URL and `{{token}}` in **Auth -> Bearer**.

Now after each login the token updates by itself.

---

### 10.8 Quick reference: 401 vs 403 vs 404

| Status | The server is saying | Look at |
|---|---|---|
| **401** | "I don't know who you are" | Token missing, wrong, or expired |
| **403** | "I know who you are, but you're not allowed" | Role |
| **404** | "This route/record doesn't exist" | URL spelling, HTTP method, id |
| **400** | "Your input is wrong" | Body JSON |
| **500** | "My code or database crashed" | Terminal error message |

**Test checklist**

- [ ] Register works (201)
- [ ] Duplicate username gives 409
- [ ] DB shows a hash, not the password
- [ ] Wrong password gives 401
- [ ] No token gives 401
- [ ] Fake/edited token gives 401
- [ ] Normal user on admin route gives 403
- [ ] Admin on admin route gives 200
- [ ] Delete works and unknown id gives 404

---

## 11. Request lifecycle

For `GET /users` with an admin token:

```
Request
  -> express.json()              parses the body
  -> verifyToken                 reads header, jwt.verify, sets req.user, next()
  -> checkRole("admin")          req.user.role === "admin"? yes -> next()
  -> route handler               db.query(...)  -> res.json(rows)
Response 200
```

If any step fails it responds immediately and the rest never runs.

---

## 12. HTTP status codes cheat sheet

| Code | Meaning | When I use it |
|---|---|---|
| 200 | OK | Successful GET / login |
| 201 | Created | Successful register |
| 400 | Bad Request | Missing or invalid input |
| 401 | Unauthorized | **Not authenticated**: no/invalid/expired token, wrong credentials |
| 403 | Forbidden | **Authenticated but not allowed**: wrong role |
| 404 | Not Found | Record doesn't exist |
| 409 | Conflict | Duplicate username |
| 500 | Server Error | Unexpected crash |

Easy memory trick: **401 = "who are you?"**, **403 = "I know who you are, but no."**

---

## 13. Common errors and fixes

| Error | Cause | Fix |
|---|---|---|
| `Cannot find module './routes/users'` | File name doesn't match `require` | Rename file or fix the path (case-sensitive on some systems) |
| `req.body` is `undefined` | `express.json()` missing or placed after routes | Add `app.use(express.json())` before routes |
| `secretOrPrivateKey must have a value` | `.env` not loaded or key name wrong | Add `require("dotenv").config()` first; check `JWT_SECRET_KEY` spelling |
| `Access denied for user 'root'@'localhost'` | Wrong DB credentials | Check `DB_USER` / `DB_PASSWORD` in `.env` |
| `Unknown column 'role'` | Table has no `role` column | `ALTER TABLE users ADD role ENUM('user','admin') NOT NULL DEFAULT 'user';` |
| `ER_DUP_ENTRY` | Username already exists | Handled -> 409 |
| `data and hash arguments required` | `password` or `password_hash` is undefined | Check body fields and column name |
| `jwt malformed` | Token missing or not in `Bearer <token>` format | Check the header |
| `jwt expired` | Token older than `expiresIn` | Log in again |
| Role change not working | Old token has old role | Log in again to get a new token |
| `bcrypt` fails to install on Windows | Native build issue | Use Node LTS; or use `bcryptjs` (same API) |
| Server doesn't see new `.env` values | Server not restarted | Restart it |

---

## 14. Security checklist

- [ ] `.env` is in `.gitignore` (and was **never** committed. If it was, change every secret in it)
- [ ] `.env.example` has only fake values
- [ ] `JWT_SECRET_KEY` is long and random (not a word, not from a tutorial)
- [ ] Passwords are hashed with bcrypt (cost 10-12)
- [ ] Parameterized queries (`?`) everywhere
- [ ] `password_hash` is never returned in any response
- [ ] `role` is never accepted from public input
- [ ] Same error message for wrong username / wrong password
- [ ] Tokens expire (`expiresIn`)
- [ ] 500 errors don't leak `error.message` to the client
- [ ] Minimum password length enforced
- [ ] Use HTTPS in production
- [ ] Don't use the root MySQL user in production; create a dedicated DB user with limited permissions

> **If a secret was ever pasted in a chat, screenshot, or public repo, treat it as leaked and replace it.**

---

## 15. Recipe: build a NEW task with this pattern

Follow these steps in order for any new auth task:

1. **Understand the rules.** Who can do what? Example: "users read their own data, admins manage everyone."
2. **Design the table.** Add whatever the task needs (`email`, `role`, `is_active`...). Always: `id`, unique login field, `password_hash`.
3. **Set up the project.** `npm init -y`, install the libraries from section 3, create the structure from section 4.
4. **Create `.env` + `.gitignore`** and load `dotenv` first.
5. **Write `db.js`.**
6. **Write `/register`:** validate -> `bcrypt.hash` -> `INSERT` -> handle `ER_DUP_ENTRY`.
7. **Write `/login`:** `SELECT` by username -> `bcrypt.compare` -> `jwt.sign` -> return token.
8. **Write `verifyToken`:** header -> split -> `jwt.verify` -> `req.user`.
9. **Write `checkRole(...roles)`.**
10. **Protect routes:** `app.use("/x", verifyToken, router)` and `router.get("/", checkRole("admin"), ...)`.
11. **Test every row of the checklist in section 10.**
12. **Write the README and push to GitHub** (without `.env`).

### Patterns to copy

**Protect one route:**
```javascript
app.get("/profile", verifyToken, (req, res) => res.json(req.user));
```

**Protect a whole group:**
```javascript
app.use("/admin", verifyToken, checkRole("admin"), require("./routes/admin"));
```

**Allow several roles:**
```javascript
router.post("/", checkRole("admin", "manager"), handler);
```

**Owner-or-admin rule (a user can edit only their own record):**
```javascript
router.put("/:id", (req, res) => {
  const isOwner = req.user.id === Number(req.params.id);
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) return res.status(403).json({ message: "Access denied" });
  // ...update
});
```

**Change password (requires the old one):**
```javascript
const [rows] = await db.query("SELECT password_hash FROM users WHERE id = ?", [req.user.id]);
const ok = await bcrypt.compare(oldPassword, rows[0].password_hash);
if (!ok) return res.status(401).json({ message: "Old password is wrong" });
const newHash = await bcrypt.hash(newPassword, saltRounds);
await db.query("UPDATE users SET password_hash = ? WHERE id = ?", [newHash, req.user.id]);
```

---

## 16. Next steps

Ideas to level up this project:

- **Input validation** with `express-validator` or `zod`
- **Security headers** with `helmet`, and `cors` if a frontend calls the API
- **Rate limiting** with `express-rate-limit` on `/auth/login` (stops brute-force attacks)
- **Refresh tokens** (short-lived access token + long-lived refresh token)
- **HttpOnly cookies** instead of sending tokens in headers (safer against XSS in browsers)
- **Logout / token blacklist** (JWTs can't be "deleted", so keep a blacklist or use short expiry)
- **Email verification and password reset**
- **A `roles` table** for more complex permissions instead of one ENUM column
- **Tests** with Jest + Supertest
- **Docker** for MySQL + the app

---

## Quick copy-paste cheat sheet

```javascript
// hash
const hash = await bcrypt.hash(password, 10);

// compare
const ok = await bcrypt.compare(password, hash);

// sign
const token = jwt.sign({ id, username, role }, process.env.JWT_SECRET_KEY, { expiresIn: "1h" });

// verify
const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);

// header format
// Authorization: Bearer <token>

// protect + authorize
router.get("/", verifyToken, checkRole("admin"), handler);
```

---

## License

MIT. Use it, change it, learn from it.
