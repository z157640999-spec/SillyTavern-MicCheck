import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const [action, ...args] = process.argv.slice(2);
const tokenFile = process.env.MICCHECK_BRIDGE_TOKEN_FILE;
async function main() {
  if (!tokenFile) throw new Error('请设置 MICCHECK_BRIDGE_TOKEN_FILE，令牌文件应放在项目目录外。');
  if (action === 'init') {
    await writeFile(tokenFile, `${randomBytes(32).toString('hex')}\n`, { flag: 'wx', mode: 0o600 });
    console.log('已创建本机回合桥令牌文件。');
    return;
  }
  const token = (await readFile(tokenFile, 'utf8')).trim();
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error('本机回合桥令牌无效。');
  const base = new URL(process.env.MICCHECK_BRIDGE_URL || 'http://127.0.0.1:8787');
  if (base.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(base.hostname) || base.username || base.password) {
    throw new Error('回合桥地址必须是本机 HTTP 地址。');
  }
  const headers = { Authorization: `Bearer ${token}` };
  const endpoint = (route) => new URL(`/__miccheck/bridge/agent/${route}`, base);
  if (action === 'pull') {
    const wait = Number(args[0] ?? 0);
    if (!Number.isInteger(wait) || wait < 0 || wait > 25) throw new Error('等待秒数必须在 0 到 25 之间。');
    const resp = await fetch(endpoint(`next?wait=${wait}`), { headers, redirect: 'error', signal: AbortSignal.timeout((wait + 5) * 1000) });
    if (resp.status === 204) {
      console.log('暂无待处理回合。');
      return;
    }
    if (!resp.ok) throw new Error(`获取回合失败（HTTP ${resp.status}）`);
    console.log(JSON.stringify(await resp.json()));
    return;
  }
  if (action === 'reply') {
    const [id, csv, coachReasoning = ''] = args;
    if (!id || !csv) throw new Error('用法：reply <回合ID> <英雄ID[,英雄ID...]> [教练思路]');
    const body = { id, championIds: csv.split(',').map((id) => id.trim()), coachReasoning };
    const resp = await fetch(endpoint('reply'), {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) {
      const error = (await resp.json().catch(() => ({}))).error;
      throw new Error(error || `提交失败（HTTP ${resp.status}）`);
    }
    console.log('落子已回填。');
    return;
  }
  throw new Error('用法：node bridge_cli.mjs init | pull [等待秒数] | reply <回合ID> <英雄ID列表> [教练思路]');
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
