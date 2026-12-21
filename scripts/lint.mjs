#!/usr/bin/env node
/**
 * 零依赖静态检查与卫生校验脚本 (scripts/lint.mjs)
 * 检查项：
 * 1. 全项目 .js/.mjs 语法校验（node --check）
 * 2. 正则字符类中的裸 UTF-16 代理对 emoji 缺少 /u 标志检测
 * 3. 生产代码（engine/、ui/）硬编码 API Key 模式检测
 * 4. 相对 ESM import/export 目标文件存在性校验
 * 5. dev_server.mjs PUBLIC_ASSETS 浏览器可达 JS 白名单完整性校验
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTRY = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(ENTRY), '..');

const SCAN_DIRS = ['engine', 'ui', 'scripts', 'tests'];
const ROOT_FILES = ['index.js', 'dev_server.mjs', 'session_bridge.mjs'];
const PROD_PREFIXES = ['engine/', 'ui/'];
const SKIP_DIRS = new Set(['node_modules', '.git', '.mcp-trash', '.gemlatch']);
const API_KEY_PATTERN = /\bsk-[A-Za-z0-9]{20,}\b/;

function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

function collectJsFiles(rootDir) {
  const files = [];

  for (const name of ROOT_FILES) {
    const abs = path.join(rootDir, name);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      files.push(abs);
    }
  }

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.mjs'))) {
        files.push(full);
      }
    }
  }

  for (const dir of SCAN_DIRS) {
    walk(path.join(rootDir, dir));
  }

  return files.sort();
}

/**
 * 保留字符串/模板字面量，仅移除注释，避免误伤字符串里的 URL（如 https://...）
 */
export function stripComments(code) {
  let out = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];

    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      out += ch;
      i += 1;
      while (i < n) {
        const c = code[i];
        out += c;
        if (c === '\\' && i + 1 < n) {
          out += code[i + 1];
          i += 2;
          continue;
        }
        if (c === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') i += 1;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') out += '\n';
        i += 1;
      }
      i += 2;
      continue;
    }

    out += ch;
    i += 1;
  }
  return out;
}

const REGEX_PREV_KEYWORDS = new Set([
  'return', 'case', 'throw', 'in', 'of', 'typeof', 'void', 'delete', 'new', 'await', 'yield', 'else',
]);
const REGEX_PREV_PUNCT = new Set(['(', '[', '{', ',', ';', ':', '=', '!', '?', '&', '|', '^', '~', '+', '-', '*', '%', '<', '>']);

function findBareSurrogateRegexes(code) {
  const issues = [];
  let i = 0;
  let line = 1;
  const n = code.length;
  let lastToken = '';
  let lastTokenType = 'punct'; // 'punct' | 'word' | 'value'

  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];

    if (ch === '\n') {
      line += 1;
      i += 1;
      continue;
    }

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') i += 1;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') line += 1;
        i += 1;
      }
      i += 2;
      continue;
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      i += 1;
      while (i < n) {
        if (code[i] === '\n') line += 1;
        if (code[i] === '\\' && i + 1 < n) {
          if (code[i + 1] === '\n') line += 1;
          i += 2;
          continue;
        }
        if (code[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      lastToken = quote;
      lastTokenType = 'value';
      continue;
    }

    const canStartRegex =
      lastTokenType === 'punct'
      || (lastTokenType === 'word' && REGEX_PREV_KEYWORDS.has(lastToken));

    if (ch === '/' && canStartRegex) {
      const startLine = line;
      let j = i + 1;
      let inClass = false;
      let classHasSurrogatePair = false;
      let valid = false;

      while (j < n) {
        const c = code[j];
        if (c === '\n') break;
        if (c === '\\' && j + 1 < n) {
          j += 2;
          continue;
        }
        if (c === '[') {
          inClass = true;
          j += 1;
          continue;
        }
        if (c === ']' && inClass) {
          inClass = false;
          j += 1;
          continue;
        }
        if (inClass) {
          const cu = code.charCodeAt(j);
          const cuNext = j + 1 < n ? code.charCodeAt(j + 1) : 0;
          if (cu >= 0xd800 && cu <= 0xdbff && cuNext >= 0xdc00 && cuNext <= 0xdfff) {
            classHasSurrogatePair = true;
          }
        }
        if (c === '/' && !inClass) {
          valid = true;
          j += 1;
          break;
        }
        j += 1;
      }

      if (valid) {
        let flags = '';
        while (j < n && /[a-z]/i.test(code[j])) {
          flags += code[j];
          j += 1;
        }
        if (classHasSurrogatePair && !flags.includes('u') && !flags.includes('v')) {
          issues.push({
            line: startLine,
            snippet: code.slice(i, Math.min(j, i + 60)),
          });
        }
        i = j;
        lastToken = '/';
        lastTokenType = 'value';
        continue;
      }
    }

    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[\w$]/.test(code[j])) j += 1;
      lastToken = code.slice(i, j);
      lastTokenType = 'word';
      i = j;
      continue;
    }

    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[0-9a-fA-FxXoObBn._]/.test(code[j])) j += 1;
      lastToken = code.slice(i, j);
      lastTokenType = 'value';
      i = j;
      continue;
    }

    lastToken = ch;
    lastTokenType = REGEX_PREV_PUNCT.has(ch) ? 'punct' : 'value';
    i += 1;
  }

  return issues;
}

