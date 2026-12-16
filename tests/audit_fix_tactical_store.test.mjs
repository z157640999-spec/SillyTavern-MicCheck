import assert from 'node:assert/strict';
import test from 'node:test';

import { TacticalBoard } from '../ui/tactical_board.js';
import { readReserveStore } from '../ui/tactical_board_store.js';

function makeStorage() {
  let raw = null;
  let blocked = false;
  return {
    getItem: () => raw,
    setItem: (_key, value) => {
      if (blocked) throw new Error('QuotaExceededError');
      raw = String(value);
    },
    setBlocked: (value) => { blocked = Boolean(value); },
  };
}

test('战术储备：配额恢复后的保存能补写提问，迟到回答不因跨页清空重新出现', async () => {
  const storage = makeStorage();
  const board = new TacticalBoard({ storage, requestReply: async () => ({ text: 'A1' }) });
  await board.sendMessage('Q1');

  let resolveSecond;
  board.requestReply = () => new Promise((resolve) => { resolveSecond = resolve; });
  storage.setBlocked(true);
  const pending = board.sendMessage('Q2');
  assert.deepEqual(
    readReserveStore(storage).sessions[0].messages.map((message) => message.text),
    ['Q1', 'A1'],
    '配额不足时 Q2 只应保留在当前页面内存',
  );

  storage.setBlocked(false);
  board.togglePinSession(board.getActiveReserveSession().id);
  assert.deepEqual(
    readReserveStore(storage).sessions[0].messages.map((message) => message.text),
    ['Q1', 'A1', 'Q2'],
    '置顶等任意成功保存应顺带补写本页尚未落盘的提问',
  );

  const otherTab = new TacticalBoard({ storage });
  otherTab.clearMessages();
  resolveSecond({ text: 'A2' });
  assert.equal(await pending, null);
  assert.match(board.reserveError, /已被另一页删除或清空/);
  assert.deepEqual(readReserveStore(storage).sessions[0].messages, []);
});

test('战术储备：置顶补写提问后，迟到回答仍正常写入当前会话', async () => {
  const storage = makeStorage();
  const board = new TacticalBoard({ storage, requestReply: async () => ({ text: 'A1' }) });
  await board.sendMessage('Q1');

  let resolveSecond;
  board.requestReply = () => new Promise((resolve) => { resolveSecond = resolve; });
  storage.setBlocked(true);
  const pending = board.sendMessage('Q2');
  storage.setBlocked(false);
  board.togglePinSession(board.getActiveReserveSession().id);
  resolveSecond({ text: 'A2' });
  const reply = await pending;
  assert.equal(reply.text, 'A2');
  assert.deepEqual(
    readReserveStore(storage).sessions[0].messages.map((message) => message.text),
    ['Q1', 'A1', 'Q2', 'A2'],
  );
});

test('战术储备：活动会话被另一页删除时，提问不再发出也不重建幽灵会话', async () => {
  const storage = makeStorage();
  let requestCount = 0;
  const board = new TacticalBoard({
    storage,
    requestReply: async () => {
      requestCount += 1;
      return { text: 'A1' };
    },
  });
  await board.sendMessage('Q1');
  const removedId = board.getActiveReserveSession().id;

  const otherTab = new TacticalBoard({ storage });
  otherTab.createNewReserveSession('保留新会话');
  otherTab.deleteSession(removedId);

  const result = await board.sendMessage('Q2');
  assert.equal(result, null);
  assert.equal(requestCount, 1, '原问题已不可能保存时不得发起请求');
  assert.match(board.reserveError, /已被另一页删除/);
  const saved = readReserveStore(storage);
  assert.ok(!saved.sessions.some((session) => session.id === removedId));
  assert.ok(!saved.sessions.some((session) => session.messages.some((message) => message.text === 'A1')));
});
