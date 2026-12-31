// PardaPay SDK tests — run: node test-sdk.mjs
// Executes the official @anomaorg/anoma-app-sdk@2.0.1 (approved by Neyoo
// 2026-12-31 after the execution-risk warning). No funds, no network calls
// to Anoma backends, no fake tx: keyring creation is local cryptography.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { inspectPayAddress, isValidPayAddress } from "./lib/payaddress.js";

// Node's fetch cannot read file:// URLs; the SDK's WASM init fetches its
// .wasm that way under Node (in a browser it is a normal http fetch).
const origFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input?.url ?? String(input);
  if (url.startsWith("file:")) {
    const buf = await readFile(fileURLToPath(url));
    return new Response(buf, { headers: { "content-type": "application/wasm" } });
  }
  return origFetch(input, init);
};

let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`); };

const sdk = await import("@anomaorg/anoma-app-sdk");
await sdk.initSdk();
t("SDK initSdk (WASM) loads", () => assert.equal(sdk.PAY_ADDRESS_BYTE_LENGTH, 135));

const keyring = sdk.createUserKeyring();
const payAddress = sdk.getPayAddressFromKeyring(keyring);
t("SDK creates a real keyring + Pay Address", () => {
  assert.equal(typeof payAddress, "string");
  assert.ok(payAddress.length > 150, `len ${payAddress.length}`);
});

t("SDK validates its own address, rejects garbage", () => {
  assert.equal(sdk.isValidPayAddress(payAddress), true);
  assert.equal(sdk.isValidPayAddress("hello"), false);
});

t("PardaPay validator agrees with SDK-generated address", () => {
  const r = inspectPayAddress(payAddress);
  assert.equal(r.valid, true, r.errors.join());
  assert.equal(r.byteLength, 135);
  assert.equal(isValidPayAddress(payAddress), true);
});

t("keyring backup JSON round-trips to the same Pay Address", () => {
  const json = sdk.toUserKeyringJson(keyring);
  assert.ok(json.authorityKeyPair && json.nullifierKeyPair);
  const restored = sdk.fromUserKeyringJson(json);
  assert.equal(sdk.getPayAddressFromKeyring(restored), payAddress);
});

t("two keyrings give different Pay Addresses", () => {
  const other = sdk.getPayAddressFromKeyring(sdk.createUserKeyring());
  assert.notEqual(other, payAddress);
});

// The exact bundle the browser loads must also work.
const bundle = await import("./vendor/sdk/bundle.js");
await bundle.initSdk();
t("browser bundle (vendor/sdk/bundle.js) creates valid address", () => {
  const addr = bundle.getPayAddressFromKeyring(bundle.createUserKeyring());
  assert.equal(bundle.isValidPayAddress(addr), true);
  assert.equal(inspectPayAddress(addr).valid, true);
});

console.log(`\nALL ${passed} SDK TESTS PASS`);
