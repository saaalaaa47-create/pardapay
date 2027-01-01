// Password-encrypted keyring backup.
// Plaintext keyring JSON must never be downloaded: anyone holding that file
// controls the Pay Address. We encrypt in-browser with AES-256-GCM, key from
// PBKDF2-SHA256 (210k iterations, random 16-byte salt, random 12-byte IV).
// The password never leaves the device. Password lost = backup useless;
// nobody, including PardaPay, can recover it.

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 210000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptKeyringBackup(keyringJson, password) {
  if (!password || password.length < 10) {
    throw new Error("backup password must be at least 10 characters");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(keyringJson));
  return JSON.stringify({
    type: "pardapay-keyring-backup-encrypted",
    version: 1,
    kdf: "PBKDF2-SHA256",
    iterations: 210000,
    cipher: "AES-256-GCM",
    salt: b64(salt),
    iv: b64(iv),
    ciphertext: b64(cipher),
    warning:
      "Password-encrypted private keyring. Anyone with this file AND the password controls the Pay Address. " +
      "Store offline, never share, never upload. Password lost = backup cannot be opened by anyone.",
  }, null, 2);
}

export async function decryptKeyringBackup(backupJson, password) {
  const b = JSON.parse(backupJson);
  if (b.type !== "pardapay-keyring-backup-encrypted") throw new Error("not an encrypted PardaPay keyring backup");
  const key = await deriveKey(password, unb64(b.salt));
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unb64(b.iv) }, key, unb64(b.ciphertext),
  );
  return dec.decode(plain);
}
