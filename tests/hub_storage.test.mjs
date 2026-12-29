import test from 'node:test';
import assert from 'node:assert/strict';
import { createHubStorage, readHubPreferences } from '../ui/hub_storage.js';

const V2 = 'st_miccheck_v2_config';
const V3 = 'st_miccheck_v3_config';
const V4 = 'st_miccheck_v4_preferences';

function store(initial = {}) {
  const records = new Map(Object.entries(initial).map(([key, value]) => [key, JSON.stringify(value)]));
  const gets = [], sets = [], readErrors = new Set(), writeErrors = new Set();
  return {
    records, gets, sets, readErrors, writeErrors,
    getItem(key) {
      gets.push(key);
      if (readErrors.has(key)) throw new Error('read disabled');
      return records.get(key) ?? null;
    },
    setItem(key, value) {
      sets.push(key);
      if (writeErrors.has(key)) throw new Error('quota exceeded');
      records.set(key, value);
    },
    value(key) { return records.has(key) ? JSON.parse(records.get(key)) : undefined; },
  };
}

const unchanged = { status: 'unchanged', preferences: 'unchanged', campaign: 'unchanged' };
const prefsSaved = { status: 'saved', preferences: 'saved', campaign: 'unchanged' };
const careerSaved = { status: 'saved', preferences: 'unchanged', campaign: 'saved' };
const careerConflict = { status: 'conflict', preferences: 'unchanged', campaign: 'conflict' };

const defaults = () => ({ soundEnabled: true, currentDate: '2017-01-01', careerMode: null, matchResults: {}, rosterLedger: [] });

test('默认配置和稳定序列化等价变动均不访问两条 lane，也不填充空存档', () => {
  const storage = store();
  const config = { ...defaults(), matchResults: { m: { winner: 'A', score: [1, 0] } }, apiChannels: { A: { model: 'test', baseUrl: 'https://example.test', apiKey: 'old' } } };
  const hub = createHubStorage(storage, config);
  storage.gets.length = 0;
  const reordered = { apiChannels: { A: { baseUrl: 'https://example.test', apiKey: 'new', model: 'test' } }, ...defaults(), matchResults: { m: { score: [1, 0], winner: 'A' } } };
  assert.deepEqual(hub.save(reordered), unchanged);
  assert.deepEqual(storage.gets, []);
  assert.deepEqual(storage.sets, []);
  assert.equal(storage.records.size, 0);
});

test('两个 lane 只写自己负责的字段，API Key 不出现在任意层级的快照', () => {
  const storage = store();
  const initial = { ...defaults(), apiChannels: { A: { model: 'test', apiKey: 'old' } } };
  const hub = createHubStorage(storage, initial);
  const config = {
    ...initial, currentDate: '2017-01-02', apiKey: 'root-secret',
    apiChannels: { A: { model: 'new-model', apiKey: 'channel-secret', nested: { apiKey: 'extra-secret' } } },
    unknownFutureCareer: { nested: [{ api_key: 'nested-secret', keep: true }] },
  };
  assert.deepEqual(hub.save(config), { status: 'saved', preferences: 'saved', campaign: 'saved' });
  assert.deepEqual(storage.value(V3), {
    currentDate: '2017-01-02', careerMode: null, matchResults: {}, rosterLedger: [], unknownFutureCareer: { nested: [{ keep: true }] },
  });
  assert.deepEqual(storage.value(V4), { apiChannels: { A: { model: 'new-model' } }, soundEnabled: true });
  assert.doesNotMatch([...storage.records.values()].join(''), /secret|apiKey|api_key/);
  assert.equal(config.apiChannels.A.apiKey, 'channel-secret');
  assert.deepEqual(hub.save(config), unchanged);
});

test('V4 只读取有效偏好子集，拒绝非对象、坏 JSON 和存储故障，且不清洗写回', () => {
  const storage = store();
  storage.records.set(V4, '{"mobileBpMode":true,"controllers":{"BLUE":"HUMAN","RED":false,"other":"x"},"apiChannels":{"A":{"model":"m","apiKey":"secret","temperature":0.4},"B":{"model":9},"C":{"model":"ignored"}},"povConfig":{"role":"Top","enabled":false,"other":1},"enabledAnthems":["S6",1],"customAnthemUrls":{"S6":"one","S7":null,"api_key":"secret","__proto__":"ignored"},"soundEnabled":"no","currentDate":"junk","apiKey":"private","__proto__":{"polluted":true}}');
  assert.deepEqual(readHubPreferences(storage), {
    mobileBpMode: true, controllers: { BLUE: 'HUMAN' }, apiChannels: { A: { model: 'm', temperature: 0.4 } },
    povConfig: { enabled: false, role: 'Top' }, enabledAnthems: ['S6'], customAnthemUrls: { S6: 'one' },
  });
  for (const raw of ['not JSON', 'null', '42', '[]']) {
    storage.records.set(V4, raw);
    assert.deepEqual(readHubPreferences(storage), {});
  }
  storage.readErrors.add(V4);
  assert.deepEqual(readHubPreferences(storage), {});
  assert.deepEqual(readHubPreferences(null), {});
  assert.ok(storage.gets.every((key) => key === V4));
  assert.deepEqual(storage.sets, []);
});

