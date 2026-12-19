# Pearson Keepalive

Firefox 142+. Open about:debugging#/runtime/this-firefox, choose Load Temporary Add-on and select extension/manifest.json. Allow access to qiactive.com. If updating a temporary install, remove the old extension first. Temporary installs disappear when Firefox exits.

Sign in, open https://qiactive.com/choose-share/dashboard/index and click Pearson Keepalive in the extensions menu. Leave this tab open. Click again or close the tab to stop. Only enable it on a supervised device. Sign out before leaving.

Firefox grants scripting access for https://qiactive.com/*. The extension runs a dashboard request only in the selected tab under /choose-share/, immediately and every minute. It discards the response body. Hover over the toolbar icon for the last check time or instructions.

| Badge | Meaning |
| --- | --- |
| ON | Dashboard responded successfully. A login form returned with HTTP 200 can also show ON. |
| ! | The page was loading or the check failed. Another check is scheduled. |
| AUTH | Login page, redirect or access denial. Check your sign-in and click again to restart. |
| SITE | Check the tab address and extension site permissions, then click again. |
| OFF | Manually stopped. |

Sleep can delay checks. Closing the tab or restarting Firefox stops them.

To test, wait beyond the usual idle interval without editing records, then open a page that normally requires sign-in. Pearson may enforce a fixed lifetime or ignore dashboard requests.

## Build and sign

Run node --test keepalive.test.cjs and npx web-ext@10.8.0 lint -s extension. Package only the contents of extension/.

For permanent installation, node sign.mjs submits extension/ to Mozilla for unlisted signing. Install the resulting XPI from web-ext-artifacts via about:addons. Use Node 22.9+ and npm. Credentials come from AMO_JWT_ISSUER and AMO_JWT_SECRET in the environment or the first existing file among ../.env and ../../review-rank/.env. Pass a file path to override the default. Keep credentials outside extension/. Increment the manifest version before signing a new release.
