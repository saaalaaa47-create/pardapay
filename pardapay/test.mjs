// PardaPay tests — run: node test.mjs
import assert from "node:assert/strict";
import {
  crc32, base58Encode, base58Decode, base64UrlEncode,
  inspectPayAddress, isValidPayAddress, payAddressFingerprint,
} from "./lib/payaddress.js";
import {
  buildInvoice, invoiceToFragment, invoiceFromFragment,
  privacyPreview, buildReceipt, verifyReceipt,
} from "./lib/invoice.js";
import { encryptKeyringBackup, decryptKeyringBackup } from "./lib/keyring-backup.js";

let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`); };
const ta = async (name, fn) => { await fn(); passed++; console.log(`ok - ${name}`); };

// CRC32 known vector: "123456789" -> 0xCBF43926
t("crc32 known vector", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

// Build a spec-shaped fixture: 33+33+33+32 body + CRC32 (little-endian).
function fixtureAddress(encoding = "base58") {
  const body = new Uint8Array(131);
  for (let i = 0; i < 131; i++) body[i] = (i * 7 + 11) & 0xff;
  body[0] = 0x02; body[33] = 0x03; body[66] = 0x02;
  const crc = crc32(body);
  const full = new Uint8Array(135);
  full.set(body);
  full[131] = crc & 0xff; full[132] = (crc >> 8) & 0xff;
  full[133] = (crc >> 16) & 0xff; full[134] = (crc >> 24) & 0xff;
  return encoding === "base58" ? base58Encode(full) : base64UrlEncode(full);
}

const addr58 = fixtureAddress("base58");
const addr64 = fixtureAddress("base64url");

t("base58 fixture validates with fields", () => {
  const r = inspectPayAddress(addr58);
  assert.equal(r.valid, true, r.errors.join());
  assert.equal(r.encoding, "base58");
  assert.equal(r.byteLength, 135);
  assert.equal(r.fields.authorityPublicKey.length, 66);
  assert.equal(r.fields.nullifierKeyCommitment.length, 64);
});

t("base64url fixture validates (180 chars)", () => {
  assert.equal(addr64.length, 180);
  const r = inspectPayAddress(addr64);
  assert.equal(r.valid, true, r.errors.join());
  assert.equal(r.encoding, "base64url");
});

t("one flipped character is rejected (checksum)", () => {
  const bad = addr58.slice(0, 20) + (addr58[20] === "A" ? "B" : "A") + addr58.slice(21);
  assert.equal(isValidPayAddress(bad), false);
});

t("garbage / empty / EVM address rejected", () => {
  assert.equal(isValidPayAddress(""), false);
  assert.equal(isValidPayAddress("hello"), false);
  assert.equal(isValidPayAddress("0x1111111111111111111111111111111111111111"), false);
});

t("base58 round-trip", () => {
  const bytes = Uint8Array.from({ length: 135 }, (_, i) => (i * 31) & 0xff);
  assert.deepEqual(base58Decode(base58Encode(bytes)), bytes);
});

t("fingerprint", () => {
  assert.equal(payAddressFingerprint(addr58), `${addr58.slice(0, 6)}…${addr58.slice(-6)}`);
});

const raw = {
  vendor: "Phritul Films", service: "Wedding film advance",
  memo: "50% advance, balance on delivery", token: "USDT",
  amount: "250", due: "2027-01-20", payAddress: addr58,
};

t("invoice builds and round-trips through URL fragment", () => {
  const { ok, invoice, errors } = buildInvoice(raw);
  assert.equal(ok, true, errors.join());
  const back = invoiceFromFragment(invoiceToFragment(invoice));
  assert.equal(back.ok, true, back.errors.join());
  assert.equal(back.invoice.vendor, "Phritul Films");
  assert.equal(back.invoice.amount, 250);
  assert.equal(back.invoice.chain, "BNB Smart Chain");
});

t("invoice rejects bad amount/token/address", () => {
  assert.equal(buildInvoice({ ...raw, amount: -5 }).ok, false);
  assert.equal(buildInvoice({ ...raw, token: "DOGE" }).ok, false);
  assert.equal(buildInvoice({ ...raw, payAddress: "nope" }).ok, false);
  assert.equal(invoiceFromFragment("#i=%%%").ok, false);
});

t("privacy preview names the rate as private", () => {
  const { invoice } = buildInvoice(raw);
  const p = privacyPreview(invoice);
  assert.ok(p.publicCannotSee.some((s) => s.includes("Wedding film advance")));
  assert.ok(p.publicSees.length >= 2);
});

await ta("selective receipt hides unrevealed fields and verifies", async () => {
  const { invoice } = buildInvoice(raw);
  const receipt = await buildReceipt(invoice, { vendor: true, service: false, amount: false, due: true, memo: false });
  assert.equal(receipt.shown.vendor, "Phritul Films");
  assert.equal(receipt.shown.amount, undefined);
  assert.equal(receipt.hiddenFieldCount, 3);
  assert.equal(await verifyReceipt(receipt, invoice), true);
  assert.equal(await verifyReceipt(receipt, { ...invoice, amount: 999 }), false);
});

await ta("receipt is self-issued record, never payment proof by itself", async () => {
  const { invoice } = buildInvoice(raw);
  const r = await buildReceipt(invoice, { vendor: true, service: true, amount: false, due: true, memo: false });
  assert.equal(r.provesPayment, false);
  assert.equal(r.proofLevel, "self-issued-record-only");
  assert.equal(r.anomaProofRef, null);
  assert.ok(r.note.includes("does NOT prove payment"));
  const linked = await buildReceipt(invoice, { vendor: true }, "paid-claimed-linked-proof", "anoma-proof-xyz");
  assert.equal(linked.provesPayment, false);
  assert.equal(linked.proofLevel, "self-issued-record-linked-to-anomapay-proof");
  assert.equal(linked.anomaProofRef, "anoma-proof-xyz");
});

await ta("keyring backup is password-encrypted, wrong password fails", async () => {
  const secret = JSON.stringify({ privateKey: "DO-NOT-LEAK" });
  const enc = await encryptKeyringBackup(secret, "correct horse battery");
  assert.ok(!enc.includes("DO-NOT-LEAK"));
  assert.equal(await decryptKeyringBackup(enc, "correct horse battery"), secret);
  await assert.rejects(() => decryptKeyringBackup(enc, "wrong password!!"));
  await assert.rejects(() => encryptKeyringBackup(secret, "short"));
});

console.log(`\nALL ${passed} TESTS PASS`);