test('旧标签页只改设置不读不写生涯，也不会接受其他页面的生涯快照当作新基线', () => {
  const storage = store();
  const config = defaults();
  const oldPage = createHubStorage(storage, config);
  const newPage = createHubStorage(storage, config);
  assert.deepEqual(newPage.save({ ...config, matchResults: { m1: 'BLUE' } }), careerSaved);
  const rawCareer = storage.records.get(V3);
  storage.gets.length = storage.sets.length = 0;
  assert.deepEqual(oldPage.save({ ...config, soundEnabled: false }), prefsSaved);
  assert.deepEqual(storage.gets, [V4]);
  assert.deepEqual(storage.sets, [V4]);
  assert.equal(storage.records.get(V3), rawCareer);
  assert.deepEqual(config, defaults());
  assert.deepEqual(oldPage.save({ ...config, soundEnabled: false, matchResults: { m2: 'RED' } }), careerConflict);
  assert.equal(storage.records.get(V3), rawCareer);
});

test('preferencesOnly 忽略内存中已有但尚未保存的生涯变更', () => {
  const storage = store();
  const initial = defaults();
  const hub = createHubStorage(storage, initial);
  const config = { ...initial, soundEnabled: false, matchResults: { m: 'RED' } };
  storage.gets.length = 0;
  assert.deepEqual(hub.save(config, { preferencesOnly: true }), prefsSaved);
  assert.deepEqual(storage.gets, [V4]);
  assert.deepEqual(storage.sets, [V4]);
  assert.deepEqual(hub.save(config), careerSaved);
  assert.deepEqual(storage.value(V3).matchResults, { m: 'RED' });
});

test('写生涯冲突不妨碍偏好保存，重复保存不把冲突值接纳为可覆盖基线', () => {
  const initial = defaults();
  const storage = store({ [V3]: { currentDate: initial.currentDate, matchResults: {} } });
  const a = createHubStorage(storage, initial), b = createHubStorage(storage, initial);
  assert.deepEqual(a.save({ ...initial, matchResults: { first: 'BLUE' } }), careerSaved);
  const next = { ...initial, soundEnabled: false, matchResults: { second: 'RED' } };
  assert.deepEqual(b.save(next), { status: 'conflict', preferences: 'saved', campaign: 'conflict' });
  assert.deepEqual(b.save(next), careerConflict);
  assert.deepEqual(storage.value(V3).matchResults, { first: 'BLUE' });
  assert.deepEqual(storage.value(V4), { soundEnabled: false });
});

test('偏好冲突也不会妨碍生涯保存或覆盖另一标签页的偏好', () => {
  const initial = { ...defaults(), pace: 1200 };
  const storage = store();
  const a = createHubStorage(storage, initial), b = createHubStorage(storage, initial);
  assert.deepEqual(a.save({ ...initial, pace: 500 }), prefsSaved);
  assert.deepEqual(b.save({ ...initial, pace: 2500, matchResults: { m: 'RED' } }), {
    status: 'conflict', preferences: 'conflict', campaign: 'saved',
  });
  assert.equal(storage.value(V4).pace, 500);
  assert.deepEqual(storage.value(V3).matchResults, { m: 'RED' });
});

test('完整存档同值收敛（忽略对象键顺序）会更新基线；额外字段不会被误判为等价', () => {
  const initial = defaults();
  const storage = store();
  const hub = createHubStorage(storage, initial);
  const next = { ...initial, matchResults: { m: { first: 'RED', second: 'BLUE' } } };
  storage.records.set(V3, '{"rosterLedger":[], "matchResults":{"m":{"second":"BLUE","first":"RED"}}, "currentDate":"2017-01-01", "careerMode":null}');
  assert.deepEqual(hub.save(next), unchanged);
  assert.deepEqual(storage.sets, []);
  assert.deepEqual(hub.save({ ...next, currentDate: '2017-01-02' }), careerSaved);
  storage.records.set(V3, JSON.stringify({ ...storage.value(V3), currentDate: '2017-01-03', external: true }));
  assert.deepEqual(hub.save({ ...next, currentDate: '2017-01-03' }), careerConflict);
});