export function extractRelativeSpecifiers(code) {
  const clean = stripComments(code);
  const specifiers = [];
  const patterns = [
    /(?:^|[;\n])\s*import\s+['"](\.[^'"]+)['"]/g,
    /(?:^|[;\n])\s*(?:import|export)\s+[^;'"]+\bfrom\s*['"](\.[^'"]+)['"]/g,
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(clean)) !== null) {
      specifiers.push(m[1]);
    }
  }
  return specifiers;
}

function extractHtmlModuleScripts(html) {
  const scripts = [];
  const re = /<script\b[^>]*type=["']module["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    scripts.push(m[1]);
  }
  return scripts;
}

function extractPublicAssetJsPaths(devServerCode) {
  const start = devServerCode.indexOf('const PUBLIC_ASSETS = new Set([');
  const end = start === -1 ? -1 : devServerCode.indexOf(']);', start);
  if (start === -1 || end === -1) return null;
  const block = devServerCode.slice(start, end);
  const assets = new Set();
  const re = /['"](\/[^'"]+\.m?js)['"]/g;
  let m;
  while ((m = re.exec(block)) !== null) {
    assets.add(m[1]);
  }
  return assets;
}

export function runLint({ rootDir = ROOT } = {}) {
  const files = collectJsFiles(rootDir);
  const errors = [];
  let syntaxChecked = 0;
  let syntaxSkipped = false;
  let importLinksChecked = 0;

  for (const absPath of files) {
    const rel = toPosix(path.relative(rootDir, absPath));
    const code = fs.readFileSync(absPath, 'utf8');

    // 1. 语法校验
    if (!syntaxSkipped) {
      try {
        execFileSync(process.execPath, ['--check', absPath], { stdio: 'pipe' });
        syntaxChecked += 1;
      } catch (err) {
        if (err?.code === 'EPERM' || err?.code === 'EACCES') {
          syntaxSkipped = true;
        } else {
          const detail = (err?.stderr?.toString('utf8') || err?.message || 'Syntax error').trim();
          errors.push({ rule: 'syntax', file: rel, message: detail });
        }
      }
    }

    // 2. 正则字符类中的裸 UTF-16 代理对 emoji 缺少 /u 标志检测
    for (const issue of findBareSurrogateRegexes(code)) {
      errors.push({
        rule: 'regex-surrogate-u-flag',
        file: rel,
        line: issue.line,
        message: `Character class contains surrogate-pair emoji without /u flag: ${issue.snippet}`,
      });
    }

    // 3. 生产代码硬编码 API Key 检测
    if (PROD_PREFIXES.some((prefix) => rel.startsWith(prefix))) {
      const keyMatch = code.match(API_KEY_PATTERN);
      if (keyMatch) {
        errors.push({
          rule: 'no-hardcoded-api-key',
          file: rel,
          message: `Potential hardcoded API key detected: ${keyMatch[0].slice(0, 10)}...`,
        });
      }
    }

    // 4. 相对 ESM import/export 目标文件存在性校验
    for (const spec of extractRelativeSpecifiers(code)) {
      importLinksChecked += 1;
      const target = path.resolve(path.dirname(absPath), spec);
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
        errors.push({
          rule: 'import-exists',
          file: rel,
          message: `Relative ESM import target not found: ${spec}`,
        });
      }
    }
  }

  // 5. dev_server.mjs PUBLIC_ASSETS 浏览器可达 JS 白名单完整性校验
  const devServerPath = path.join(rootDir, 'dev_server.mjs');
  const devServerCode = fs.readFileSync(devServerPath, 'utf8');
  const publicAssets = extractPublicAssetJsPaths(devServerCode);
  const browserReachable = new Set();

  if (!publicAssets) {
    errors.push({
      rule: 'public-assets-whitelist',
      file: 'dev_server.mjs',
      message: 'Could not locate PUBLIC_ASSETS definition in dev_server.mjs',
    });
  } else {
    const queue = [];
    const enqueue = (absPath) => {
      const normalized = path.resolve(absPath);
      const rel = toPosix(path.relative(rootDir, normalized));
      if (rel.startsWith('..') || !/\.m?js$/.test(rel)) return;
      if (browserReachable.has(rel)) return;
      if (!fs.existsSync(normalized) || !fs.statSync(normalized).isFile()) return;
      browserReachable.add(rel);
      queue.push(normalized);
    };

    // 入口 HTML (<script type="module">)
    for (const htmlName of ['preview.html', 'calendar_preview.html']) {
      const htmlPath = path.join(rootDir, htmlName);
      if (!fs.existsSync(htmlPath)) continue;
      const html = fs.readFileSync(htmlPath, 'utf8');
      for (const script of extractHtmlModuleScripts(html)) {
        for (const spec of extractRelativeSpecifiers(script)) {
          enqueue(path.resolve(rootDir, spec));
        }
      }
    }

    // index.js + ui/*.js + engine/*.js
    enqueue(path.join(rootDir, 'index.js'));
    for (const dir of ['ui', 'engine']) {
      const absDir = path.join(rootDir, dir);
      if (!fs.existsSync(absDir)) continue;
      for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
        if (entry.isFile() && entry.name.endsWith('.js')) {
          enqueue(path.join(absDir, entry.name));
        }
      }
    }

    while (queue.length > 0) {
      const current = queue.shift();
      const code = fs.readFileSync(current, 'utf8');
      for (const spec of extractRelativeSpecifiers(code)) {
        enqueue(path.resolve(path.dirname(current), spec));
      }
    }

    for (const rel of [...browserReachable].sort()) {
      const urlPath = `/${rel}`;
      if (!publicAssets.has(urlPath)) {
        errors.push({
          rule: 'public-assets-whitelist',
          file: 'dev_server.mjs',
          message: `Browser-reachable module missing from PUBLIC_ASSETS: ${urlPath}`,
        });
      }
    }
  }

  return {
    ok: errors.length === 0,
    stats: {
      filesScanned: files.length,
      syntaxChecked,
      syntaxSkipped,
      importLinksChecked,
      browserReachableModules: browserReachable.size,
      errorCount: errors.length,
    },
    errors,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === ENTRY) {
  const result = runLint();
  console.log(JSON.stringify(result.stats));
  if (!result.ok) {
    for (const err of result.errors) {
      const loc = err.line ? `${err.file}:${err.line}` : err.file;
      console.error(`[lint:${err.rule}] ${loc} — ${err.message}`);
    }
    process.exit(1);
  }
}
