// Browser-friendly WebSocket client with optional libsodium encryption
let ws = null;
let sessionKey = null; // CryptoKey

const DEFAULT_URL = 'ws://localhost:8080';

// Initialize Web Crypto usage (returns true if available)
export async function initCrypto() {
  if (typeof window === 'undefined' || !window.crypto || !window.crypto.subtle) return false;
  // Web Crypto API requires a secure context (HTTPS or localhost)
  if (!window.isSecureContext) return false;
  // Nothing else to load for Web Crypto
  return true;
}

export function hasCrypto() {
  return typeof window !== 'undefined' && !!window.crypto && !!window.crypto.subtle && window.isSecureContext;
}

async function exportKeyToBase64(key) {
  const raw = await window.crypto.subtle.exportKey('raw', key);
  const b64 = btoa(String.fromCharCode(...new Uint8Array(raw)));
  return b64;
}

async function importKeyFromBase64(b64) {
  if (!b64 || typeof b64 !== 'string') throw new Error('base64 string required');
  let binary;
  try {
    binary = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  } catch (e) {
    throw new Error('invalid base64 string');
  }
  return await window.crypto.subtle.importKey('raw', binary.buffer, { name: 'AES-GCM' }, true, ['encrypt','decrypt']);
}

export async function exportSessionKey() {
  if (!sessionKey) return '';
  return await exportKeyToBase64(sessionKey);
}

export async function importSessionKey(b64) {
  try {
    sessionKey = await importKeyFromBase64(b64);
  } catch (e) {
    console.error('importSessionKey error', e);
    throw e;
  }
}

export async function rotateSessionKey() {
  sessionKey = await window.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt','decrypt']);
  return await exportSessionKey();
}

function uint8Concat(a, b) {
  const c = new Uint8Array(a.length + b.length);
  c.set(a, 0);
  c.set(b, a.length);
  return c;
}

function toBase64(uint8) {
  return btoa(String.fromCharCode(...uint8));
}

function fromBase64(b64) {
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}

async function encryptLocal(message) {
  if (!sessionKey) throw new Error('session key missing');
  const iv = window.crypto.getRandomValues(new Uint8Array(12)); // 96-bit nonce recommended for GCM
  const encoder = new TextEncoder();
  const ct = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, sessionKey, encoder.encode(message));
  const ctUint8 = new Uint8Array(ct);
  const combined = uint8Concat(iv, ctUint8);
  return toBase64(combined);
}

async function decryptLocal(b64) {
  if (!sessionKey) throw new Error('session key missing');
  const data = fromBase64(b64);
  const iv = data.slice(0, 12);
  const ct = data.slice(12);
  const plain = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, sessionKey, ct);
  return new TextDecoder().decode(new Uint8Array(plain));
}

// Connect to server. onMessage will be called with { type, text, meta }
export function connectWs(userId, onMessage = () => {}, onSystem = () => {}, url = DEFAULT_URL) {
  if (ws) return ws;
  ws = new WebSocket(url);
  ws.addEventListener('open', () => {
    try { ws.send(JSON.stringify({ type: 'auth', userId })); } catch (e) { console.warn(e); }
    onSystem('connected');
  });
  ws.addEventListener('message', (evt) => {
    (async () => {
      let raw = evt.data;
      try {
        const msg = JSON.parse(raw);
        if ((msg.type === 'private_msg' || msg.type === 'room_msg') && msg.encrypted) {
          try {
            const plain = await decryptLocal(msg.content);
            onMessage({ type: msg.type, text: plain, encryptedContent: msg.content, meta: msg });
          } catch (e) {
            console.warn('Failed to decrypt incoming message', e);
            onMessage({ type: msg.type, text: '[encrypted: failed to decrypt]', encryptedContent: msg.content, meta: msg });
          }
        } else {
          onMessage({ type: msg.type || 'message', text: msg.text ?? raw, encryptedContent: null, meta: msg });
        }
      } catch (e) {
        onMessage({ type: 'message', text: raw, encryptedContent: null, meta: null });
      }
    })();
  });
  ws.addEventListener('close', () => { onSystem('disconnected'); ws = null; });
  ws.addEventListener('error', (e) => { onSystem('error'); console.error('ws error', e); });
  return ws;
}

export function disconnectWs() {
  if (ws) {
    ws.close();
    ws = null;
  }
}

export async function sendPrivateMsg(recipientId, message) {
  if (!ws || ws.readyState !== WebSocket.OPEN) throw new Error('ws not connected');
  if (sessionKey) {
    const content = await encryptLocal(message);
    ws.send(JSON.stringify({ type: 'private_msg', recipientId, encrypted: true, content }));
  } else {
    ws.send(JSON.stringify({ type: 'private_msg', recipientId, text: message }));
  }
}

export async function sendRoomMsg(roomId, message) {
  if (!ws || ws.readyState !== WebSocket.OPEN) throw new Error('ws not connected');
  if (sessionKey) {
    const content = await encryptLocal(message);
    ws.send(JSON.stringify({ type: 'room_msg', roomId, encrypted: true, content }));
  } else {
    ws.send(JSON.stringify({ type: 'room_msg', roomId, text: message }));
  }
}

export function isConnected() { return !!ws && ws.readyState === WebSocket.OPEN; }

export function sendRaw(obj) {
  if (!ws || ws.readyState !== WebSocket.OPEN) throw new Error('ws not connected');
  ws.send(JSON.stringify(obj));
}
