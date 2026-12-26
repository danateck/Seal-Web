import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomUUID as uid } from "node:crypto";
import { ZodError } from "zod";
import {
  actor,
  admin,
  audit,
  apply,
  setup,
  InputError,
  check,
  get,
  str,
  type Payload,
} from "./core";
import {
  current,
  save,
  probe,
  tries,
  connected,
  folderCheck,
  report,
  errors,
  clearErrors,
  restoreErrors,
} from "./store";
import {
  createBackup,
  readUpload,
  importIssues,
  importRows,
  type ImportData,
} from "./backup";
import { recentWindow, who, type State } from "../src/model";
const port = 4317,
  host = "127.0.0.1";
let warning = "",
  tail = Promise.resolve(),
  preview:
    | {
        id: string;
        rev: number;
        filename: string;
        data?: ImportData;
        candidate?: State;
        errors?: { at: string; message: string }[];
        by: string;
      }
    | undefined;
function queue<T>(fn: () => Promise<T>) {
  const result = tail.then(fn);
  tail = result.then(
    () => {},
    () => {},
  );
  return result;
}
function checkFolder() {
  if (!connected) return;
  try {
    folderCheck(current.config.folder);
    warning = "";
  } catch (e) {
    if (!warning) report(e);
    warning =
      "תיקיית הגיבויים אינה זמינה לכתיבה. יש לבדוק אותה בניהול המערכת · " +
      current.config.folder;
  }
}
async function heartbeat(manual = false) {
  const prev = connected;
  await probe(manual);
  if (!prev && connected) checkFolder();
}
function view(rev?: number) {
  const { history, config, flows, logs, ...rest } = current,
    { hash, ...safe } = config;
  const status = { connected, tries, warning, setup: !hash };
  if (rev === config.revision) return status;
  return {
    ...status,
    state: {
      ...rest,
      config: safe,
      flows: flows.filter(
        (p) =>
          p.status === "open" ||
          (p.kind === "transfer" &&
            p.status === "done" &&
            Date.parse(p.ended!) > Date.now() - recentWindow),
      ),
      logs: logs.slice(0, 6),
    },
  };
}
async function api(b: Payload) {
  if (b.op === "state") return view(b.rev);
  if (b.op === "retry") {
    await heartbeat(true);
    return view();
  }
  if (b.op === "errors") return errors();
  if (b.op === "logs") {
    const source = b.ref
      ? current.history.filter((l) => l.refs.includes(b.ref))
      : current.logs;
    const since = Date.now() - recentWindow;
    const list = b.recent === true
      ? source.filter((entry) => Date.parse(entry.recorded) > since)
      : source;
    const start = Number(b.skip || 0);
    return {
      rows: list.slice(start, start + 30),
      more: list.length > start + 30,
    };
  }
  check(connected, "אין חיבור למסד הנתונים");
  if (b.op === "access") {
    check(current.config.hash, "נדרשת הגדרה ראשונית");
    admin(current, b.code);
    return { ok: true };
  }
  if (b.op === "identify") return { name: actor(current, b.actor).name };
  if (b.op === "open") {
    const row = get(current.backups, b.id);
    check(process.platform === "win32", "פתיחת תיקייה זמינה במחשב Windows");
    check(
      path.isAbsolute(row.path) &&
        !/^[/\\]{2}/.test(row.path) &&
        fs.existsSync(row.path),
      "הקובץ אינו זמין",
    );
    const proc = spawn("explorer.exe", ["/select,", path.resolve(row.path)], {
      detached: true,
      stdio: "ignore",
    });
    proc.on("error", report);
    proc.unref();
    return { ok: true };
  }
  check(
    b.rev === current.config.revision,
    "הנתונים השתנו. יש לרענן ולבדוק שוב",
  );
  let s = structuredClone(current),
    message = "הפעולה נשמרה בהצלחה";
  if (b.op === "setup") setup(s, b);
  else if (b.op === "theme") s.config.dark = !s.config.dark;
  else {
    const user = b.op === "review" ? null : actor(s, b.actor),
      by = user ? who(user) : "";
    if (b.op === "backup") {
      message = "נשמר הקובץ " + (await createBackup(s, by, !!b.excel));
    } else if (b.op === "preview") {
      admin(s, b.code);
      const filename = path.basename(str(b.filename));
      await createBackup(s, by, false, true);
      await save(s);
      const parsed = await readUpload(s, b);
      const p = (preview = {
        id: uid(),
        filename,
        by,
        rev: s.config.revision,
        ...parsed,
      });
      return {
        ...view(),
        id: p.id,
        data: parsed.data,
        issues: parsed.data ? importIssues(s, parsed.data) : undefined,
        summary: parsed.candidate
          ? {
              אנשים: parsed.candidate.people.length,
              מכשירים: parsed.candidate.items.length,
              תהליכים: parsed.candidate.flows.length,
              רשומות: parsed.candidate.logs.length,
              דגמים: parsed.candidate.models.map((x) => x.name).join(" · "),
              "מק״טים": parsed.candidate.skus.length,
            }
          : undefined,
      };
    } else if (b.op === "review" || b.op === "restore") {
      admin(s, b.code);
      const p = preview;
      check(
        p && p.id === b.token && p.rev === s.config.revision,
        "התצוגה פגה. יש לטעון מחדש את הקובץ",
      );
      if (p.data) {
        for (const t of ["people", "items"] as const)
          check(
            Array.isArray(b.data[t].rows) &&
              b.data[t].rows.every(
                (r: any) =>
                  Array.isArray(r) &&
                  r.length === p.data![t].headers.length &&
                  r.every((v: any) => typeof v === "string"),
              ),
            "מבנה שורות לא תקין",
          );
        if (b.op === "review") return { issues: importIssues(s, b.data) };
        importRows(s, b.data, user!.num);
      } else {
        check(p.candidate && b.op === "restore", "קובץ שחזור חסר");
        const before = s;
        s = structuredClone(p.candidate);
        // A snapshot must not silently replace the active administrator code.
        s.config.hash = before.config.hash;
        s.config.folder = before.config.folder;
        s.backups = [
          ...before.backups,
          ...s.backups.filter(
            (x) => !before.backups.some((y) => y.id === x.id),
          ),
        ];
      }
      const label = p.data ? "ייבוא Excel" : "שחזור מלא";
      s.backups.unshift({
        id: uid(),
        file: p.filename,
        format: p.filename.split(".").pop()!,
        when: new Date().toISOString(),
        by,
        action: label,
        path: "קובץ שנבחר במחשב",
      });
      audit(
        s,
        by,
        label,
        p.filename,
        [],
        { יוצר_גיבוי: p.by },
        undefined,
        true,
      );
      await save(s);
      preview = undefined;
      if (p.errors) restoreErrors(p.errors);
      return { ...view(), message: label + " הושלם בהצלחה" };
    } else if (b.op === "clearErrors") {
      admin(s, b.code);
      audit(
        s,
        by,
        "ניקוי יומן השגיאות",
        "",
        [],
        errors().length,
        undefined,
        true,
      );
      await save(s);
      clearErrors();
      return { ...view(), message };
    } else {
      if (b.op === "folder") {
        admin(s, b.code);
        folderCheck(str(b.folder));
      }
      apply(s, b);
    }
  }
  await save(s);
  checkFolder();
  return { ...view(), message };
}
const server = http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json;charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  );
  try {
    check(
      req.headers.host === host + ":" + port ||
        req.headers.host === "localhost:" + port,
      "כתובת לא מורשית",
    );
    if (req.url === "/api" && req.method === "POST") {
      check(
        req.headers["content-type"] === "application/json" &&
          (!req.headers.origin ||
            [
              "http://127.0.0.1:4317",
              "http://localhost:4317",
              "http://127.0.0.1:5173",
            ].includes(req.headers.origin)),
        "מקור לא מורשה",
      );
      const buffers = [];
      for await (const chunk of req) buffers.push(chunk);
      const b = JSON.parse(Buffer.concat(buffers).toString());
      res.end(JSON.stringify(await queue(() => api(b))));
      return;
    }
    const file = req.url === "/" ? "index.html" : req.url!.slice(1);
    if (
      req.method !== "GET" ||
      !/^(index\.html|assets\/[\w.-]+\.js|[\w-]+\.woff2)$/.test(file) ||
      !fs.existsSync("dist/" + file)
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader(
      "Content-Type",
      file.endsWith("html")
        ? "text/html;charset=utf-8"
        : file.endsWith("js")
          ? "text/javascript"
          : "font/woff2",
    );
    res.end(fs.readFileSync("dist/" + file));
  } catch (e) {
    const bad =
      e instanceof InputError ||
      e instanceof ZodError ||
      e instanceof SyntaxError;
    if (!bad) {
      report(e);
      checkFolder();
    }
    res.statusCode = bad ? 400 : 500;
    res.end(
      JSON.stringify({
        error:
          e instanceof InputError
            ? e.message
            : bad
              ? "יש לבדוק את השדות והערכים"
              : "פעולה טכנית נכשלה. בדקי את יומן השגיאות",
      }),
    );
  }
});
server.listen(port, host, () => {
  console.log("SEAL  http://127.0.0.1:4317");
  queue(() => heartbeat()).catch(report);
  setInterval(() => queue(() => heartbeat()).catch(report), 1000);
});
