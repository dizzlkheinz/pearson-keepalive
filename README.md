# Pearson Keepalive

Firefox 142+. Open about:debugging#/runtime/this-firefox, choose Load Temporary Add-on and select extension/manifest.json. Reload any existing Q-interactive tabs. Temporary installs disappear when Firefox exits.

Sign in, open https://qiactive.com/choose-share/dashboard/index and click Pearson Keepalive in the extensions menu. Leave this tab open. Click again or close the tab to stop. Only enable it on a supervised device. Sign out before leaving.

The extension requests the dashboard immediately and every four minutes from the selected tab while it is on https://qiactive.com/choose-share/*. It discards the response without reading the page. ON means a successful HTTP response. A login form returned with HTTP 200 can also show ON. ! means a retry is scheduled. Redirects, 401, 403 or a missing content script stop checks. Sleep can delay checks.

To test, wait beyond the usual idle interval without editing records, then open a page that normally requires sign-in. Pearson may enforce a fixed lifetime or ignore dashboard requests.

## Build and sign

Run node --test keepalive.test.cjs and npx web-ext@10.8.0 lint -s extension. Package only the contents of extension/.

For permanent installation, node sign.mjs submits extension/ to Mozilla for unlisted signing. Install the resulting XPI from web-ext-artifacts via about:addons. Use Node 22.9+ and npm. Credentials come from AMO_JWT_ISSUER and AMO_JWT_SECRET in the environment or the first existing file among ../.env and ../../review-rank/.env. Pass a file path to override the default. Keep credentials outside extension/. Increment the manifest version before signing a new release.