test('读取失败与缺失不同；一次读失败不推进已知基线并允许安全重试', () => {
  const initial = defaults();
  const storage = store();
  const hub = createHubStorage(storage, initial);
  const next = { ...initial, soundEnabled: false, currentDate: '2017-01-02' };
  storage.readErrors.add(V3);
  assert.deepEqual(hub.save(next), { status: 'unavailable', preferences: 'saved', campaign: 'unavailable' });
  assert.deepEqual(storage.sets, [V4]);
  storage.readErrors.delete(V3);
  assert.deepEqual(hub.save(next), careerSaved);
  storage.readErrors.add(V3);
  const baselineUnread = createHubStorage(storage, next);
  storage.readErrors.delete(V3);
  assert.deepEqual(baselineUnread.save({ ...next, currentDate: '2017-01-03' }), {
    status: 'unavailable', preferences: 'unchanged', campaign: 'unavailable',
  });
  assert.equal(storage.value(V3).currentDate, '2017-01-02');
  assert.deepEqual(createHubStorage(null, initial).save(initial), unchanged);
  assert.deepEqual(createHubStorage(null, initial).save(next), {
    status: 'unavailable', preferences: 'unavailable', campaign: 'unavailable',
  });
});

test('setItem 抛错时只有成功写入的 lane 前进，再次保存只重试失败的一条', () => {
  const storage = store();
  const initial = defaults();
  const hub = createHubStorage(storage, initial);
  const next = { ...initial, soundEnabled: false, currentDate: '2017-01-02' };
  storage.writeErrors.add(V4);
  assert.deepEqual(hub.save(next), { status: 'unavailable', preferences: 'unavailable', campaign: 'saved' });
  assert.equal(storage.value(V4), undefined);
  storage.writeErrors.delete(V4);
  storage.sets.length = 0;
  assert.deepEqual(hub.save(next), prefsSaved);
  assert.deepEqual(storage.sets, [V4]);
});

test('首次移除旧 V3 设置之前，显式迁移安全偏好；默认不写，失败不隐藏旧设置', () => {
  const legacy = { [V3]: { ...defaults(), soundEnabled: false, apiChannels: { A: { model: 'legacy', apiKey: 'secret' } } } };
  const storage = store(legacy);
  const initial = structuredClone(legacy[V3]);
  const hub = createHubStorage(storage, initial);
  const before = storage.records.get(V3);
  assert.deepEqual(hub.save(initial), unchanged);
  assert.deepEqual(storage.sets, []);
  const next = { ...initial, currentDate: '2017-01-02' };
  storage.writeErrors.add(V4);
  assert.deepEqual(hub.save(next), { status: 'unavailable', preferences: 'unavailable', campaign: 'unavailable' });
  assert.equal(storage.records.get(V3), before);
  assert.deepEqual(storage.sets, [V4]);
  storage.writeErrors.delete(V4);
  assert.deepEqual(hub.save(next), { status: 'saved', preferences: 'saved', campaign: 'saved' });
  assert.deepEqual(storage.sets, [V4, V4, V3]);
  assert.deepEqual(storage.value(V4), { soundEnabled: false, apiChannels: { A: { model: 'legacy' } } });
  assert.deepEqual(storage.value(V3), { currentDate: next.currentDate, careerMode: null, matchResults: {}, rosterLedger: [] });
});

test('V2 旧字段以已经迁移的 config 为准写入 V4，同时保留 V2 原记录', () => {
  const storage = store({ [V2]: { userSide: 'BLUE', api: { mode: 'openai_compat', model: 'old', apiKey: 'secret' }, povRole: 'Top' } });
  const before = storage.records.get(V2);
  const initial = { ...defaults(), controllers: { BLUE: 'HUMAN', RED: 'OPENAI_A' }, apiChannels: { A: { model: 'old', apiKey: '' } }, povConfig: { side: 'BLUE', role: 'Top' } };
  const hub = createHubStorage(storage, initial);
  assert.deepEqual(hub.save({ ...initial, currentDate: '2017-01-02', soundEnabled: false }), {
    status: 'saved', preferences: 'saved', campaign: 'saved',
  });
  assert.deepEqual(storage.sets, [V4, V3]);
  assert.equal(storage.records.get(V2), before);
  assert.deepEqual(storage.value(V4), {
    controllers: initial.controllers, apiChannels: { A: { model: 'old' } }, povConfig: initial.povConfig, soundEnabled: false,
  });
});

test('迁移成功但生涯写失败时，重试不重复写入已保存的设置', () => {
  const initial = { ...defaults(), soundEnabled: false };
  const storage = store({ [V3]: initial });
  const hub = createHubStorage(storage, initial);
  const next = { ...initial, currentDate: '2017-01-02' };
  storage.writeErrors.add(V3);
  assert.deepEqual(hub.save(next), { status: 'unavailable', preferences: 'saved', campaign: 'unavailable' });
  assert.deepEqual(storage.value(V3), initial);
  storage.writeErrors.delete(V3);
  assert.deepEqual(hub.save(next), careerSaved);
  assert.deepEqual(storage.sets, [V4, V3, V3]);
});

