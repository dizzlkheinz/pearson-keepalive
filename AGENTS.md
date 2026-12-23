# Pearson Keepalive

Firefox extension. `extension/` is exactly what ships. `README.md` covers use and development setup.

## Release

The add-on is signed by Mozilla as **unlisted**: no store page and no automatic updates. Do not switch `sign.mjs` to the listed channel. Pearson's terms appear to prohibit automated access, so a public listing was ruled out.

1. Raise `version` in `extension/manifest.json`. Mozilla accepts each version number only once.
2. Update `README.md` if behaviour changed.
3. Run `npm run verify`. Everything must pass.
4. For behaviour changes, load `extension/manifest.json` from `about:debugging#/runtime/this-firefox` and try it on Q-interactive. The tests only simulate Firefox. For interval changes, leave the session idle for at least two hours, then click to confirm it is still signed in. The ON badge alone is not proof.
5. Commit with the version in the message, push to `main` and check that CI passes.
6. Ask the owner before submitting. Then run `node sign.mjs`. Approval usually takes a few minutes, so allow 10.
7. The signed file is saved to `web-ext-artifacts/<id>-<version>.xpi`, which Git ignores. Confirm it contains the right version.
8. Install it from `about:addons` → gear → **Install Add-on From File**. Remove any temporary copy first, then refresh open Q-interactive tabs.

### Credentials

`sign.mjs` reads `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` from the environment, or from the first of `../.env` and `../../review-rank/.env` that exists. Pass a file path to use another. Never print, commit or copy them into `extension/`.

### If signing fails

- **403, "read and accept our Firefox Add-on Distribution Agreement":** the account owner must sign in and accept it at <https://addons.mozilla.org/en-US/developers/addon/api/key/>. Do not generate new keys. Then run `node sign.mjs` again with the same version.
- **Version already exists:** raise the version and start again from step 1.
- **Timed out waiting for approval:** the upload may have gone through. Check the add-on in the [Developer Hub](https://addons.mozilla.org/developers/addons) before resubmitting, and download the signed file there if it is ready.

### Fixed values

Keep the add-on ID, `pearson-keepalive@primerank.dev`. Changing it creates a separate add-on.
