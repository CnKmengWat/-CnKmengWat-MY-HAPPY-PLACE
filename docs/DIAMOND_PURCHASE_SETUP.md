# NAN PARTY — Diamond purchases (Google Play)

## Current status

- Diamond catalog is prepared in `public/diamond-packages.json`.
- Google Play purchases remain disabled: `purchase_enabled: false`.
- SQL migration `supabase/migrations/202612030001_diamond_purchase_ledger.sql` creates an idempotent purchase ledger and a service-role-only wallet credit function.
- Existing `coin_wallets` storage is intentionally retained because Gift spending already uses it. The app can continue displaying the balance as 💎 Diamond.
- No real purchase can be completed until the Google Play Billing client and trusted server-side Google Play verification are configured.

## Approved package catalog

| Product ID | Price (USD) | Base | Bonus | Total |
|---|---:|---:|---:|---:|
| diamond_1000 | 0.99 | 1,000 | 369 | 1,369 |
| diamond_6000 | 4.99 | 6,000 | 858 | 6,858 |
| diamond_13000 | 9.99 | 13,000 | 2,180 | 15,180 |
| diamond_28000 | 19.99 | 28,000 | 5,900 | 33,900 |

## Required setup before enabling purchases

1. Complete the Google Play Console developer account registration and payments profile.
2. Create the Android app in Play Console with package name `com.nanparty.app`.
3. Create the four one-time in-app products using the product IDs above and matching local prices.
4. Configure Google Play App Signing and build the Android TWA/AAB with the correct Digital Asset Links fingerprint.
5. Create a Google Cloud service account, grant it the required Play Console permissions, and store its credentials only as a Supabase Edge Function secret. Never put service-account credentials or the service-role key in browser JavaScript or GitHub.
6. Implement the trusted Edge Function to authenticate the Supabase user, verify the purchase token with the Google Play Developer API, confirm package/product/purchase state, hash the token, and then call `nan_party_credit_verified_purchase`.
7. Only after sandbox/internal testing succeeds should the purchase UI be enabled.

## Safety rules

- Never credit Diamonds from a client-supplied product ID, price, or success flag alone.
- Never accept the same purchase token twice. The migration enforces uniqueness on the token hash.
- A purchase must be verified by Google before calling the SQL credit function.
- Keep `purchase_enabled` false until the entire flow has been tested.
- Do not expose Google service-account JSON, Supabase service-role keys, or raw purchase tokens in logs.

## Important

The SQL migration is committed to the feature branch but has **not** been applied to Supabase. This file does not claim that Google Play Billing or live payments are active.