test('种下旧设置后重新比较 V3，避免覆盖迁移期间另一页的生涯写入', () => {
  const initial = { ...defaults(), soundEnabled: false };
  const storage = store({ [V3]: initial });
  const hub = createHubStorage(storage, initial);
  const remote = { ...initial, matchResults: { other: 'BLUE' } };
  const write = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    write(key, value);
    if (key === V4) storage.records.set(V3, JSON.stringify(remote));
  };
  assert.deepEqual(hub.save({ ...initial, currentDate: '2017-01-02' }), {
    status: 'conflict', preferences: 'saved', campaign: 'conflict',
  });
  assert.deepEqual(storage.value(V3), remote);
  assert.deepEqual(storage.sets, [V4]);
});

test('旧页迁移不覆盖外部已存在的 V4，也不因 V3 冲突单独种下旧设置', () => {
  const initial = { ...defaults(), soundEnabled: false };
  const storage = store({ [V3]: initial });
  const hub = createHubStorage(storage, initial);
  storage.records.set(V3, JSON.stringify({ ...initial, matchResults: { other: 'BLUE' } }));
  assert.deepEqual(hub.save({ ...initial, currentDate: '2017-01-02' }), careerConflict);
  assert.deepEqual(storage.sets, []);
  const fresh = createHubStorage(storage, { ...initial, matchResults: { other: 'BLUE' } });
  const external = '{"soundEnabled":true}';
  storage.records.set(V4, external);
  assert.deepEqual(fresh.save({ ...initial, matchResults: { other: 'BLUE' }, currentDate: '2017-01-02' }), careerSaved);
  assert.equal(storage.records.get(V4), external);
  assert.deepEqual(storage.sets, [V3]);
});

test('saveLinked 任一 lane 基线冲突时两条都不写', () => {
  const initial = {
    ...defaults(),
    blueTeam: { team_tag: 'X' }, redTeam: { team_tag: 'Y' },
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
    povConfig: { enabled: true, side: 'BLUE' },
    soundEnabled: true,
  };
  const storage = store();
  const a = createHubStorage(storage, initial);
  const b = createHubStorage(storage, initial);
  assert.deepEqual(a.save({ ...initial, soundEnabled: false }, { preferencesOnly: true }), prefsSaved);
  const beforeV3 = storage.records.get(V3);
  const beforeV4 = storage.records.get(V4);
  const next = {
    ...initial,
    blueTeam: { team_tag: 'Y' }, redTeam: { team_tag: 'X' },
    controllers: { BLUE: 'LOCAL_SMART', RED: 'HUMAN' },
    povConfig: { enabled: true, side: 'RED' },
  };
  assert.deepEqual(b.saveLinked(next), { status: 'conflict', preferences: 'conflict', campaign: 'unchanged' });
  assert.equal(storage.records.get(V3), beforeV3);
  assert.equal(storage.records.get(V4), beforeV4);
  assert.deepEqual(readHubPreferences(storage).controllers, { BLUE: 'HUMAN', RED: 'LOCAL_SMART' });
});

test('saveLinked 正常时同时保存两条 lane；第二条写失败会回滚第一条', () => {
  const initial = {
    ...defaults(),
    blueTeam: { team_tag: 'X' }, redTeam: { team_tag: 'Y' },
    controllers: { BLUE: 'HUMAN', RED: 'LOCAL_SMART' },
    povConfig: { enabled: true, side: 'BLUE' },
    soundEnabled: true,
  };
  const next = {
    ...initial,
    blueTeam: { team_tag: 'Y' }, redTeam: { team_tag: 'X' },
    controllers: { BLUE: 'LOCAL_SMART', RED: 'HUMAN' },
    povConfig: { enabled: true, side: 'RED' },
  };
  const storage = store();
  const hub = createHubStorage(storage, initial);
  assert.deepEqual(hub.saveLinked(next), { status: 'saved', preferences: 'saved', campaign: 'saved' });
  assert.deepEqual(storage.value(V3).blueTeam, next.blueTeam);
  assert.deepEqual(storage.value(V4).controllers, next.controllers);
  assert.equal(storage.value(V4).povConfig.side, 'RED');

  const failing = store({ [V4]: { soundEnabled: true }, [V3]: { currentDate: '2017-01-01' } });
  const failingHub = createHubStorage(failing, initial);
  const beforeV4 = failing.records.get(V4);
  const beforeV3 = failing.records.get(V3);
  failing.writeErrors.add(V3);
  assert.deepEqual(failingHub.saveLinked(next), {
    status: 'unavailable', preferences: 'unavailable', campaign: 'unavailable',
  });
  assert.equal(failing.records.get(V4), beforeV4);
  assert.equal(failing.records.get(V3), beforeV3);
});
