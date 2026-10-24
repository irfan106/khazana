/* eslint-disable */
/* In-memory stand-ins for the native modules the backup / file-store code touches. */

// ---------- expo-file-system (new File / Directory API subset) ----------
const files = new Map(); // path -> Uint8Array
const dirs = new Set(['/doc', '/cache']);
const faults = { write: null, move: null }; // (path) => boolean -> throw
const writes = { count: 0 };

const join = (...parts) => parts.join('/').replace(/\/+/g, '/');
const toPath = (parent, names) =>
  join(typeof parent === 'string' ? parent.replace(/^file:\/\//, '') : parent.path, ...names);

class Directory {
  constructor(parent, ...names) {
    this.path = toPath(parent, names);
  }
  get uri() {
    return `file://${this.path}/`;
  }
  get name() {
    return this.path.split('/').pop();
  }
  get exists() {
    return dirs.has(this.path);
  }
  create() {
    dirs.add(this.path);
  }
  delete() {
    for (const p of [...files.keys()]) if (p.startsWith(`${this.path}/`)) files.delete(p);
    for (const d of [...dirs]) if (d === this.path || d.startsWith(`${this.path}/`)) dirs.delete(d);
  }
  list() {
    const out = [];
    for (const p of files.keys()) {
      const rest = p.slice(this.path.length + 1);
      if (p.startsWith(`${this.path}/`) && !rest.includes('/')) out.push(new File(p));
    }
    for (const d of dirs) {
      const rest = d.slice(this.path.length + 1);
      if (d.startsWith(`${this.path}/`) && rest && !rest.includes('/')) out.push(new Directory(d));
    }
    return out;
  }
  createFile(name) {
    const file = new File(this, name);
    file.create();
    return file;
  }
  static async pickDirectoryAsync() {
    const dir = new Directory('/picked');
    dir.create();
    return dir;
  }
}

class File {
  constructor(parent, ...names) {
    this.path = toPath(parent, names);
  }
  get uri() {
    return `file://${this.path}`;
  }
  get name() {
    return this.path.split('/').pop();
  }
  get exists() {
    return files.has(this.path);
  }
  get size() {
    return files.get(this.path)?.length ?? 0;
  }
  get parentDirectory() {
    return new Directory(this.path.split('/').slice(0, -1).join('/'));
  }
  create() {
    if (!dirs.has(this.parentDirectory.path)) throw new Error(`no dir ${this.parentDirectory.path}`);
    files.set(this.path, new Uint8Array());
  }
  write(bytes) {
    writes.count += 1;
    if (faults.write && faults.write(this.path, writes.count)) throw new Error('ENOSPC: disk full');
    files.set(this.path, new Uint8Array(bytes));
  }
  async bytes() {
    if (!files.has(this.path)) throw new Error(`ENOENT ${this.path}`);
    return new Uint8Array(files.get(this.path));
  }
  delete() {
    files.delete(this.path);
  }
  moveSync(dest) {
    if (faults.move && faults.move(this.path)) throw new Error('process killed during move');
    files.set(dest.path, files.get(this.path));
    files.delete(this.path);
  }
}

const Paths = { document: new Directory('/doc'), cache: new Directory('/cache') };

function resetFs() {
  files.clear();
  dirs.clear();
  dirs.add('/doc');
  dirs.add('/cache');
  faults.write = null;
  faults.move = null;
  writes.count = 0;
}

module.exports = { fs: { File, Directory, Paths }, files, dirs, faults, writes, resetFs };
