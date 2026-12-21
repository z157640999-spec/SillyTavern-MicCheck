#!/usr/bin/env node
/**
 * 零依赖类型与 ESM 导出/导入契约检查脚本 (scripts/typecheck.mjs)
 * 1. 校验根目录 tsconfig.json 存在且合法
 * 2. 静态校验所有本地具名 ESM import/re-export 的每个符号均存在于目标模块导出中
 * 3. 若传入 --strict-tsc 且环境存在 tsc，则执行 tsc --noEmit
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripComments } from './lint.mjs';

const ENTRY = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(ENTRY), '..');

const SCAN_DIRS = ['engine', 'ui', 'scripts', 'tests'];
const ROOT_FILES = ['index.js', 'dev_server.mjs', 'session_bridge.mjs'];
const SKIP_DIRS = new Set(['node_modules', '.git', '.mcp-trash', '.gemlatch']);

function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

function collectJsFiles(rootDir) {
  const files = [];
  for (const name of ROOT_FILES) {
    const abs = path.join(rootDir, name);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) files.push(abs);
  }
  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.mjs'))) {
        files.push(full);
      }
    }
  }
  for (const dir of SCAN_DIRS) walk(path.join(rootDir, dir));
  return files.sort();
}

function parseSpecifierList(rawList) {
  return rawList
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/);
      if (!m) return null;
      return { original: m[1], alias: m[2] || m[1] };
    })
    .filter(Boolean);
}

function collectModuleExports(absPath, cache, visiting = new Set()) {
  const key = path.resolve(absPath);
  if (cache.has(key)) return cache.get(key);
  if (visiting.has(key) || !fs.existsSync(key)) return new Set();
  visiting.add(key);

  const clean = stripComments(fs.readFileSync(key, 'utf8'));
  const exported = new Set();

  // export [async] function name / export class name / export const|let|var name
  const declRe = /\bexport\s+(?:async\s+function\*?|function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g;
  let m;
  while ((m = declRe.exec(clean)) !== null) {
    exported.add(m[1]);
  }

  // export default ...
  if (/\bexport\s+default\b/.test(clean)) {
    exported.add('default');
  }

  // export { a, b as c } [from './x.js']
  const braceRe = /\bexport\s*\{([^}]+)\}(?:\s*from\s*['"]([^'"]+)['"])?/g;
  while ((m = braceRe.exec(clean)) !== null) {
    for (const item of parseSpecifierList(m[1])) {
      exported.add(item.alias);
    }
  }

  // export * from './x.js'
  const starRe = /\bexport\s*\*\s*from\s*['"](\.[^'"]+)['"]/g;
  while ((m = starRe.exec(clean)) !== null) {
    const target = path.resolve(path.dirname(key), m[1]);
    for (const sym of collectModuleExports(target, cache, visiting)) {
      if (sym !== 'default') exported.add(sym);
    }
  }

  visiting.delete(key);
  cache.set(key, exported);
  return exported;
}

function extractNamedImports(code) {
  const clean = stripComments(code);
  const refs = [];

  // import [defaultName,] { a, b as c } from './x.js'
  const importRe = /\bimport\s+(?:[A-Za-z_$][\w$]*\s*,\s*)?\{([^}]+)\}\s*from\s*['"](\.[^'"]+)['"]/g;
  let m;
  while ((m = importRe.exec(clean)) !== null) {
    refs.push({
      specifier: m[2],
      symbols: parseSpecifierList(m[1]).map((item) => item.original),
    });
  }

  // export { a, b as c } from './x.js'
  const reExportRe = /\bexport\s*\{([^}]+)\}\s*from\s*['"](\.[^'"]+)['"]/g;
  while ((m = reExportRe.exec(clean)) !== null) {
    refs.push({
      specifier: m[2],
      symbols: parseSpecifierList(m[1]).map((item) => item.original),
    });
  }

  return refs;
}

function detectTscVersion(rootDir) {
  try {
    const out = execFileSync('tsc', ['--version'], {
      cwd: rootDir,
      stdio: 'pipe',
      shell: process.platform === 'win32',
    });
    return out.toString('utf8').trim();
  } catch {
    return null;
  }
}

export function runTypecheck({ rootDir = ROOT, strictTsc = false } = {}) {
  const errors = [];

  // 1. 校验 tsconfig.json
  const tsconfigPath = path.join(rootDir, 'tsconfig.json');
  if (!fs.existsSync(tsconfigPath)) {
    errors.push({ rule: 'tsconfig', file: 'tsconfig.json', message: 'Missing root tsconfig.json' });
  } else {
    try {
      const cfg = JSON.parse(fs.readFileSync(tsconfigPath, 'utf8'));
      const co = cfg?.compilerOptions || {};
      if (co.allowJs !== true || co.checkJs !== true || co.noEmit !== true) {
        errors.push({
          rule: 'tsconfig',
          file: 'tsconfig.json',
          message: 'tsconfig.json must set compilerOptions.allowJs=true, checkJs=true, noEmit=true',
        });
      }
    } catch (err) {
      errors.push({
        rule: 'tsconfig',
        file: 'tsconfig.json',
        message: `Invalid JSON in tsconfig.json: ${err.message}`,
      });
    }
  }

  // 2. 静态校验所有本地具名 ESM 导入/重导出契约
  const files = collectJsFiles(rootDir);
  const exportCache = new Map();
  let namedSymbolsChecked = 0;

  for (const absPath of files) {
    const rel = toPosix(path.relative(rootDir, absPath));
    const code = fs.readFileSync(absPath, 'utf8');
    for (const ref of extractNamedImports(code)) {
      const targetPath = path.resolve(path.dirname(absPath), ref.specifier);
      if (!fs.existsSync(targetPath)) {
        errors.push({
          rule: 'esm-contract',
          file: rel,
          message: `Target module not found: ${ref.specifier}`,
        });
        continue;
      }
      const targetExports = collectModuleExports(targetPath, exportCache);
      for (const sym of ref.symbols) {
        namedSymbolsChecked += 1;
        if (!targetExports.has(sym)) {
          errors.push({
            rule: 'esm-contract',
            file: rel,
            message: `Symbol "${sym}" is not exported by ${ref.specifier}`,
          });
        }
      }
    }
  }

  // 3. 可选 tsc 检查（--strict-tsc 时强制执行）
  const tscVersion = detectTscVersion(rootDir);
  let tscRan = false;
  if (strictTsc) {
    if (!tscVersion) {
      errors.push({
        rule: 'tsc',
        file: 'tsconfig.json',
        message: '--strict-tsc requested, but "tsc" command is not available in PATH',
      });
    } else {
      tscRan = true;
      try {
        execFileSync('tsc', ['--noEmit'], {
          cwd: rootDir,
          stdio: 'pipe',
          shell: process.platform === 'win32',
        });
      } catch (err) {
        const out = (err?.stdout?.toString('utf8') || err?.stderr?.toString('utf8') || err?.message || '').trim();
        errors.push({
          rule: 'tsc',
          file: 'tsconfig.json',
          message: out || 'tsc --noEmit failed',
        });
      }
    }
  }

  return {
    ok: errors.length === 0,
    stats: {
      filesScanned: files.length,
      namedSymbolsChecked,
      tscAvailable: Boolean(tscVersion),
      tscVersion: tscVersion || null,
      tscRan,
      errorCount: errors.length,
    },
    errors,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === ENTRY) {
  const strictTsc = process.argv.includes('--strict-tsc');
  const result = runTypecheck({ strictTsc });
  console.log(JSON.stringify(result.stats));
  if (!result.ok) {
    for (const err of result.errors) {
      console.error(`[typecheck:${err.rule}] ${err.file} — ${err.message}`);
    }
    process.exit(1);
  }
}
