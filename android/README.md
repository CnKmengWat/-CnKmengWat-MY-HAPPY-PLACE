# NAN PARTY Android TWA

This folder contains the Bubblewrap configuration for the Android Trusted Web Activity wrapper.

## App identity

- Package ID: `com.nanparty.app`
- Website: `https://nan-party.vercel.app`
- Play Billing: enabled through the TWA Digital Goods API
- Notifications delegation: enabled (required by Bubblewrap when Play Billing is enabled)

## Generate the native Android project

Use a computer with Node.js 18+ and Android build tools. From the repository root:

```bash
npx @bubblewrap/cli@1.25.0 init --manifest=https://nan-party.vercel.app/manifest.json --directory=./android-generated
```

During initialization, create a NEW upload keystore and keep it private. Do not upload the keystore or its passwords to GitHub. The generated project will contain a `twa-manifest.json` with the actual local keystore path and alias.

Copy the generated `signingKey.path` and `signingKey.alias` values into `android/twa-manifest.json`, and copy the committed Play Billing feature setting into the generated configuration:

```json
"enableNotifications": true,
"features": {
  "playBilling": {
    "enabled": true
  }
}
```

Then regenerate the Android project and build:

```bash
cd android-generated
npx @bubblewrap/cli@1.25.0 update
npx @bubblewrap/cli@1.25.0 build
```

The build produces an Android App Bundle (.aab). Keep the upload keystore and passwords backed up securely. Never commit them.

## Before publishing

1. Finish Google Play developer and merchant account setup.
2. Create the Play Console app with package ID `com.nanparty.app`.
3. Create the four one-time products listed in `../public/diamond-packages.json`.
4. Upload the AAB to an internal testing track.
5. Configure Digital Asset Links using the SHA-256 certificate fingerprint from the Play App Signing certificate (and the upload certificate if required for local testing). Do not use a guessed fingerprint.
6. Implement and test the website Digital Goods API purchase flow and the trusted Supabase verification endpoint before enabling purchases.

## Important safety status

- The committed `android/twa-manifest.json` is a project configuration template, not a signed AAB.
- Its signing key path and alias are placeholders until the private keystore is generated on the build machine.
- The website purchase catalog remains `purchase_enabled: false`; this TWA configuration alone does not activate purchases.
- Never credit a wallet from a client success callback. Verify each purchase token with the Google Play Developer API on the server, then call the service-role-only Supabase credit function.
