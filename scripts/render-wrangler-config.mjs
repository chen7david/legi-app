import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const templatePath = `${repoRoot}/apps/worker/wrangler.deploy.jsonc`;
const outputPath = `${repoRoot}/apps/worker/wrangler.generated.jsonc`;
const replacements = {
  __WORKER_NAME__: process.env.WORKER_NAME,
  __APP_URL__: process.env.APP_URL,
  __D1_DATABASE_NAME__: process.env.D1_DATABASE_NAME,
  __D1_DATABASE_ID__: process.env.D1_DATABASE_ID,
  __R2_BUCKET_NAME__: process.env.R2_BUCKET_NAME,
};

const missing = Object.entries(replacements)
  .filter(([, value]) => !value)
  .map(([token]) => token);
if (missing.length) {
  throw new Error(`Missing deployment values: ${missing.join(", ")}`);
}

let config = readFileSync(templatePath, "utf8");
for (const [token, value] of Object.entries(replacements)) {
  config = config.replaceAll(token, JSON.stringify(value).slice(1, -1));
}

const unresolved = config.match(/__[A-Z0-9_]+__/g);
if (unresolved) {
  throw new Error(`Unresolved Wrangler config values: ${unresolved.join(", ")}`);
}

writeFileSync(outputPath, config);
console.log(`Rendered ${outputPath}`);
