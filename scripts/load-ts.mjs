// Loads a TypeScript file from the repo as an ES module, so scripts can read src/data without a build step.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const JSON_IMPORT = /^import\s+([A-Za-z_$][\w$]*)\s+from\s+(['"])(\.{1,2}\/[^'"]+\.json)\2\s*(?:with\s*\{[^}]*\}\s*)?;?\s*$/gm;

/** `file` is relative to ROOT. The loaded files may import types and relative `.json` files only: JSON imports are inlined, since a `data:` URL module can't import anything. */
export async function loadTs(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const { outputText: transpiled } = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  const outputText = transpiled.replace(JSON_IMPORT, (_, name, _quote, spec) => {
    const resolved = path.resolve(path.dirname(path.join(ROOT, file)), spec);
    return `const ${name} = ${JSON.stringify(JSON.parse(fs.readFileSync(resolved, 'utf8')))};`;
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
}
