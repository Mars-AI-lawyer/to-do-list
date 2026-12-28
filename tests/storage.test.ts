import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataStore } from '../src/main/store/dataStore';
import { decodeTasks } from '../src/main/store/taskData';
import type { Task } from '../src/shared/types';

function fixture(t: TestContext) {
  const dir = fs.mkdtempSync(join(tmpdir(), 'todo-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'tasks.json');
  const backups = join(dir, 'backups');
  const store = () => new DataStore<Task[]>([], decodeTasks, error => { throw error; });
  const snapshots = () => fs.readdirSync(backups).sort().map(name => join(backups, name));
  const read = (name = file) => fs.readFileSync(name, 'utf8');
  return { dir, file, store, snapshots, read };
}

const source = '[{"title":"示例","completed":false}]';

test('启动和无更改退出保留原文件，重复启动不重复备份', t => {
  const { dir, file, store, snapshots, read } = fixture(t);
  fs.writeFileSync(file, source);
  const inode = fs.statSync(file).ino;
  for (let i = 0; i < 2; i++) {
    const db = store();
    assert.ok(db.init(dir, () => false));
    assert.equal(db.getData()[0].status, 'active');
    db.flush();
  }
  assert.equal(fs.statSync(file).ino, inode);
  assert.equal(read(), source);
  assert.deepEqual(snapshots().map(read), [source]);
});

test('立即退出合并连续修改，正常定时保存，保留最近十份', async t => {
  const { dir, store, snapshots, read } = fixture(t);
  const db = store();
  db.init(dir, () => false);
  db.update(() => decodeTasks(JSON.parse(source)));
  db.update(tasks => { tasks[0].title = '最后一次修改'; });
  db.flush();
  assert.equal(JSON.parse(read())[0].title, '最后一次修改');
  db.update(tasks => { tasks[0].title = '定时保存'; });
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.equal(JSON.parse(read())[0].title, '定时保存');
  for (let i = 0; i < 12; i++) {
    db.update(tasks => { tasks[0].title = String(i); });
    db.flush();
  }
  assert.equal(snapshots().length, 10);
  assert.equal(read(snapshots()[9]), read());
  assert.equal(JSON.parse(read(snapshots()[0]))[0].title, '2');
});

test('跳过无效备份，取消不写盘，确认后保留损坏原件，也支持缺失文件恢复', t => {
  const { dir, file, store, snapshots, read } = fixture(t);
  fs.writeFileSync(file, source);
  const db = store();
  db.init(dir, () => false);
  db.update(() => []);
  db.flush();
  fs.writeFileSync(snapshots()[1], '[{}]');
  fs.writeFileSync(file, '{');
  assert.equal(store().init(dir, () => false), false);
  assert.equal(read(), '{');
  assert.ok(store().init(dir, (_, tasks) => tasks.length === 1));
  assert.equal(read(), source);
  const damaged = fs.readdirSync(dir).find(name => name.endsWith('.damaged'));
  assert.ok(damaged);
  assert.equal(read(join(dir, damaged)), '{');
  fs.unlinkSync(file);
  assert.ok(store().init(dir, () => true));
  assert.equal(read(), source);
});

test('没有可用备份时拒绝加载异常数据', t => {
  const { dir, file, store, read } = fixture(t);
  for (const raw of ['', 'null', '{}', '[null]', '[{"title":"x","status":"bad"}]']) {
    fs.writeFileSync(file, raw);
    assert.throws(() => store().init(dir, () => true), /未找到有效备份/);
    assert.equal(read(), raw);
  }
});

test('外部修改不覆盖，失败后可以重试', t => {
  const { dir, file, store, read } = fixture(t);
  fs.writeFileSync(file, source);
  const db = store();
  db.init(dir, () => false);
  db.update(() => []);
  fs.writeFileSync(file, 'external');
  assert.throws(() => db.flush(), /暂停写入/);
  assert.equal(read(), 'external');
  fs.writeFileSync(file, source);
  db.flush();
  assert.equal(read(), '[]');
});
