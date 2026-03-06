# Encrypted Chat App
# 作者：tapmonkey
# 用于大作业
一个基于 WebSocket 的加密聊天应用，支持端到端加密的私聊和房间聊天。

## 功能特性

- **实时聊天**：基于 WebSocket 的实时消息传递
- **端到端加密**：使用 Web Crypto API 进行 AES-GCM 对称加密
- **私聊和房间聊天**：支持一对一私聊和多人群聊
- **密钥管理**：动态生成、导出和导入会话密钥
- **安全上下文**：仅在 HTTPS 或 localhost 下启用加密
- **数据库支持**：可选 MySQL 数据库用于房间成员管理

## 技术栈

- **前端**：React 19, Web Crypto API
- **后端**：Node.js, WebSocket (ws 库)
- **数据库**：MySQL 8+ (可选)
- **加密**：AES-GCM (Web Crypto API)

## 安装步骤

### 前置要求

- Node.js 18+
- npm 或 yarn
- MySQL 8+ (可选，用于房间聊天)

### 1. 克隆项目

```bash
git clone https://github.com/tapmonkey/chat-box.git
cd chat-app
```

### 2. 安装后端依赖

```bash
cd backend
npm install
```

### 3. 安装前端依赖

```bash
cd ../frontend/chat-client
npm install
```

### 4. 配置数据库 (可选)

如果要使用房间聊天功能，需要 MySQL 数据库：

1. 创建数据库和表：

```sql
CREATE DATABASE chat_app;
USE chat_app;

CREATE TABLE room_members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  room_id VARCHAR(255) NOT NULL,
  user_id VARCHAR(255) NOT NULL,
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_room_user (room_id, user_id)
);
```

2. 在 `backend/config/db.js` 中更新数据库连接信息：

```javascript
const pool = mysql.createPool({
  host: 'localhost',
  user: 'your_username',
  password: 'your_password',
  database: 'chat_app',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});
```

## 运行步骤

### 本地开发

1. **启动后端服务器**

   打开一个终端：

   ```bash
   cd backend
   node server/ws-server.js
   ```

   服务器将在 `ws://localhost:8080` 启动。

2. **启动前端应用**

   打开另一个终端：

   ```bash
   cd frontend/chat-client
   npm start
   ```

   前端将在 `http://localhost:3000` 启动。

3. **访问应用**

   在浏览器中打开 `http://localhost:3000`，输入用户名并连接。

### 加密功能

- 应用会自动生成会话密钥。
- 要与其他用户共享密钥：
  1. 点击 "Export" 导出 Base64 密钥。
  2. 复制密钥字符串。
  3. 在另一个浏览器窗口中粘贴到输入框并点击 "Import"。
- 勾选 "Show encrypted content" 查看加密后的消息内容。

## 部署选项

### 本地部署

按照运行步骤启动服务器即可。

### 生产部署

1. **构建前端**

   ```bash
   cd frontend/chat-client
   npm run build
   ```

2. **部署前端和后端**

   将 `frontend/chat-client/build` 目录部署到 Web 服务器（如 Nginx）。

   后端使用 PM2 或类似工具部署：

   ```bash
   npm install -g pm2
   pm2 start backend/server/ws-server.js --name chat-server
   ```

3. **配置 HTTPS**

   使用 Let's Encrypt 或其他证书提供商启用 HTTPS。

### 外部访问测试 (附加选项)

使用 ngrok 创建 HTTPS 隧道进行外部测试：

1. **安装 ngrok**

   下载并安装 ngrok：https://ngrok.com/download

   或使用包管理器：

   ```bash
   # Windows (PowerShell)
   winget install ngrok.ngrok

   # macOS
   brew install ngrok/ngrok

   # Linux
   snap install ngrok
   ```

2. **启动本地服务器**

   确保前端和后端都在运行。

3. **创建 HTTPS 隧道**

   ```bash
   # 为前端创建隧道 (端口 3000)
   ngrok http 3000
   ```

   ngrok 会提供一个 HTTPS URL，如 `https://abc123.ngrok.io`。

4. **更新 WebSocket URL (如果需要)**

   如果前端需要连接到远程后端，需要修改 `frontend/chat-client/src/ws-client.js` 中的 `DEFAULT_URL`：

   ```javascript
   const DEFAULT_URL = 'wss://your-ngrok-url.ngrok.io';  // 注意是 wss://
   ```

   然后重新构建前端。

5. **访问应用**

   使用 ngrok 提供的 HTTPS URL 访问应用。现在加密功能将正常工作。

**注意**：ngrok 免费版有速率限制，生产环境建议使用正式的 HTTPS 部署。

## 使用说明

1. **连接**：输入用户名，点击 "Connect"。
2. **私聊**：在 "recipientId" 字段输入对方用户名，发送消息。
3. **房间聊天**：留空 "recipientId"，消息将发送到默认房间 "lobby"。
4. **密钥管理**：
   - "Rotate"：生成新密钥。
   - "Export"：导出当前密钥。
   - "Import"：导入他人共享的密钥。
5. **查看加密内容**：勾选 "Show encrypted content" 查看 Base64 加密串。

## 故障排除

- **连接失败**：确保后端服务器正在运行 (`ws://localhost:8080`)。
- **加密不可用**：检查是否在 HTTPS 或 localhost 环境下。
- **数据库错误**：如果不使用房间聊天，可以忽略数据库相关错误。
- **ngrok 连接问题**：确保本地服务器正在监听正确端口。

## 许可证

MIT License