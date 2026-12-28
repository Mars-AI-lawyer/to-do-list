import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';

const MAX_BACKUPS = 10;

function readOptional(file: string): string | undefined {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

function atomicWrite(file: string, data: string) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, data, { flag: 'wx', mode: 0o600, flush: true });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

export class DataStore<T> {
  private timer?: NodeJS.Timeout;
  private dirty = false;
  private original?: string;
  private file = '';
  private backups = '';

  constructor(
    private cache: T,
    private decode: (value: unknown) => T,
    private onError: (error: unknown) => void,
  ) {}

  private snapshots() {
    return fs.readdirSync(this.backups)
      .filter(name => /^tasks-\d{13}\.json$/.test(name))
      .sort().reverse();
  }

  private snapshot(data: string) {
    const names = this.snapshots();
    if (names.length && readOptional(path.join(this.backups, names[0])) === data) return;
    const last = names.length ? Number(names[0].slice(6, -5)) : 0;
    const stamp = Math.max(Date.now(), last + 1);
    atomicWrite(path.join(this.backups, `tasks-${stamp}.json`), data);
    for (const name of names.slice(MAX_BACKUPS - 1)) {
      fs.unlinkSync(path.join(this.backups, name));
    }
  }

  private parse(data: string): T | undefined {
    try {
      return this.decode(JSON.parse(data));
    } catch {
      return undefined;
    }
  }

  init(dir: string, approve: (name: string, value: T) => boolean): boolean {
    this.file = path.join(dir, 'tasks.json');
    this.backups = path.join(dir, 'backups');
    fs.mkdirSync(this.backups, { recursive: true, mode: 0o700 });
    this.original = readOptional(this.file);
    if (this.original !== undefined) {
      const current = this.parse(this.original);
      if (current !== undefined) {
        this.cache = current;
        this.snapshot(this.original);
        return true;
      }
    }

    const names = this.snapshots();
    if (this.original === undefined && !names.length) return true;
    for (const name of names) {
      const data = readOptional(path.join(this.backups, name));
      if (data === undefined) continue;
      const recovered = this.parse(data);
      if (recovered === undefined) continue;
      if (!approve(name, recovered)) return false;
      this.checkOriginal();
      if (this.original !== undefined) {
        fs.copyFileSync(this.file, this.file + '.' + randomUUID() + '.damaged', fs.constants.COPYFILE_EXCL);
      }
      atomicWrite(this.file, data);
      this.original = data;
      this.cache = recovered;
      return true;
    }
    throw new Error('任务文件异常，未找到有效备份。已停止加载，原文件保持不变。');
  }

  getData(): T {
    return this.cache;
  }

  update(mutator: (draft: T) => T | void): void {
    const next = mutator(this.cache);
    if (next !== undefined) this.cache = next;
    this.dirty = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      try {
        this.flush();
      } catch (error) {
        this.onError(error);
      }
    }, 300);
  }

  private checkOriginal() {
    if (readOptional(this.file) !== this.original) {
      throw new Error('磁盘上的任务文件已被其他程序更改，已暂停写入以免覆盖。');
    }
  }

  // 小型本地任务文件串行提交，避免退出时和定时写入争用同一文件。
  flush() {
    clearTimeout(this.timer);
    if (!this.dirty) return;
    const data = JSON.stringify(this.cache, null, 2);
    this.checkOriginal();
    if (data !== this.original) {
      atomicWrite(this.file, data);
      this.original = data;
    }
    this.snapshot(data);
    this.dirty = false;
  }
}
