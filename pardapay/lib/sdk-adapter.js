// PardaPay × official AnomaPay SDK adapter.
//
// STATUS (2026-12-31): LIVE. Neyoo approved running the official
// @anomaorg/anoma-app-sdk@2.0.1 after the execution-risk warning
// ("SDK chala kar on karo", 19:35 IST). The SDK is bundled with esbuild
// (lib/sdk-entry.js -> vendor/sdk/bundle.js, `npm run build:sdk`) and its
// ARM WASM sits at generated/web/wasm-bindgen/index_bg.wasm, the relative
// path the bindings resolve from the bundle. Keyring creation and Pay
// Address validation run entirely in the user's browser; verified in
// test-sdk.mjs (real keyring, SDK address passes lib/payaddress.js too).
//
// Settlement note (official docs, build-simple-app): mint/transfer/burn need
// Anoma backend + indexer + Envio endpoint credentials issued by Heliax.
// Without them no funds can move from a third-party page — which is why
// PardaPay routes settlement into the AnomaPay app instead of faking it.

let sdkPromise = null;
function loadSdk() {
  if (!sdkPromise) {
    sdkPromise = (async () => {
      const sdk = await import("../vendor/sdk/bundle.js");
      await sdk.initSdk(); // WASM init, once per app
      return sdk;
    })();
  }
  return sdkPromise;
}

export async function createPayAddressInBrowser() {
  const sdk = await loadSdk();
  const keyring = sdk.createUserKeyring();
  const payAddress = sdk.getPayAddressFromKeyring(keyring);
  return {
    payAddress,
    // Serialized keyring contains PRIVATE key material. The UI must warn the
    // user to store it only in secure, user-controlled storage and must never
    // transmit it. We return it solely so the user can download their backup.
    keyringBackupJson: JSON.stringify(sdk.toUserKeyringJson(keyring), null, 2),
  };
}

export async function validateWithSdk(payAddress) {
  const sdk = await loadSdk();
  return sdk.isValidPayAddress(payAddress);
}
