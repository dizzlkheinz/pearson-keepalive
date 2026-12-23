# Pearson Keepalive

Firefox 142+. Open about:debugging#/runtime/this-firefox, choose Load Temporary Add-on and select extension/manifest.json. Allow access to qiactive.com. If updating a temporary install, remove the old extension first. Temporary installs disappear when Firefox exits.

Sign in to Q-interactive. Checks start automatically on app pages, including tabs already open at installation. Click Pearson Keepalive to pause all tabs or click again to resume. The extension stores only the pause preference locally. It persists across navigation and browser restarts. Use only on a supervised device and sign out before leaving.

Firefox grants scripting access for https://qiactive.com/*. The extension runs a dashboard request only in each open Q-interactive tab under /choose-share/, immediately and then at a random interval of 15 to 25 minutes. A failed check is retried after one minute. It discards the response body. Hover over the toolbar icon for the last check time or instructions.

| Badge | Meaning                                                                                 |
| ----- | --------------------------------------------------------------------------------------- |
| ON    | Dashboard responded successfully. A login form returned with HTTP 200 can also show ON. |
| !     | The page was loading or the check failed. Another check is scheduled.                   |
| AUTH  | Login page, redirect or access denial. Sign in and reopen the dashboard.                |
| SITE  | Check the tab address and extension site permissions, then reload.                      |
| OFF   | Paused for all tabs. Click to resume.                                                   |

Sleep can delay checks. Closing a tab ends its checks. Restored tabs start automatically unless paused.

To test, wait beyond the usual idle interval without editing records, then open a page that normally requires sign-in. Pearson may enforce a fixed lifetime or ignore dashboard requests. If the idle limit is shorter than 25 minutes, the session can expire between checks.

## Development

Run `npm test` with Node 24 or newer for the standalone Firefox simulations.

Full checks use the shared toolchain at `../../githooks`. From this directory, install dependencies with `npm ci --prefix ../../githooks` and `npm ci`. To enable the hooks in a new clone, run this in Git Bash after reviewing the shared scripts.

```sh
git config --local core.hooksPath "$(cd ../../githooks && (pwd -W 2>/dev/null || pwd))"
```

Run `npm run format` to apply Oxfmt or `npm run verify` to run Oxlint, Biome, formatting checks, TypeScript, Knip, tests and Firefox validation. The shared pre-commit hook can fix staged files. The pre-push hook runs the shared audits and `npm run verify`.

## Build and sign

Run `npm test` and `npx web-ext@10.8.0 lint -s extension`. Package only the contents of extension/.

After `npm ci`, `node sign.mjs` submits extension/ to Mozilla for unlisted signing. Install the resulting XPI from web-ext-artifacts via about:addons. Use Node 22.9+ and npm. Credentials come from AMO_JWT_ISSUER and AMO_JWT_SECRET in the environment or the first existing file among ../.env and ../../review-rank/.env. Pass a file path to override the default. Keep credentials outside extension/. Increment the manifest version before signing a new release.
