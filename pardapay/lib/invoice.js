// PardaPay invoice links + selective-disclosure receipts.
// Everything is client-side: the invoice travels inside the URL fragment
// (#i=...), which browsers never send to a server. No account, no database.

import { inspectPayAddress, payAddressFingerprint } from "./payaddress.js";

export const SUPPORTED_TOKENS = ["USDT", "USDC"]; // BNB Smart Chain, per AnomaPay V1 docs
export const CHAIN = "BNB Smart Chain";

const b64urlEncodeText = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = typeof btoa === "function" ? btoa(bin) : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const b64urlDecodeText = (str) => {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = typeof atob === "function"
    ? atob(padded)
    : Buffer.from(padded, "base64").toString("binary");
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

/** Validate raw form input. Returns { ok, errors, invoice }. */
export function buildInvoice(raw) {
  const errors = [];
  const vendor = String(raw.vendor || "").trim().slice(0, 60);
  const service = String(raw.service || "").trim().slice(0, 80);
  const memo = String(raw.memo || "").trim().slice(0, 140);
  const token = SUPPORTED_TOKENS.includes(raw.token) ? raw.token : null;
  const amount = Number(raw.amount);
  const due = String(raw.due || "").trim();
  const payAddress = String(raw.payAddress || "").trim();

  if (!vendor) errors.push("vendor name is required");
  if (!service) errors.push("service is required");
  if (!token) errors.push(`token must be one of ${SUPPORTED_TOKENS.join(", ")}`);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
    errors.push("amount must be a positive number up to 1,000,000");
  }
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) errors.push("due date must be YYYY-MM-DD");
  const addr = inspectPayAddress(payAddress);
  if (!addr.valid) errors.push(`Pay Address invalid: ${addr.errors.join("; ")}`);

  if (errors.length) return { ok: false, errors, invoice: null };
  return {
    ok: true,
    errors: [],
    invoice: {
      v: 1,
      vendor,
      service,
      memo,
      token,
      amount: Math.round(amount * 100) / 100,
      due,
      chain: CHAIN,
      payAddress,
      createdAt: new Date().toISOString(),
    },
  };
}

export function invoiceToFragment(invoice) {
  return `#i=${b64urlEncodeText(JSON.stringify(invoice))}`;
}

export function invoiceFromFragment(fragment) {
  const m = String(fragment || "").match(/#i=([A-Za-z0-9_-]+)/);
  if (!m) return { ok: false, errors: ["no invoice in link"], invoice: null };
  let parsed;
  try {
    parsed = JSON.parse(b64urlDecodeText(m[1]));
  } catch {
    return { ok: false, errors: ["invoice link is corrupted"], invoice: null };
  }
  // Re-validate everything from the link — never trust URL input blindly.
  return buildInvoice(parsed);
}

/**
 * What the world sees vs what stays private, for the payer screen.
 * Grounded in official docs: pool total is public; ownership inside the
 * shielded pool is private; deposit/withdraw edges are public.
 */
export function privacyPreview(invoice) {
  return {
    publicSees: [
      "That some amount entered / left the AnomaPay shielded pool (deposit & withdraw edges)",
      "The total balance of the shielded pool",
    ],
    publicCannotSee: [
      `That ${invoice.vendor} received ${invoice.amount} ${invoice.token}`,
      "Your balance inside the shielded pool",
      "Who you paid, or who paid you, inside the pool",
      `Your rate for “${invoice.service}”`,
    ],
    counterpartySees: [
      `${invoice.vendor} sees the payment and this invoice memo`,
      "You see your own full history — nobody else does",
    ],
  };
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(text).digest("hex");
}

/**
 * Selective-disclosure record (NOT proof of payment): the vendor picks which
 * fields a third party (family, accountant, auditor) may see. The SHA-256
 * hash of the FULL invoice makes later edits to the revealed terms
 * detectable IF the verifier also holds the original invoice. It is
 * self-issued: anyone can generate one without paying, so by itself it
 * proves neither that payment happened nor the amount paid. It only becomes
 * payment evidence when linked to a real AnomaPay proof/reference the
 * verifier can check independently (anomaProofRef).
 */
export async function buildReceipt(invoice, reveal, status = "requested", anomaProofRef = "") {
  const fullHash = await sha256Hex(JSON.stringify(invoice));
  const shown = {};
  if (reveal.vendor) shown.vendor = invoice.vendor;
  if (reveal.service) shown.service = invoice.service;
  if (reveal.amount) shown.amount = `${invoice.amount} ${invoice.token}`;
  if (reveal.due && invoice.due) shown.due = invoice.due;
  if (reveal.memo && invoice.memo) shown.memo = invoice.memo;
  shown.chain = invoice.chain;
  shown.payAddressFingerprint = payAddressFingerprint(invoice.payAddress);
  shown.status = status;
  shown.issuedAt = new Date().toISOString();
  const proofRef = String(anomaProofRef || "").trim().slice(0, 200);
  return {
    type: "pardapay-selective-receipt",
    version: 2,
    proofLevel: proofRef ? "self-issued-record-linked-to-anomapay-proof" : "self-issued-record-only",
    provesPayment: false,
    anomaProofRef: proofRef || null,
    shown,
    hiddenFieldCount: ["vendor", "service", "amount", "due", "memo"]
      .filter((k) => !reveal[k]).length,
    fullInvoiceSha256: fullHash,
    note:
      "Self-issued, tamper-evident record of the invoice terms only. The hash detects edits " +
      "against the original invoice; it does NOT prove payment happened or the amount paid. " +
      (proofRef
        ? "Payment evidence is the linked AnomaPay proof/reference — verify it independently in AnomaPay; PardaPay did not verify it."
        : "No AnomaPay proof is linked, so treat this as a request record, not a paid receipt."),
  };
}

export async function verifyReceipt(receipt, invoice) {
  if (!receipt || receipt.type !== "pardapay-selective-receipt") return false;
  return receipt.fullInvoiceSha256 === (await sha256Hex(JSON.stringify(invoice)));
}
