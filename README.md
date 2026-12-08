# Users Mini Task: Node.js + Express + MySQL + bcrypt

A small REST API that **registers users with a hashed password** and **logs them in**.
Use this file as a recipe for any new Node.js + MySQL project.

**Stack:** Node.js, Express, MySQL (mysql2), bcrypt, dotenv.
**Tested with:** Thunder Client (VS Code extension).

---

## Table of contents

1. [What the project does](#1-what-the-project-does)
2. [Folder structure](#2-folder-structure)
3. [What each file holds](#3-what-each-file-holds)
4. [How the files are connected](#4-how-the-files-are-connected)
5. [Create the project step by step](#5-create-the-project-step-by-step)
6. [The code, with the meaning of every part](#6-the-code-with-the-meaning-of-every-part)
7. [Test it](#7-test-it)
8. [Commands and what they mean](#8-commands-and-what-they-mean)
9. [Errors we faced and the fixes](#9-errors-we-faced-and-the-fixes)
10. [Push to GitHub](#10-push-to-github)
11. [Template for your next project](#11-template-for-your-next-project)
12. [Test yourself](#12-test-yourself)

---

## 1. What the project does

| Route | What it does |
|---|---|
| `POST /auth/register` | takes `username` + `password`, hashes the password, saves it |
| `POST /auth/login` | finds the user, compares the password, answers success or 401 |
| `GET /users` | returns all users **without** the password hash |

The password is **never** saved as plain text. bcrypt turns `123456` into a scrambled hash like `$2b$10$D6OTGQ...`, and only the hash is stored.

---

## 2. Folder structure

```
User-Mini_task/              <- root folder: run every command from here
├── .env                     <- secrets (DB password). NEVER push to GitHub
├── .env.example             <- same names as .env but fake values (safe to push)
├── .gitignore               <- files git must ignore
├── package.json             <- project info + list of libraries (made by npm)
├── package-lock.json        <- exact library versions (made by npm)
├── node_modules/            <- downloaded libraries. Never edit, never push
├── db.js                    <- the database connection
├── index.js                 <- the main file: starts the server
└── routes/                  <- one file per group of APIs
    ├── auth.js              <- register + login
    └── users.js             <- list users
```

Why split into files? Each file has **one job**, so the project stays easy to read when it grows.

---

## 3. What each file holds

| File | Job | Starts with | Ends with |
|---|---|---|---|
| `.env` | stores DB settings | | |
| `.gitignore` | lists files git ignores | | |
| `db.js` | creates the DB connection | `require("dotenv").config()` | `module.exports = db;` |
| `routes/auth.js` | register + login routes | `express.Router()` | `module.exports = router;` |
| `routes/users.js` | list users route | `express.Router()` | `module.exports = router;` |
| `index.js` | creates the app, plugs the routes, starts the server | `require("express")` | `app.listen(...)` |

> Rule: a **route file** always ends with `module.exports = router;`.
> **Only `index.js`** has `app.listen(...)` and `express.json()`.

---

## 4. How the files are connected

There are only **3 connections**:

```
1)  .env  ------------------->  db.js
    (dotenv reads the file)     (process.env.DB_HOST, ...)

2)  db.js  ------------------>  routes/auth.js, routes/users.js
    module.exports = db;        const db = require("../db");

3)  routes/auth.js ----------->  index.js
    module.exports = router;    app.use("/auth", require("./routes/auth"));
```

### Path of one request

```
Thunder Client:  POST http://localhost:3000/auth/register
        |
        v
index.js        app.use("/auth", ...)         sees "/auth", sends it to auth.js
        |
        v
routes/auth.js  router.post("/register")      "/auth" + "/register" = full URL
        |  bcrypt.hash(password)               scrambles the password
        v
db.js  -->  MySQL (database bcrypt_lab, table users)
        |
        v
res.status(201).json({ message: "Account created" })   goes back to Thunder Client
```

### The URL rule

| In `index.js` | In the route file | Full URL |
|---|---|---|
| `app.use("/auth", ...)` | `router.post("/register")` | `POST /auth/register` |
| `app.use("/auth", ...)` | `router.post("/login")` | `POST /auth/login` |
| `app.use("/users", ...)` | `router.get("/")` | `GET /users` |

Inside a route file you write only the **end** of the URL. `index.js` adds the beginning.

---

## 5. Create the project step by step

### Step 1: Database (MySQL Workbench)

```sql
CREATE DATABASE bcrypt_lab;
USE bcrypt_lab;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

| Column | Meaning |
|---|---|
| `id` | unique number, MySQL fills it automatically (`AUTO_INCREMENT`) |
| `username` | the login name. `UNIQUE` = no two users can have the same one. `NOT NULL` = required |
| `password_hash` | the bcrypt hash (60 characters, so 100 is enough) |
| `created_at` | filled automatically with the current time |

### Step 2: Create the folder and install libraries

Open the folder in VS Code, open the terminal (PowerShell) **inside that folder**, then:

```bash
npm init -y
npm install express mysql2 dotenv bcrypt
```

### Step 3: Create the files

Create them in this order. The root files first, then `routes/`.

```
.gitignore      (do this BEFORE the first git add)
.env
.env.example
db.js
routes/auth.js
routes/users.js
index.js
```

Copy the code from section 6 into each one and press **Ctrl + S** on each file.

### Step 4: Run

```bash
node index.js
```
Expected output:
```
injected env (5) from .env
Server running on http://localhost:3000
```
Leave this terminal open. Restart the server (`Ctrl + C`, then `node index.js`) after **every** code change.

### Step 5: Test with Thunder Client (section 7)

---

## 6. The code, with the meaning of every part

### `.gitignore`
```
node_modules
.env
```
Git will never upload these two. `node_modules` is huge and can be recreated with `npm install`. `.env` holds secrets.

### `.env`
```
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=bcrypt_lab
```
No spaces around `=`, no quotes. It must be in the **root** folder, the same folder where you run `node index.js`.

### `.env.example` (safe to push, shows others what to create)
```
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password_here
DB_NAME=bcrypt_lab
```

### `db.js`
```js
require("dotenv").config();               // read .env and fill process.env
const mysql = require("mysql2/promise");  // library that talks to MySQL

const db = mysql.createPool({             // a pool = a group of ready connections
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

module.exports = db;                      // share it with other files
```

### `index.js`
```js
const express = require("express");

const app = express();                    // create the app
app.use(express.json());                  // lets the server read JSON bodies (req.body)

app.use("/auth", require("./routes/auth"));    // URLs starting with /auth -> auth.js
app.use("/users", require("./routes/users"));  // URLs starting with /users -> users.js

app.listen(3000, () => console.log("Server running on http://localhost:3000"));
```

### `routes/auth.js`
```js
const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const db = require("../db");

const saltRounds = 10;

// POST /auth/register
router.post("/register", async (req, res) => {
  try {
    const username = req.body.username;
    const password = req.body.password;

    if (!username || !password) {
      return res.status(400).json({ message: "username and password are required" });
    }

    const hash = await bcrypt.hash(password, saltRounds);

    await db.query(
      "INSERT INTO users (username, password_hash) VALUES (?, ?)",
      [username, hash]
    );

    res.status(201).json({ message: "Account created" });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Username already exists" });
    }
    res.status(500).json({ error: error.message });
  }
});

// POST /auth/login
router.post("/login", async (req, res) => {
  try {
    const username = req.body.username;
    const password = req.body.password;

    const [rows] = await db.query(
      "SELECT * FROM users WHERE username = ?",
      [username]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: "Wrong username or password" });
    }

    const isMatch = await bcrypt.compare(password, rows[0].password_hash);

    if (!isMatch) {
      return res.status(401).json({ message: "Wrong username or password" });
    }

    res.json({ message: "Login successful", username: rows[0].username });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

### `routes/users.js`
```js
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
```

### Every route file has the same 3 parts

```js
const express = require("express");        // PART 1: the top (imports)
const router = express.Router();
const db = require("../db");

router.get("/", async (req, res) => {      // PART 2: your routes
  // code here
});

module.exports = router;                   // PART 3: the LAST line (never forget)
```

### What every piece means

| Code | Meaning |
|---|---|
| `require("x")` | load a library or file |
| `module.exports = x` | share `x` so other files can `require` it |
| `express.Router()` | a mini app that holds a group of routes |
| `app.use("/auth", router)` | send every URL that starts with `/auth` to that router |
| `app.use(express.json())` | read JSON sent by the client and put it in `req.body` |
| `req` | the **request**: what the client sent (`req.body`, `req.params`) |
| `res` | the **response**: what you send back (`res.json(...)`, `res.status(...)`) |
| `async` / `await` | wait for slow work (database, bcrypt). `await` only works inside an `async` function |
| `try { } catch (error) { }` | if anything inside `try` fails, run the `catch` instead of crashing |
| `db.query("SQL", [values])` | run SQL. The `?` are replaced safely by the values in the array |
| `?` placeholder | blocks **SQL injection** (an attack where someone types SQL into a form). Always use it |
| `const [rows] = await db.query(...)` | `query` returns two things; `[rows]` keeps only the first (the data) |
| `rows.length === 0` | no row was found |
| `rows[0]` | the first row found |
| `bcrypt.hash(password, saltRounds)` | turns the password into a hash (used on register) |
| `bcrypt.compare(typed, hash)` | returns `true` or `false` (used on login) |
| `saltRounds = 10` | how much work bcrypt does: 2^10 = 1024 rounds (about 50-100 ms), **not seconds** |
| `error.code === "ER_DUP_ENTRY"` | MySQL says a `UNIQUE` value already exists |
| `return res.status(...)` | `return` stops the function so no second response is sent |

### Why one message for "wrong username" and "wrong password"?

If the messages were different, a hacker could learn which usernames exist. One message gives away nothing.

### How bcrypt works (short)

```
$2b$10$D6OTGQuoQThy10a.Rm1H5u l.1Jpv07MmLBktzY5p0mmpnnsZmJ4rW
 |  |  |_________________|    |_____________________________|
 |  |      the SALT                  the scrambled password
 |  '-- salt rounds (10)
 '----- bcrypt version
```
- A hash **cannot be turned back** into the password.
- The **salt** is random. Two users with the same password get **different** hashes.
- The salt is created once at register and **stored inside the hash**. `bcrypt.compare` reads it from there, so you need no extra column.

---

## 7. Test it

In Thunder Client, check 3 things every time: the **method**, the **full URL**, the **Body (JSON)**.
The URL is `http://localhost:3000` **plus the path**.

| # | Method | URL | Body | Expected |
|---|---|---|---|---|
| 1 | POST | `/auth/register` | `{ "username": "rita", "password": "123456" }` | 201, `Account created` |
| 2 | POST | `/auth/register` | `{ "username": "sara", "password": "123456" }` | 201, `Account created` |
| 3 | | Workbench: `SELECT * FROM users;` | | 2 hashes starting with `$2b$10$`, **different** from each other |
| 4 | POST | `/auth/login` | `{ "username": "rita", "password": "123456" }` | `Login successful` |
| 5 | POST | `/auth/login` | `{ "username": "rita", "password": "wrong" }` | 401 |
| 6 | POST | `/auth/login` | `{ "username": "nobody", "password": "123456" }` | 401, **same message** as test 5 |
| 7 | GET | `/users` | none | list of users, **no** `password_hash` |
| Bonus | POST | `/auth/register` | `rita` again | 409, `Username already exists` |

### Status codes

| Code | Meaning |
|---|---|
| 200 OK | success |
| 201 Created | something new was created |
| 400 Bad Request | the client forgot data |
| 401 Unauthorized | wrong login details |
| 404 Not Found | no route with that URL |
| 409 Conflict | duplicate value |
| 500 Internal Server Error | something failed in the server or database |

---

## 8. Commands and what they mean

Run them in the VS Code terminal (PowerShell), inside the project folder.

| Command | Meaning |
|---|---|
| `npm init -y` | create `package.json` (`-y` = answer yes to every question) |
| `npm install express mysql2 dotenv bcrypt` | download the libraries into `node_modules` and list them in `package.json` |
| `node index.js` | start the server. Keep the terminal open. `Ctrl + C` stops it |
| `Get-Content routes\auth.js` | print a file |
| `Get-Content routes\auth.js \| Select-Object -Last 3` | print only the last 3 lines (`\|` sends output to the next command; **the number is required**) |
| `Select-String "INSERT" routes\auth.js` | search for a word inside a file |
| `Get-ChildItem routes` | list the files in `routes` |
| `netstat -ano \| findstr :3000` | show who uses port 3000 (`-a` all, `-n` numbers, `-o` owner PID) |
| `taskkill /PID 15164 /F` | stop a program (use **your** PID, the last number on the `LISTENING` line; `/F` = force) |

### Optional: restart automatically on every save

```bash
npm install --save-dev nodemon
npx nodemon index.js
```
`nodemon` (node monitor) restarts the server each time you save a file, so you never test old code by mistake.

### Abbreviations

| Short | Full | Meaning |
|---|---|---|
| API | Application Programming Interface | URLs your app offers to other programs |
| REST | Representational State Transfer | a common API style using URLs + HTTP methods |
| CRUD | Create, Read, Update, Delete | the 4 basic data actions |
| HTTP | HyperText Transfer Protocol | how clients and servers talk |
| URL | Uniform Resource Locator | the address |
| JSON | JavaScript Object Notation | text format for data: `{ "name": "Rita" }` |
| npm | Node Package Manager | installs libraries |
| env | environment | settings that depend on the machine |
| SQL | Structured Query Language | the language of the database |
| PK / FK | Primary / Foreign Key | unique id of a row / a link to another table |
| req / res | request / response | what comes in / what goes out |
| PID | Process ID | the number Windows gives to a running program |
| JWT | JSON Web Token | a ticket given after login (next step) |

---

## 9. Errors we faced and the fixes

**How to read any error:** read the first line, find the **file and line number**, open that line, and look for the key words in the table.

### Key words

| The message contains | Usually means |
|---|---|
| `handler must be a function` | a route file has no `module.exports = router;` |
| `Cannot POST /something` | no route with that method + URL (wrong URL? old server?) |
| `x is not defined` | the variable or import is missing (`db`, `bcrypt`...) |
| `Cannot find module` | wrong file path, or run `npm install` |
| `doesn't have a default value` | the INSERT did not send a required column (or old code is running) |
| `Unknown column` / `doesn't exist` | wrong column or table name |
| `Access denied for user` | wrong `DB_USER` or `DB_PASSWORD` in `.env` |
| `Duplicate entry` | a `UNIQUE` value already exists |
| `foreign key constraint fails` | the id you reference does not exist in the other table |
| `EADDRINUSE` | the port is already used by another program |
| `Connection refused` | the server is not running |

### Error by error

**1. `TypeError: argument handler must be a function` (at `index.js:7`)**
`routes/users.js` ended with `});` and had no `module.exports = router;`. Without it the file exports an empty object and `app.use` rejects it.
Fix: add `module.exports = router;` as the **last line** and save.
How we found it: `Get-Content routes\users.js | Select-Object -Last 3` showed the wrong last line.

**2. `Cannot POST /`**
The Thunder Client URL was `http://localhost:3000` with no path. Fix: `http://localhost:3000/auth/register`.

**3. `Missing an argument for parameter 'Last'`**
`Select-Object -Last` needs a number: `-Last 3`.

**4. `db is not defined`**
The route file used `db.query(...)` but never ran `const db = require("../db");`. Fix: add the import at the top.

**5. A route file created its own `app`**
`users.js` had `const app = express()` and `app.use(express.json())`. Only `index.js` does that. Route files use `router`.

**6. Code copied from another project used the wrong table and columns**
The ERP code used `system_account`, `id` and `employee_id`. This project uses the table `users` with `username`. After copying code, always change the table names, column names and messages.

**7. `app.use("/customer", require("./routes/users"))`**
The URL name did not match the file. It must be `app.use("/users", require("./routes/users"))`.

**8. `Field 'username' doesn't have a default value` (500)**
The INSERT that ran did not send `username`, so the server was running **old code**. Two causes:
- the new code was not saved (a white dot on the tab means unsaved), or
- the server was not restarted after the change (Node loads files **once** at start).

Fix:
1. Check the file: `Select-String "INSERT" routes\auth.js` must print `INSERT INTO users (username, password_hash) VALUES (?, ?)`.
2. Stop every old server on the port: `netstat -ano | findstr :3000`, then `taskkill /PID <your pid> /F`.
3. Start again: `node index.js`.
4. To prove which code runs, add `console.log("REGISTER called with:", req.body);` as the first line inside the register `try {`. The terminal must print it when you send the request. If it prints nothing, another server answers.

> Rule: **save (Ctrl + S) and restart the server after every change.**

---

## 10. Push to GitHub

For a **new** repo (create an empty repository on github.com first, with no README):

```bash
git init
```
Create `.gitignore` **now**, before the first `git add`, with `node_modules` and `.env` inside. If you add first, `node_modules` gets committed and `.gitignore` can no longer fix it for those files.

```bash
git add .
git status
```
Check the list: there must be **no** `.env` and **no** `node_modules/...` lines.

```bash
git commit -m "feat: users API with bcrypt register and login"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

| Command | Meaning |
|---|---|
| `git init` | start git in this folder |
| `git add .` | prepare all changes (`.` = everything here) |
| `git status` | show what changed |
| `git commit -m "msg"` | save a snapshot with a message |
| `git branch -M main` | name the branch `main` |
| `git remote add origin URL` | connect the folder to the GitHub repo |
| `git push -u origin main` | upload (`-u` remembers it for next time) |

If git tracks a file you want to ignore: `git rm --cached .env` (or `git rm -r --cached node_modules`), then commit. If a secret was ever pushed, change it (rotate it), because deleting the file does not remove it from the history.

If `git push` says `rejected`, GitHub has commits you do not have: run `git pull --rebase origin main`, then push again. Never use `--force` unless you are sure.

---

## 11. Template for your next project

```
1.  Create the folder, open it in VS Code, open the terminal inside it
2.  npm init -y
3.  npm install express mysql2 dotenv bcrypt
4.  Create .gitignore  (node_modules, .env)
5.  Create .env and .env.example  (DB_HOST, DB_USER, DB_PASSWORD, DB_NAME)
6.  Create the table in MySQL Workbench
7.  Create db.js
8.  Create routes/<name>.js  (imports, routes, module.exports = router;)
9.  Create index.js  (express.json(), app.use("/<name>", require(...)), app.listen)
10. node index.js
11. Test every route in Thunder Client (method, full URL, JSON body)
12. git init / add / commit / push
```

What to change for a new project:

| Change | Where |
|---|---|
| database name | `.env` -> `DB_NAME` |
| table and column names | the SQL inside the route files |
| route names | `app.use("/name", ...)` in `index.js` and the file names in `routes/` |
| port | `app.listen(3000, ...)` |

---

## 12. Test yourself

1. Why are `rita`'s and `sara`'s hashes different when the password is the same?
2. Where does `bcrypt.compare` get the salt from?
3. Why do tests 5 and 6 return the same message?
4. Which line makes hashing slower, and what happens to login time if you raise it?
5. What happens if a route file has no `module.exports = router;`?
6. What is the full URL when `index.js` has `app.use("/users", ...)` and the file has `router.get("/")`?
7. Why do we use `?` in SQL instead of putting the value inside the text?
8. Why must you restart the server after changing the code?
9. Why does `.gitignore` have to exist before the first `git add`?

**Practice:** add `routes/products.js` with `GET /products` and `POST /products` (table `products` with `name` and `price`), plug it into `index.js`, and test it. If it works without help, you understood the structure.

---

## Next steps

1. **JWT**: return a token on login and check it on every protected route.
2. **Middleware**: one function that checks the token before the route runs.
3. **Roles**: allow some routes only for `admin` or `manager`.
4. **Validation**: check the length and format of `username` and `password`.
