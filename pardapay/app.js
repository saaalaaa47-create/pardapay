import { inspectPayAddress, payAddressFingerprint } from "./lib/payaddress.js";
import {
  buildInvoice, invoiceToFragment, invoiceFromFragment,
  privacyPreview, buildReceipt,
} from "./lib/invoice.js";

const $ = (s) => document.querySelector(s);

// ---------- Hindi / English ----------
const HI = {
  navCreate: "Request banao", navCheck: "Address check", navHow: "Privacy kaise kaam karti hai",
  heroTitle: "Rate private.<br>Payment pakka.",
  heroLede: "Wedding vendor, freelancer aur local dukaan: aisi payment request bhejo jiska amount sirf tum aur customer dekhe. Chain dekhne wale competitor ko tumhara rate kabhi nahi milega.",
  heroCta: "Private request banao", heroApp: "AnomaPay kholo",
  trust1: "Yahan koi account nahi", trust2: "Invoice link me hai, server par nahi",
  trust3: "Pay Address checksum verified", trust4: "Hindi + English",
  payerEyebrow: "Private payment request", publicSees: "Public chain dekhti hai",
  publicCannot: "Public nahi dekh sakti",
  payerHonest: "Settlement AnomaPay ke andar hota hai. PardaPay tumhara paisa ya key kabhi nahi rakhta, aur is page par koi fake transaction nahi dikhta.",
  copyAddr: "Pay Address copy karo", payInApp: "AnomaPay me pay karo",
  createTitle: "Private payment request banao",
  createSub: "Apna AnomaPay Pay Address (anomapay.app se) paste karo, amount set karo, link WhatsApp par bhejo.",
  fVendor: "Tumhare business ka naam", fService: "Service", fAmount: "Amount",
  fToken: "Token (BNB Smart Chain)", fDue: "Due date (optional)",
  fMemo: "Memo (sirf customer dekhega)", fAddress: "Tumhara AnomaPay Pay Address",
  makeLink: "Private link banao", yourLink: "Tumhara private request link",
  copyLink: "Link copy karo", shareWa: "WhatsApp par bhejo", preview: "Payer view dekho",
  receiptTitle: "Selective-disclosure receipt",
  receiptSub: "Ghar wale ya accountant puche “kitna mila?” — sirf utna dikhao jitna tum chaho. File me full invoice ka SHA-256 hash hai, badlav pakda jayega.",
  rVendor: "Business naam", rService: "Service", rAmount: "Amount", rDue: "Due date", rMemo: "Memo",
  dlReceipt: "Receipt download (JSON)",
  checkTitle: "Pay karne se pehle Pay Address check karo",
  checkSub: "Ek galat character paisa kahin ka kahin bhej sakta hai. Hum official AnomaPay spec ka 135-byte structure aur CRC32 checksum browser me verify karte hain.",
  checkLabel: "Pay Address", checkBtn: "Checksum verify karo",
  howTitle: "Privacy asal me kaise kaam karti hai",
  s1t: "Deposit (public kinara).", s1: "USDT AnomaPay me dalna BNB Chain par dikhta hai, jaise bank me ghusna.",
  s2t: "Shielded beech (private).", s2: "Shielded pool ke andar kisne kisko kitna diya, sirf dono party dekhte hain. Pool ka total public hai, andar kis ka kitna hai woh nahi.",
  s3t: "Withdraw (public kinara).", s3: "Normal wallet me paisa nikalna phir dikhta hai. PardaPay ye saaf bolta hai — “100% invisible” wala jhooth nahi.",
  createAddr: "Pay Address nahi hai? Yahi banao (official SDK)",
  dlKeyring: "Keyring backup download (private!)",
  keyringWarn: "Tumhara Pay Address is browser me official AnomaPay SDK se bana hai. Keyring backup download karke secret aur safe rakho — jiske paas woh file hai, address usi ka hai, aur koi (hum bhi nahi) use recover nahi kar sakta. Settlement ab bhi AnomaPay app me hota hai.",
  scopeHonest: "Sach ye hai: PardaPay request + receipt layer hai. Asli shielded settlement AnomaPay me chalta hai (BNB Smart Chain par live). Page ke andar Pay Address official SDK se banta hai, browser me hi, key device se bahar nahi jati. Is page par paisa move nahi hota, transaction hash kabhi fake nahi banta.",
  footNote: "Independent project. Anoma ya BNB Chain se affiliated nahi. AI-assisted build, disclosed.",
};
const EN = {};
document.querySelectorAll("[data-i18n]").forEach((el) => { EN[el.dataset.i18n] = el.innerHTML; });
let lang = "en";
$("#langToggle").addEventListener("click", () => {
  lang = lang === "en" ? "hi" : "en";
  const dict = lang === "hi" ? HI : EN;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    if (dict[el.dataset.i18n]) el.innerHTML = dict[el.dataset.i18n];
  });
  $("#langToggle").textContent = lang === "hi" ? "English" : "हिंदी";
  document.documentElement.lang = lang === "hi" ? "hi" : "en";
});

// ---------- Live address status in the form ----------
const addrInput = document.querySelector('[name="payAddress"]');
const addrStatus = $("#addressStatus");
addrInput.addEventListener("input", () => {
  const v = addrInput.value.trim();
  if (!v) { addrStatus.textContent = ""; addrStatus.className = "status"; return; }
  const r = inspectPayAddress(v);
  addrStatus.className = `status ${r.valid ? "ok" : "bad"}`;
  addrStatus.textContent = r.valid
    ? `✓ Valid Pay Address (${r.encoding}, 135 bytes, checksum ok) · ${payAddressFingerprint(v)}`
    : `✗ ${r.errors.join("; ")}`;
});

