import React, { useState, useRef, useEffect } from 'react';
import './App.css';
import {
  initCrypto,
  connectWs,
  disconnectWs,
  sendPrivateMsg,
  sendRoomMsg,
  exportSessionKey,
  importSessionKey,
  rotateSessionKey,
  isConnected,
  hasCrypto
} from './ws-client';

function App() {
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [roomId] = useState('lobby');
  const [cryptoStatus, setCryptoStatus] = useState('loading'); // 'loading', 'ready', 'unavailable'
  const [exportKeyBase64, setExportKeyBase64] = useState('');
  const [showEncrypted, setShowEncrypted] = useState(false);
  const userIdRef = useRef('guest');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const cryptoAvailable = await initCrypto();
        if (!mounted) return;
        if (cryptoAvailable) {
          setCryptoStatus('ready');
          try {
            const b64 = await exportSessionKey();
            if (b64) {
              setExportKeyBase64(b64);
            } else {
              // no key yet, generate one
              const newB64 = await rotateSessionKey();
              setExportKeyBase64(newB64);
            }
          } catch (er) {
            console.warn('session key init failed', er);
          }
        } else {
          setCryptoStatus('unavailable');
        }
      } catch (e) {
        console.error('initCrypto failed', e);
        setCryptoStatus('unavailable');
      }
    })();
    return () => { mounted = false; };
  }, []);

  const connect = (userId) => {
    userIdRef.current = userId || userIdRef.current || 'guest';
    connectWs(userIdRef.current, (msg) => {
      // msg: { type, text, encryptedContent, meta }
      addMessage(msg.meta?.senderId || msg.type || 'remote', msg.text, msg.encryptedContent);
    }, (system) => {
      if (system === 'connected') setConnected(true);
      else if (system === 'disconnected') setConnected(false);
      addSystemMessage(system);
    });
  };

  const disconnect = () => {
    disconnectWs();
    setConnected(false);
  };

  const send = async () => {
    try {
      if (!isConnected()) { addSystemMessage('Not connected'); return; }
      if (recipientId && recipientId.trim() !== '') {
        await sendPrivateMsg(recipientId.trim(), input);
      } else {
        await sendRoomMsg(roomId || 'lobby', input);
      }
      addMessage('me', input);
      setInput('');
    } catch (e) {
      console.error('send error', e);
      addSystemMessage('Send error (see console)');
    }
  };

  // encryption done inside ws-client; App delegates to that module

  const addMessage = (who, text, encryptedContent = null) => {
    setMessages((m) => [...m, { who, text, encryptedContent }]);
  };

  const addSystemMessage = (text) => addMessage('system', text);

  return (
    <div className="App">
      <header className="App-header">
        <h1>Encrypted Chat — (basic client)</h1>
        <div style={{ marginBottom: 8 }}>
            {!connected ? (
            <div style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
              <input placeholder="userId" onChange={(e)=> userIdRef.current = e.target.value} style={{ width: 120 }} />
              <button onClick={()=> connect(userIdRef.current)}>Connect</button>
            </div>
          ) : (
            <button onClick={disconnect}>Disconnect</button>
          )}
          <span style={{ marginLeft: 12 }}>
            {cryptoStatus === 'ready' ? (
              <em style={{ color: '#9c9' }}>Encryption ready</em>
            ) : cryptoStatus === 'loading' ? (
              <em style={{ color: '#c99' }}>Loading crypto...</em>
            ) : (
              <span style={{ color: '#f90' }}>
                Plain text mode (no encryption)
                <br />
                <small>Current protocol: {window.location.protocol} | Secure context: {window.isSecureContext ? 'Yes' : 'No'}</small>
              </span>
            )}
          </span>
        </div>

        <div className="chat-window" style={{ width: '100%', maxWidth: 720 }}>
          <div style={{ marginBottom: 8 }}>
            <label>
              <input type="checkbox" checked={showEncrypted} onChange={(e) => setShowEncrypted(e.target.checked)} />
              Show encrypted content
            </label>
          </div>
          <div style={{ minHeight: 200, border: '1px solid #444', padding: 8, background: '#111' }}>
            {messages.map((m, i) => (
              <div key={i} style={{ margin: '6px 0' }}>
                <strong style={{ color: m.who === 'me' ? '#6cf' : m.who === 'system' ? '#9c9' : '#ffd' }}>{m.who}:</strong>
                <span style={{ marginLeft: 8 }}>{showEncrypted && m.encryptedContent ? m.encryptedContent : m.text}</span>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message"
              style={{ flex: 1 }}
            />
            <input value={recipientId} onChange={(e)=> setRecipientId(e.target.value)} placeholder="recipientId (optional)" style={{ width: 180 }} />
            <button onClick={send}>Send</button>
          </div>

          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 12, color: '#aaa', marginBottom: 6 }}>Session key (base64):</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={exportKeyBase64} onChange={(e)=> setExportKeyBase64(e.target.value)} style={{ flex: 1 }} />
              <button onClick={async () => {
                try {
                  await importSessionKey(exportKeyBase64);
                  addSystemMessage('Imported session key (in memory)');
                } catch (e) {
                  console.error(e);
                  addSystemMessage('Failed to import key');
                }
              }}>Import</button>
              <button onClick={async () => {
                try {
                  const b64 = await exportSessionKey();
                  if (b64) {
                    setExportKeyBase64(b64);
                    addSystemMessage('Exported session key to the field');
                  } else {
                    addSystemMessage('No key to export');
                  }
                } catch (e) { addSystemMessage('no key'); }
              }}>Export</button>
              <button onClick={async () => {
                try {
                  const b64 = await rotateSessionKey();
                  setExportKeyBase64(b64);
                  addSystemMessage('Rotated session key');
                } catch (e) { addSystemMessage('rotate failed'); }
              }}>Rotate</button>
            </div>
            <div style={{ fontSize: 11, color: '#666', marginTop: 6 }}>Key is kept in memory; use Export to copy it elsewhere, Import to restore a key.</div>
          </div>
        </div>
      </header>
    </div>
  );
}

export default App;
