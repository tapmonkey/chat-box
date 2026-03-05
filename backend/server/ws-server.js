// 将默认导入改为命名导入
import { WebSocketServer } from 'ws'; 
import { pool } from '../config/db.js'; // MySQL 连接池

// 现在 WebSocketServer 就是正确的构造函数了
const wss = new WebSocketServer({ port: 8080 });
const clients = new Map(); // 存储 user_id -> WebSocket 连接

wss.on('connection', (ws) => {
  let userId = null;
  console.log('A new client connected');

  ws.on('message', async (data) => {
    try {
      const msg = JSON.parse(data.toString());
      switch (msg.type) {
        case 'auth':
          userId = msg.userId;
          clients.set(userId, ws);
          console.log(`User ${userId} authenticated`);
          break;
        case 'private_msg':
          {
            const recipientWs = clients.get(msg.recipientId);
            if (recipientWs) {
              // simply forward whatever fields the sender included (text/content/encrypted)
              const { recipientId, ...rest } = msg;
              recipientWs.send(JSON.stringify({
                ...rest,
                senderId: userId
              }));
            } else {
              console.log(`Recipient ${msg.recipientId} not found`);
            }
          }
          break;
        case 'room_msg':
          // 查询房间成员并广播（使用 promise pool）
          try {
            const result = await pool.query(
              'SELECT user_id FROM room_members WHERE room_id = ?',
              [msg.roomId]
            );
            // mysql2/promise returns [rows, fields]
            const members = Array.isArray(result) ? result[0] : result;
            if (!Array.isArray(members)) {
              console.warn('Unexpected members result:', members);
              break;
            }
            members.forEach(({ user_id }) => {
              try {
                if (user_id !== userId && clients.has(user_id)) {
                  // forward fields including roomId, text/content, encrypted flag
                  const { roomId, ...rest } = msg;
                  clients.get(user_id).send(JSON.stringify({
                    type: 'room_msg',
                    roomId,
                    ...rest,
                    senderId: userId
                  }));
                }
              } catch (sendErr) {
                console.warn(`Failed to send to ${user_id}:`, sendErr && sendErr.message ? sendErr.message : sendErr);
              }
            });
          } catch (dbErr) {
            // 捕获数据库错误并记录，避免抛出导致进程崩溃
            console.error('DB query failed for room_msg, skipping broadcast:', dbErr && dbErr.message ? dbErr.message : dbErr);
          }
          break;
        default:
          console.log('Unknown message type:', msg.type);
      }
    } catch (error) {
      console.error('Error handling message:', error);
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected');
    if (userId) {
      clients.delete(userId);
      console.log(`User ${userId} removed from clients`);
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

console.log('WebSocket server is running on ws://localhost:8080');

// ensure process doesn't exit immediately; keep event loop busy
wss.on('error', (err) => {
  console.error('WebSocket server error:', err);
});

// fallback keep-alive in case the server does not by itself hold the loop
setInterval(() => {}, 1e7);