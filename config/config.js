require('dotenv').config();

const DB_Name = process.env.DB_NAME;
const username = process.env.DB_USER;
const password = process.env.DB_PASSWORD;
const host = process.env.DB_HOST;
const port = process.env.DB_PORT;

module.exports = {
  "development": {
    "username": username,
    "password": password,
    "database": DB_Name,
    "host": "127.0.0.1",
    "port": port,
    "dialect": "postgres"
  }
}

// "dialectOptions": { "ssl": { "require": true, "rejectUnauthorized": false } }
