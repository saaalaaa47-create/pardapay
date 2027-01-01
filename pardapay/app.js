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
  trust1: "Yahan koi account nahi", trust2: "Invoice link me hai, server par nahi — link jiske paas, woh padh sakta hai",
  trust3: "Pay Address checksum verified", trust4: "Hindi + English",
  payerEyebrow: "Private payment request", publicSees: "Public chain dekhti hai",
  publicCannot: "Public nahi dekh sakti",
  payerHonest: "Settlement AnomaPay ke andar hota hai. PardaPay tumhara paisa ya key kabhi nahi rakhta, aur is page par koi fake transaction nahi dikhta.",
  copyAddr: "Pay Address copy karo", payInApp: "AnomaPay me pay karo",
  createTitle: "Private payment request banao",
  createSub: "Apna AnomaPay Pay Address (anomapay.app se) paste karo, amount set karo, link WhatsApp par bhejo.",
  fVendor: "Tumhare business ka naam", fService: "Service", fAmount: "Amount",
  fToken: "Token (BNB Smart Chain)", fDue: "Due date (optional)",
  fMemo: "Memo (link jiske paas hai woh dekhega)", fAddress: "Tumhara AnomaPay Pay Address",
  makeLink: "Private link banao", yourLink: "Tumhara private request link",
  copyLink: "Link copy karo", shareWa: "WhatsApp par bhejo", preview: "Payer view dekho",
  receiptTitle: "Selective-disclosure record — payment ka proof nahi",
  receiptSub: "Ghar wale ya accountant puche “kitna mila?” — sirf utna dikhao jitna tum chaho. Sach ye hai: ye record self-issued hai. SHA-256 hash invoice terms me badlav pakadta hai, lekin ye prove nahi karta ki payment hua ya kitna hua — bina pay kiye bhi koi bana sakta hai. Payment ka saboot tabhi banta hai jab neeche asli AnomaPay proof/reference link karo jo dusra banda AnomaPay me verify kar sake.",
  rVendor: "Business naam", rService: "Service", rAmount: "Amount", rDue: "Due date", rMemo: "Memo",
  dlReceipt: "Record download (JSON)",
  checkTitle: "Pay karne se pehle Pay Address check karo",
  checkSub: "Ek galat character paisa kahin ka kahin bhej sakta hai. Hum official AnomaPay spec ka 135-byte structure aur CRC32 checksum browser me verify karte hain. Ye sirf typing galti pakadta hai: attacker ka valid address bhi pass hoga, isliye fingerprint hamesha vendor se us chat ke bahar confirm karo jisme address aaya.",
  checkLabel: "Pay Address", checkBtn: "Checksum verify karo",
  howTitle: "Privacy asal me kaise kaam karti hai",
  s1t: "Deposit (public kinara).", s1: "USDT AnomaPay me dalna BNB Chain par dikhta hai, jaise bank me ghusna.",
  s2t: "Shielded beech (private).", s2: "Shielded pool ke andar kisne kisko kitna diya, sirf dono party dekhte hain. Pool ka total public hai, andar kis ka kitna hai woh nahi.",
  s3t: "Withdraw (public kinara).", s3: "Normal wallet me paisa nikalna phir dikhta hai. PardaPay ye saaf bolta hai — “100% invisible” wala jhooth nahi.",
  createAddr: "Pay Address nahi hai? Yahi banao (official SDK)",
  dlKeyring: "Encrypted keyring backup download karo",
  keyringWarn: "Tumhara Pay Address is browser me official AnomaPay SDK se bana hai. Backup download se pehle password-encrypted (AES-256-GCM) hota hai — plaintext kabhi save nahi hota. Jiske paas file AUR password hai, address usi ka hai. Offline rakho, share/upload kabhi mat karo, password yaad rakho: dono me se ek khoya to koi (hum bhi nahi) paisa recover nahi kar sakta. Settlement ab bhi AnomaPay app me hota hai.",
  scopeHonest: "Sach ye hai: PardaPay request + record layer hai. Asli shielded settlement AnomaPay me chalta hai (BNB Smart Chain par live). Page ke andar Pay Address official SDK se banta hai, browser me hi, key device se bahar nahi jati. Is page par paisa move nahi hota, transaction hash kabhi fake nahi banta.",
  footNote: "Independent project. Anoma ya BNB Chain se affiliated nahi. AI-assisted build, disclosed.",
  addrSubWarn: "⚠ Checksum matlab identity nahi. Checksum typing galti pakadta hai, lekin attacker ka apna valid Pay Address bhi pass ho jayega. Pay karne se pehle neeche wala fingerprint vendor se us number/channel par confirm karo jispar pehle se bharosa hai (call karo) — usi chat me aaye fingerprint par bharosa mat karo jisme link aaya.",
  confirmFp: "Maine ye fingerprint vendor se is link/chat ke bahar confirm kiya hai",
  h1: "Neeche wala Pay Address copy karo.",
  h2: "AnomaPay kholo aur wahan paste karo. AnomaPay me dala amount aur token hi final hai — ye page paisa move ya confirm nahi kar sakta.",
  h3: "AnomaPay me confirm karne se pehle fingerprint, amount aur token phir check karo. Is page se kuch alag dikhe to RUKO aur vendor ko call karo.",
  h4: "Pay karne ke baad vendor se AnomaPay ke andar receipt confirm karwao. Sirf PardaPay record payment ka proof nahi hai.",
  keyringPw: "Backup password (kam se kam 10 character — yaad rakhna padega)",
  linkWarn: "⚠ Is link ko cash note samjho. Invoice URL fragment me hai, browser use server ko nahi bhejta — lekin jiske paas link hai (forward chat, browser history, screenshot) woh amount, memo aur Pay Address padh sakta hai. Static link expire ya revoke nahi hota; naya link banane se ye wala cancel nahi hota. Sirf apne customer ko bhejo, aur apna fingerprint use alag se batao (call / known number) taaki woh confirm kare address sach me tumhara hai.",
  proofRef: "AnomaPay proof / reference (optional — payment ke baad paste karo)",
  wfTitle: "Vendor workflow (sirf address kyun nahi?)",
  wf1: "Rate private quote karo: amount, service, due date aur memo ek WhatsApp-ready link me — khaali Pay Address me ye kuch nahi hota.",
  wf2: "Customer yahan checksum check karta hai, phir tumhara fingerprint known number par confirm karta hai — typing galti aur address badli alag risk hain, alag handle hote hain.",
  wf3: "Settlement AnomaPay me rehta hai (shielded beech); deposit/withdraw kinare public hain aur hum saaf bolte hain.",
  wf4: "Baad me ghar walo/accountant ko amount chhupa selective record dikhao — saboot chahiye to AnomaPay proof se link karke, sirf apni baat par nahi.",
  wfHonest: "Public-chain address ya UPI screenshot ke muqable: tumhara rate card broadcast nahi hota. Sirf AnomaPay ke muqable: request, checksum check, fingerprint step, Hindi UI aur selective record woh counter hai jo AnomaPay nahi deta. PardaPay kya nahi karta: paisa rakhna, settlement confirm karna, link revoke karna, ya akele payment prove karna.",
  failTitle: "Kuch galat ho jaye to",
  fail1: "Toota link / invalid checksum: pay mat karo. Vendor se naya link mango aur fingerprint call par confirm karo.",
  fail2: "AnomaPay band, balance nahi, ya deposit chahiye: payment hua hi nahi. Deposit/withdraw kinare BNB Chain par public hain.",
  fail3: "Galat address par pay ho gaya: PardaPay reverse nahi kar sakta, paisa uske paas hai hi nahi. Sirf receiver wapas kar sakta hai — isiliye fingerprint step hai.",
  fail4: "Is page par confirmation na aana normal hai: settlement proof AnomaPay me hai. PardaPay record par “requested” ka matlab kabhi “paid” nahi.",
  fail5: "Keyring backup ya uska password kho gaya: us Pay Address ka paisa PardaPay, Anoma ya koi aur recover nahi kar sakta.",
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
    ? `✓ Valid Pay Address (${r.encoding}, 135 bytes, checksum ok) · ${payAddressFingerprint(v)} — checksum ok ≠ ye tumhara hi address hai; fingerprint apne AnomaPay app se match karo`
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
    $("#keyringPwWrap").hidden = false;
    btn.textContent = "✓ Pay Address created in your browser";
  } catch (err) {
    btn.disabled = false;
    btn.textContent = lang === "hi" ? HI.createAddr : EN.createAddr;
    addrStatus.className = "status bad";
    addrStatus.textContent = `✗ SDK load failed (${err.message}). Paste your Pay Address from anomapay.app instead.`;
  }
});
$("#downloadKeyring").addEventListener("click", async () => {
  if (!keyringBackupJson) return;
  const password = $("#keyringPassword").value;
  try {
    const { encryptKeyringBackup } = await import("./lib/keyring-backup.js");
    const encrypted = await encryptKeyringBackup(keyringBackupJson, password);
    const blob = new Blob([encrypted], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "pardapay-keyring-backup-ENCRYPTED.json";
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (err) {
    addrStatus.className = "status bad";
    addrStatus.textContent = `✗ ${err.message}. Plaintext backup is never downloaded.`;
  }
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
  // Amount/service stay out of the chat text: anyone seeing the chat preview
  // should learn nothing. Details live only inside the link.
  const msg = `Namaste! ${invoice.vendor} ne aapko ek private payment request bheja hai (AnomaPay, BNB Chain). Request link: ${link} — pay karne se pehle mera fingerprint call par confirm kar lena.`;
  $("#vendorFingerprint").textContent =
    `Your fingerprint (tell your customer separately, by call/known number): ${payAddressFingerprint(invoice.payAddress)}`;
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
  const proofRef = $("#proofRef").value.trim();
  const receipt = await buildReceipt(currentInvoice, {
    vendor: $("#revVendor").checked, service: $("#revService").checked,
    amount: $("#revAmount").checked, due: $("#revDue").checked, memo: $("#revMemo").checked,
  }, proofRef ? "paid-claimed-linked-proof" : "requested", proofRef);
  const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "pardapay-record.json";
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
    `Nullifier commitment: ${r.fields.nullifierKeyCommitment}\n` +
    `⚠ Checksum valid ≠ this address belongs to your vendor. Confirm the fingerprint above with them outside the chat that sent it.`;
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
  const confirmBox = $("#confirmFingerprint");
  confirmBox.checked = false;
  $("#copyPayAddress").disabled = true;
  confirmBox.onchange = () => { $("#copyPayAddress").disabled = !confirmBox.checked; };
  $("#copyPayAddress").addEventListener("click", async () => {
    await navigator.clipboard.writeText(invoice.payAddress);
    $("#copyPayAddress").textContent = "✓ Copied";
  });
  box.scrollIntoView({ behavior: "smooth" });
}
renderPayer();
window.addEventListener("hashchange", renderPayer);
