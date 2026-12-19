import {parseEnv} from "node:util";
import {existsSync, readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const path = process.argv[2] ?? ["../.env", "../../review-rank/.env"].find(existsSync);
const keys = path ? parseEnv(readFileSync(path, "utf8")) : {};
const issuer = process.env.AMO_JWT_ISSUER ?? keys.AMO_JWT_ISSUER;
const secret = process.env.AMO_JWT_SECRET ?? keys.AMO_JWT_SECRET;
if (!issuer || !secret) throw Error("Missing AMO_JWT_ISSUER or AMO_JWT_SECRET");
const result = spawnSync("npx", ["--yes", "web-ext@10.8.0", "sign", "--source-dir", "extension",
  "--channel", "unlisted"], {
  shell: process.platform === "win32", stdio:"inherit",
  env:{...process.env, WEB_EXT_API_KEY:issuer, WEB_EXT_API_SECRET:secret}
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
