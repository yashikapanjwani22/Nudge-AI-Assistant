/**
 * Lets plain Node scripts import app modules unchanged (they're written for the
 * Next.js bundler):
 *   - `@/…` resolves to ./src
 *   - extensionless imports inside src get .js / .jsx / /index.js, as the bundler does
 *   - `server-only` is stubbed (scripts are server-side by definition)
 *
 *   node --env-file=.env.local --import ./scripts/lib/app-loader.mjs <script>
 */
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const SRC = pathToFileURL(`${process.cwd()}/src/`).href;

const hooks = `
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const SRC = ${JSON.stringify(SRC)};
const isFile = (url) => { try { return statSync(fileURLToPath(url)).isFile(); } catch { return false; } };
export async function resolve(specifier, context, next) {
  if (specifier === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true };
  // next ships CJS subpath files without an exports map (next/server → next/server.js).
  if (/^next\\/[a-z-]+$/.test(specifier)) return next(specifier + '.js', context);
  let base = null;
  if (specifier.startsWith('@/')) base = new URL(specifier.slice(2), SRC);
  else if (/^\\.\\.?\\//.test(specifier) && context.parentURL?.startsWith(SRC)) base = new URL(specifier, context.parentURL);
  if (base) {
    for (const ext of ['', '.js', '.jsx', '/index.js']) {
      const url = base.href + ext;
      if (isFile(url)) return { url, shortCircuit: true, format: 'module' };
    }
  }
  return next(specifier, context);
}`;

register(`data:text/javascript,${encodeURIComponent(hooks)}`, pathToFileURL('./'));
