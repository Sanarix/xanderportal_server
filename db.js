require('./loadEnv');
const mysql = require('mysql2');

const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;

if (!DB_HOST || !DB_USER || !DB_PASSWORD || !DB_NAME) {
  throw new Error('Задайте DB_HOST, DB_USER, DB_PASSWORD и DB_NAME в .env');
}

const pool = mysql.createPool({
  host: DB_HOST,
  port: DB_PORT || '3306',
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
});

module.exports = pool.promise();
