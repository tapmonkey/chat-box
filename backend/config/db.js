import mysql from 'mysql2/promise';

// split host and port to avoid connection issues
export const pool = mysql.createPool({
  host: '172.24.59.64',
  port: 3306,
  user: 'root',
  password: 'xznzjdl2001MCX',
  database: 'chat_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 10000 // 10s
});

// listen for pool errors so they don't bubble as uncaught exceptions
if (typeof pool.on === 'function') {
  pool.on('error', (err) => {
    console.error('MySQL pool error:', err && err.message ? err.message : err);
  });
}