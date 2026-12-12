import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const errors = [];

function filesUnder(directory) {
  return readdirSync(directory).flatMap((name) => {
    if (["node_modules", ".turbo", "dist", ".wrangler"].includes(name)) return [];
    const path = join(directory, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

for (const path of filesUnder(join(root, "apps"))) {
  if (!/\.(ts|tsx)$/.test(path)) continue;
  const relativePath = relative(root, path);
  const source = readFileSync(path, "utf8");
  const lines = source.split("\n").length;

  if (lines > 400) {
    errors.push(`${relativePath}: ${lines} lines; split files before exceeding 400 lines`);
  }

  if (
    relativePath.startsWith("apps/web/src/features/")
    && relativePath.endsWith(".tsx")
    && !relativePath.includes("/hooks/")
  ) {
    if (/\buse(Query|Mutation)\s*\(/.test(source)) {
      errors.push(`${relativePath}: React Query calls belong in feature hooks`);
    }
    if (/import\s+(?!type\b)[^;]*from\s+["'][^"']*\/app\/api["']/s.test(source)) {
      errors.push(`${relativePath}: feature components must consume API-backed hooks`);
    }
  }

  if (
    relativePath.startsWith("apps/api/src/services/")
    && /from\s+["'][^"']*\/adapters\//.test(source)
  ) {
    errors.push(`${relativePath}: application services must depend on ports, not adapters`);
  }

  if (
    relativePath.startsWith("apps/api/src/ports/")
    && /(\/adapters\/|DurableObject|D1Database|R2Bucket)/.test(source)
  ) {
    errors.push(`${relativePath}: ports must not expose Cloudflare-specific types`);
  }

  if (
    relativePath.startsWith("apps/api/src/routes/")
    && /from\s+["'][^"']*\/adapters\//.test(source)
  ) {
    errors.push(`${relativePath}: routes must call controllers, not adapters`);
  }
}

if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join("\n"));
  process.exit(1);
}

console.log("Architecture boundaries are valid.");
