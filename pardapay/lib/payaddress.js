// PardaPay — AnomaPay Pay Address validation, implemented from the official
// specification (docs.anoma.net/key-management, accessed 2026-12-31):
//   135 bytes = authority pubkey 33 + discovery pubkey 33 + encryption pubkey 33
//             + nullifier key commitment 32 + CRC32 checksum 4
//   CRC32 covers the first 131 bytes. It catches transcription errors only;
//   it is NOT cryptographic security (per official docs).
// Encoding: docs describe Base64URL (180 chars); the published SDK 2.0.1
// uses Base58 (~184 chars). We accept and verify BOTH encodings.

export const PAY_ADDRESS_BYTE_LENGTH = 135;

const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const B58_INDEX = new Map([...B58_ALPHABET].map((c, i) => [c, i]));

// --- CRC32 (IEEE 802.3, reflected) ---
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// --- Base58 decode ---
export function base58Decode(str) {
  if (typeof str !== "string" || str.length === 0) return null;
  let zeros = 0;
  while (zeros < str.length && str[zeros] === "1") zeros++;
  const bytes = [0];
  for (const ch of str) {
    const val = B58_INDEX.get(ch);
    if (val === undefined) return null;
    let carry = val;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  const out = new Uint8Array(zeros + bytes.length);
  for (let i = 0; i < bytes.length; i++) out[zeros + i] = bytes[bytes.length - 1 - i];
  // Trim the placeholder zero when the value itself is not zero.
  return zeros === 0 && out[0] === 0 && out.length > 1 ? out.slice(1) : out;
}

export function base58Encode(bytes) {
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  const digits = [0];
  for (const b of bytes) {
    let carry = b;
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i] << 8;
      digits[i] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let out = "1".repeat(zeros);
  for (let i = digits.length - 1; i >= 0; i--) out += B58_ALPHABET[digits[i]];
  return out;
}

// --- Base64URL decode ---
export function base64UrlDecode(str) {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(str)) return null;
  try {
    const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const bin = typeof atob === "function"
      ? atob(padded)
      : Buffer.from(padded, "base64").toString("binary");
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

export function base64UrlEncode(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = typeof btoa === "function"
    ? btoa(bin)
    : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");

/**
 * Validate + decode an AnomaPay Pay Address.
 * Returns { valid, encoding, fields?, errors[] } — never throws.
 * A compressed secp256k1 public key starts with 0x02 or 0x03; we check that
 * shape for the three public keys as an extra transcription guard.
 */
export function inspectPayAddress(input) {
  const errors = [];
  if (typeof input !== "string" || input.trim().length === 0) {
    return { valid: false, encoding: null, errors: ["empty"] };
  }
  const str = input.trim();

  const candidates = [
    { encoding: "base58", bytes: base58Decode(str) },
    { encoding: "base64url", bytes: base64UrlDecode(str) },
  ];

  for (const { encoding, bytes } of candidates) {
    if (!bytes || bytes.length !== PAY_ADDRESS_BYTE_LENGTH) continue;
    const body = bytes.slice(0, 131);
    const stored = bytes.slice(131, 135);
    const storedLe = (stored[0] | (stored[1] << 8) | (stored[2] << 16) | (stored[3] << 24)) >>> 0;
    const storedBe = ((stored[0] << 24) | (stored[1] << 16) | (stored[2] << 8) | stored[3]) >>> 0;
    const computed = crc32(body);
    const checksumByteOrder = computed === storedLe ? "little-endian"
      : computed === storedBe ? "big-endian" : null;
    if (!checksumByteOrder) {
      errors.push(`${encoding}: CRC32 checksum mismatch — address was copied wrong or tampered`);
      continue;
    }
    const fields = {
      authorityPublicKey: toHex(bytes.slice(0, 33)),
      discoveryPublicKey: toHex(bytes.slice(33, 66)),
      encryptionPublicKey: toHex(bytes.slice(66, 99)),
      nullifierKeyCommitment: toHex(bytes.slice(99, 131)),
      checksum: toHex(stored),
      checksumByteOrder,
    };
    const keyShapeOk = [0, 33, 66].every((o) => bytes[o] === 0x02 || bytes[o] === 0x03);
    if (!keyShapeOk) {
      errors.push(`${encoding}: public-key prefix is not a compressed secp256k1 key (02/03)`);
      continue;
    }
    return { valid: true, encoding, byteLength: bytes.length, fields, errors: [] };
  }

  if (errors.length === 0) {
    errors.push(
      `not a 135-byte Pay Address in Base58 or Base64URL (got ${str.length} characters)`,
    );
  }
  return { valid: false, encoding: null, errors };
}

export const isValidPayAddress = (input) => inspectPayAddress(input).valid;

/** Short human fingerprint for confirming an address out-of-band. */
export function payAddressFingerprint(input) {
  const str = String(input || "").trim();
  if (str.length < 12) return str;
  return `${str.slice(0, 6)}…${str.slice(-6)}`;
}
