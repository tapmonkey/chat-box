let sodium = null;

// 异步初始化 libsodium，返回已准备好的 sodium 对象
export async function initSodium() {
  if (sodium) return sodium;
  const lib = await import('libsodium-wrappers');
  await lib.ready;
  sodium = lib;
  return sodium;
}

export const generateKeyPair = () => {
  if (!sodium) throw new Error('sodium not initialized: call initSodium() first');
  const keyPair = sodium.crypto_box_keypair();
  return {
    publicKey: sodium.to_base64(keyPair.publicKey),
    secretKey: sodium.to_base64(keyPair.privateKey) // 仅本地存储
  };
};

export const encryptSymmetricKey = (symKey, recipientPk) => {
  if (!sodium) throw new Error('sodium not initialized');
  const keyUint8 = typeof symKey === 'string' ? sodium.from_base64(symKey) : symKey;
  const pk = typeof recipientPk === 'string' ? sodium.from_base64(recipientPk) : recipientPk;
  const encrypted = sodium.crypto_box_seal(keyUint8, pk);
  return sodium.to_base64(encrypted);
};

export const decryptSymmetricKey = (encryptedSymKey, secretKey) => {
  if (!sodium) throw new Error('sodium not initialized');
  const sk = typeof secretKey === 'string' ? sodium.from_base64(secretKey) : secretKey;
  const pk = sodium.crypto_box_publickey_from_secretkey(sk);
  const decrypted = sodium.crypto_box_seal_open(
    typeof encryptedSymKey === 'string' ? sodium.from_base64(encryptedSymKey) : encryptedSymKey,
    pk,
    sk
  );
  return decrypted; // Uint8Array
};

export const generateSymmetricKey = () => {
  if (!sodium) throw new Error('sodium not initialized');
  return sodium.randombytes_buf(sodium.crypto_secretbox_KEYBYTES);
};

export const encryptMessage = (message, symKey) => {
  if (!sodium) throw new Error('sodium not initialized');
  const key = typeof symKey === 'string' ? sodium.from_base64(symKey) : symKey;
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const msgUint8 = new TextEncoder().encode(message);
  const ciphertext = sodium.crypto_secretbox_easy(msgUint8, nonce, key);
  const combined = new Uint8Array(nonce.length + ciphertext.length);
  combined.set(nonce);
  combined.set(ciphertext, nonce.length);
  return sodium.to_base64(combined);
};

export const decryptMessage = (encrypted, symKey) => {
  if (!sodium) throw new Error('sodium not initialized');
  const key = typeof symKey === 'string' ? sodium.from_base64(symKey) : symKey;
  const data = typeof encrypted === 'string' ? sodium.from_base64(encrypted) : encrypted;
  const nonce = data.slice(0, sodium.crypto_secretbox_NONCEBYTES);
  const ciphertext = data.slice(sodium.crypto_secretbox_NONCEBYTES);
  const plain = sodium.crypto_secretbox_open_easy(ciphertext, nonce, key);
  return new TextDecoder().decode(plain);
};

export const encodeKey = (keyUint8) => {
  if (!sodium) throw new Error('sodium not initialized');
  return sodium.to_base64(keyUint8);
};

export const decodeKey = (keyBase64) => {
  if (!sodium) throw new Error('sodium not initialized');
  return sodium.from_base64(keyBase64);
};
