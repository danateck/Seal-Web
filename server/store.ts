import { execFile } from "node:child_process";
import { MongoClient } from "mongodb";
import { randomUUID as uid } from "node:crypto";

import fs from "node:fs";
import path from "node:path";
import { homedir } from "node:os";
import { key, type State } from "../src/model";
import { empty, validate } from "./core";
const root = path.resolve(
  process.env.SEAL_HOME || path.join(homedir(), "SEAL-Data"),
);
fs.mkdirSync(root, { recursive: true });
const file = path.join(root, "errors.jsonl");
export function errors() {
  return fs.existsSync(file)
    ? fs
        .readFileSync(file, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((x) => JSON.parse(x))
        .reverse()
    : [];
}
export function clearErrors() {
  fs.writeFileSync(file, "");
}
export function report(e: unknown) {
  const line = {
    at: new Date().toISOString(),
    message: e instanceof Error ? e.message : String(e),
  };
  console.error(line);
  try {
    fs.appendFileSync(file, JSON.stringify(line) + "\n");
  } catch {
    console.error("Cannot write error log");
  }
}
const defaultFolder = path.join(root, "Backups");
export const stores = {
  people: ["SEAL_Clients", "people"],
  items: ["SEAL_Equipment", "devices"],
  skus: ["SEAL_SKUs", "catalog"],
  models: ["SEAL_Equipment", "models"],
  config: ["SEAL_System", "settings"],
  flows: ["SEAL_Workflows", "processes"],
  history: ["SEAL_Audit", "history"],
  logs: ["SEAL_Audit", "activity"],
  backups: ["SEAL_System", "backups"],
} as const;
type Key = keyof typeof stores;
type Row = { id: string; [field: string]: any };
type Change = { store: Key; id: string; row: Row | null };
const keys = Object.keys(stores) as Key[];
const mongoPort = Number(process.env.SEAL_MONGO_PORT || 27017);
function client() {
  return new MongoClient(
    "mongodb://127.0.0.1:" + mongoPort + "/?directConnection=true",
    {
      serverSelectionTimeoutMS: 1800,
      connectTimeoutMS: 1500,
      retryWrites: false,
      writeConcern: { w: "majority", j: true },
    },
  );
}
let db = client();
function coll(k: Key) {
  const [name, table] = stores[k];
  return db.db(name).collection<{ _id: string; [field: string]: any }>(table);
}
const journal = () =>
  db
    .db("SEAL_System")
    .collection<{ _id: string; chunk?: string; count?: number }>("commit");
export let current = empty(defaultFolder);
export let connected = false,
  tries = 0;
let lastTry = 0;
function rows(s: State, k: Key): Row[] {
  return k === "config" ? [s.config] : s[k];
}
function diff(a: State, b: State) {
  const ops: Change[] = [];
  for (const store of keys) {
    const old = new Map(rows(a, store).map((r) => [r.id, r]));
    for (const row of rows(b, store)) {
      if (JSON.stringify(row) !== JSON.stringify(old.get(row.id)))
        ops.push({ store, id: row.id, row });
      old.delete(row.id);
    }
    for (const id of old.keys()) ops.push({ store, id, row: null });
  }
  return ops;
}
// Standalone MongoDB has no cross-database transactions. Write the intent first,
// then replay idempotently after a crash before allowing any reads or writes.
// Index business identifiers separately from immutable history IDs.
function indexed(k: Key, row: Row) {
  if (k === "items")
    return {
      identity: (row.archived ? "archived:" : "active:") + key(row.serial),
    };
  if (k === "people") return { identity: row.num };
  if (k === "skus") return { identity: key(row.key) };
  if (k === "models") return { identity: key(row.name) };
  return {};
}
const indexedStores = new Set<Key>(["skus", "items", "people", "models"]);
async function replay(ops: Change[]) {
  for (const k of keys) {
    const changes = ops.filter((x) => x.store === k);
    // Release affected keys before replay so restores can safely exchange identifiers.
    if (changes.length && indexedStores.has(k))
      await coll(k).updateMany(
        { _id: { $in: changes.map((c) => c.id) } },
        { $unset: { identity: "" } },
      );
    const batch = changes.map(({ id, row }) =>
      row
        ? {
            replaceOne: {
              filter: { _id: id },
              replacement: { _id: id, ...row, ...indexed(k, row) },
              upsert: true,
            },
          }
        : { deleteOne: { filter: { _id: id } } },
    );
    if (batch.length) await coll(k).bulkWrite(batch);
  }
  await journal().deleteOne({ _id: "ready" });
  await journal().deleteMany({});
}
async function stop(err: unknown) {
  report(err);
  connected = false;
  lastTry = Date.now();
  await db.close().catch(report);
}
export async function save(s: State) {
  s.config.revision = current.config.revision + 1;
  if (s.config.hash) validate(s);
  const ops = diff(current, s);
  const buf = Buffer.from(JSON.stringify(ops));
  const chunks = [];
  for (let i = 0; i < buf.length; i += 4000000)
    chunks.push({
      _id: String(chunks.length),
      chunk: buf.subarray(i, i + 4000000).toString("base64"),
    });
  try {
    await journal().insertMany(chunks);
    await journal().insertOne({ _id: "ready", count: chunks.length });
    await replay(ops);
    current = s;
  } catch (e) {
    await stop(e);
    throw e;
  }
}
async function load() {
  const ready = await journal().findOne({ _id: "ready" });
  if (ready) {
    const parts = [];
    for (let i = 0; i < ready.count!; i++)
      parts.push(
        Buffer.from(
          (await journal().findOne({ _id: String(i) }))!.chunk!,
          "base64",
        ),
      );
    await replay(JSON.parse(Buffer.concat(parts).toString()));
  } else await journal().deleteMany({});
  const s = empty(defaultFolder);
  for (const k of keys) {
    const col = coll(k);
    await col.createIndex({ id: 1 }, { unique: true });
    if (indexedStores.has(k))
      await col.createIndex({ identity: 1 }, { unique: true, sparse: true });
    const data = await col
      .find({}, { projection: { _id: 0, identity: 0 } })
      .toArray();
    if (k === "config") {
      if (data.length) s.config = data[0] as unknown as State["config"];
      else fs.mkdirSync(defaultFolder, { recursive: true });
    } else Object.assign(s, { [k]: data });
  }
  if (s.config.hash) validate(s);
  else if (s.people.length || s.items.length)
    throw Error("SEAL settings missing");
  for (const list of [s.logs, s.history])
    list.sort((a, b) => b.recorded.localeCompare(a.recorded));
  s.backups.sort((a, b) => b.when.localeCompare(a.when));
  s.flows.reverse();
  current = s;
}
let nextServiceCheck = 0;
function requestServiceStart() {
  if (process.platform !== "win32" || process.env.SEAL_AUTO_START_MONGO !== "1" ||
      mongoPort !== 27017 || Date.now() < nextServiceCheck) return;
  nextServiceCheck = Date.now() + 60000;
  const shell = path.join(process.env.SystemRoot || "C:/Windows",
    "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const script = [
    "$ErrorActionPreference = 'Stop'",
    "$svc = Get-Service -Name 'MongoDB'",
    "if ($svc.Status -eq 'Stopped') { Start-Service -InputObject $svc }",
  ].join("; ");
  execFile(shell, ["-NoProfile", "-NonInteractive", "-Command", script],
    { windowsHide: true, timeout: 12000 }, (err) => {
      if (err) report(new Error("הפעלת שירות MongoDB נכשלה. יש לבדוק את שם השירות וההרשאות."));
    });
}
export async function probe(manual = false) {
  if (connected) {

    try {
      await db.db("SEAL_System").command({ ping: 1 });
    } catch (e) {
      tries = 0;
      await stop(e);
    }
    return;
  
  }
  if (manual) tries = 0;
  const delay = tries >= 5 ? 30000 : 9950;
  if (!manual && Date.now() - lastTry < delay) return;
  tries++;
  lastTry = Date.now();

  try {
    db = client();
    await db.connect();
    await load();
    connected = true;
    tries = 0;
  } catch (e) {
    const start = lastTry;
    await stop(e);
    lastTry = start;
    if (tries >= 5) requestServiceStart();
  }
}

export function folderCheck(folder: string) {
  if (!path.isAbsolute(folder) || /^[/\\]{2}/.test(folder))
    throw Error("נדרשת תיקייה מקומית עם נתיב מלא");
  const test = path.join(folder, ".seal-" + uid());
  fs.writeFileSync(test, "check", { flag: "wx" });
  fs.unlinkSync(test);
}
export function restoreErrors(rows: { at: string; message: string }[]) {
  fs.writeFileSync(
    file,
    rows
      .slice()
      .reverse()
      .map((x) => JSON.stringify(x) + "\n")
      .join(""),
  );
}