// ---------- Create Pay Address in-page (official SDK, lazy-loaded) ----------
let keyringBackupJson = null;
$("#createPayAddress").addEventListener("click", async () => {
  const btn = $("#createPayAddress");
  btn.disabled = true;
  btn.textContent = "Creating… (SDK + WASM loading)";
  try {
    const { createPayAddressInBrowser } = await import("./lib/sdk-adapter.js");
    const { payAddress, keyringBackupJson: backup } = await createPayAddressInBrowser();
    keyringBackupJson = backup;
    addrInput.value = payAddress;
    addrInput.dispatchEvent(new Event("input"));
    $("#downloadKeyring").hidden = false;
    $("#keyringWarn").hidden = false;
    btn.textContent = "✓ Pay Address created in your browser";
  } catch (err) {
    btn.disabled = false;
    btn.textContent = lang === "hi" ? HI.createAddr : EN.createAddr;
    addrStatus.className = "status bad";
    addrStatus.textContent = `✗ SDK load failed (${err.message}). Paste your Pay Address from anomapay.app instead.`;
  }
});
$("#downloadKeyring").addEventListener("click", () => {
  if (!keyringBackupJson) return;
  const blob = new Blob([keyringBackupJson], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "pardapay-keyring-backup-PRIVATE.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

// ---------- Create invoice link ----------
let currentInvoice = null;
$("#invoiceForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const { ok, errors, invoice } = buildInvoice(Object.fromEntries(fd));
  const errBox = $("#formErrors");
  if (!ok) {
    errBox.textContent = errors.map((x) => `• ${x}`).join("\n");
    $("#linkOut").hidden = true;
    return;
  }
  errBox.textContent = "";
  currentInvoice = invoice;
  const link = `${location.origin}${location.pathname}${invoiceToFragment(invoice)}`;
  $("#invoiceLink").value = link;
  $("#previewLink").href = link;
  const msg = `Namaste! ${invoice.vendor} — ${invoice.service}: ${invoice.amount} ${invoice.token} (BNB Chain, private payment). Request link: ${link}`;
  $("#whatsappShare").href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  $("#linkOut").hidden = false;
  $("#linkOut").scrollIntoView({ behavior: "smooth", block: "nearest" });
});

$("#copyLink").addEventListener("click", async () => {
  await navigator.clipboard.writeText($("#invoiceLink").value);
  $("#copyLink").textContent = "✓ Copied";
  setTimeout(() => { $("#copyLink").textContent = lang === "hi" ? HI.copyLink : EN.copyLink; }, 1600);
});

$("#downloadReceipt").addEventListener("click", async () => {
  if (!currentInvoice) return;
  const receipt = await buildReceipt(currentInvoice, {
    vendor: $("#revVendor").checked, service: $("#revService").checked,
    amount: $("#revAmount").checked, due: $("#revDue").checked, memo: $("#revMemo").checked,
  });
  const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "pardapay-receipt.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

// ---------- Address checker ----------
$("#checkBtn").addEventListener("click", () => {
  const v = $("#checkInput").value.trim();
  const r = inspectPayAddress(v);
  const out = $("#checkOut");
  if (!r.valid) {
    out.innerHTML = `<span class="bad">✗ Invalid</span>\n${r.errors.join("\n")}`;
    return;
  }
  out.innerHTML =
    `<span class="ok">✓ Valid Pay Address</span> (${r.encoding}, ${r.byteLength} bytes, CRC32 ${r.fields.checksumByteOrder})\n` +
    `Fingerprint: ${payAddressFingerprint(v)}\n` +
    `Authority key:  ${r.fields.authorityPublicKey}\n` +
    `Discovery key:  ${r.fields.discoveryPublicKey}\n` +
    `Encryption key: ${r.fields.encryptionPublicKey}\n` +
    `Nullifier commitment: ${r.fields.nullifierKeyCommitment}`;
});

// ---------- Payer view from URL fragment ----------
function renderPayer() {
  if (!location.hash.startsWith("#i=")) return;
  const { ok, invoice, errors } = invoiceFromFragment(location.hash);
  const box = $("#payer");
  box.hidden = false;
  if (!ok) {
    $("#payerTitle").textContent = "This request link is broken";
    $("#payerAmount").textContent = "";
    $("#payerMeta").innerHTML = `<dt>Error</dt><dd>${errors.join("; ")}</dd>`;
    return;
  }
  $("#payerTitle").textContent = `${invoice.vendor} · ${invoice.service}`;
  $("#payerAmount").textContent = `${invoice.amount} ${invoice.token}`;
  $("#payerMeta").innerHTML = [
    ["Chain", invoice.chain],
    invoice.due ? ["Due", invoice.due] : null,
    invoice.memo ? ["Memo", invoice.memo] : null,
    ["Pay Address", payAddressFingerprint(invoice.payAddress)],
  ].filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
  const p = privacyPreview(invoice);
  $("#publicSees").innerHTML = p.publicSees.map((s) => `<li>${s}</li>`).join("");
  $("#publicCannot").innerHTML = p.publicCannotSee.map((s) => `<li>${s}</li>`).join("");
  $("#payerFingerprint").textContent =
    `Checksum verified in your browser · ${payAddressFingerprint(invoice.payAddress)}`;
  $("#copyPayAddress").addEventListener("click", async () => {
    await navigator.clipboard.writeText(invoice.payAddress);
    $("#copyPayAddress").textContent = "✓ Copied";
  });
  box.scrollIntoView({ behavior: "smooth" });
}
renderPayer();
window.addEventListener("hashchange", renderPayer);
