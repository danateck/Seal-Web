import ExcelJS from "exceljs";
import fs from "node:fs";
import path from "node:path";
import { randomUUID as uid } from "node:crypto";
import {
  day,
  who,
  key,
  personalPattern,
  serialPattern,
  fieldError,
  actions,
  type State,
  type Table,
} from "../src/model";
import {
  check,
  audit,
  get,
  apply,
  validate,
  type Payload,
  InputError,
} from "./core";
import { folderCheck, errors } from "./store";
type Sheet = { headers: string[]; rows: string[][] };
export type ImportData = Record<Table, Sheet>;
export function headers(s: State, t: Table) {
  return [
    ...(t === "people"
      ? ["מספר אישי", "שם מלא", "יחידה", "תפקיד"]
      : [
          "מספר צ׳",
          "דגם",
          "מק״ט",
          "מספר אישי של מוסר",
          "תקינות",
          "תיאור תקלה",
        ]),
    ...s.config.fields[t].map((f) => f.name),
  ];
}
const titles = { items: "קליטת ציוד", people: "הוספת אנשים" };
async function workbook(s: State, json: string) {
  const w = new ExcelJS.Workbook();
  function sheet(title: string, cols: string[], rows: any[][]) {
    const sh = w.addWorksheet(title, {
      views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
    });
    sh.addRow(cols);
    sh.addRows(rows);
    sh.columns.forEach((c) => {
      c.width = 24;
      c.numFmt = "@";
    });
    const first = sh.getRow(1);
    first.font = { bold: true, color: { argb: "FFFFFFFF" } };
    first.height = 23;
    first.eachCell((c) => {
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF414932" },
      };
    });
    sh.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: cols.length },
    };
  }
  const { people, items, skus, models } = s;
  sheet(
    "ציוד",
    [
      "מספר צ׳",
      "דגם",
      "מק״ט",
      "תיאור",
      "מיקום",
      "מחזיק",
      "תקינות",
      "תקלה",
      "אביזרים",
      ...s.config.fields.items.map((f) => f.name),
    ],
    items.map((i) => [
      i.serial,
      get(models, i.model).name,
      get(skus, i.sku).key,
      get(skus, i.sku).description,
      i.archived ? "ארכיון" : i.holder ? "אצל לקוח" : "מחסן",
      i.holder ? who(get(people, i.holder)) : "",
      i.fault ? "לא עובד" : "עובד",
      i.fault,
      i.accessories.map((a) => a.name + (a.missing ? " (חסר)" : "")).join(", "),
      ...s.config.fields.items.map((f) => i.extra[f.id]),
    ]),
  );
  sheet(
    "אנשים",
    [
      "מספר אישי",
      "שם מלא",
      "יחידה",
      "תפקיד",
      "פעיל",
      "צוות",
      ...s.config.fields.people.map((f) => f.name),
    ],
    people.map((p) => [
      p.num,
      p.name,
      p.unit,
      p.role,
      !p.archived,
      p.staff,
      ...s.config.fields.people.map((f) => p.extra[f.id]),
    ]),
  );
  sheet(
    "מק״טים",
    ["מק״ט", "תיאור"],
    skus.map((x) => [x.key, x.description]),
  );
  sheet(
    "תהליכים",
    ["סוג", "מכשיר", "מבצע", "זמן", "מצב"],
    s.flows.map((f) => [
      actions[f.kind],
      f.draft?.serial || items.find((i) => i.id === f.item)?.serial,
      f.by,
      f.at,
      f.status,
    ]),
  );
  sheet(
    "יומן פעילות",
    ["פעולה", "נושא", "מבצע", "מועד", "רישום", "פרטים"],
    s.logs.map((l) => [
      l.title,
      l.subject,
      l.by,
      l.at,
      l.recorded,
      l.details.slice(0, 32000),
    ]),
  );
  for (const t of ["people", "items"] as const)
    sheet(titles[t], headers(s, t), []);
  const raw = w.addWorksheet("SEAL_Snapshot", { state: "veryHidden" });
  const data = Buffer.from(json).toString("base64");
  for (let i = 0; i < data.length; i += 30000)
    raw.addRow([data.slice(i, i + 30000)]);
  return Buffer.from(await w.xlsx.writeBuffer());
}
export async function createBackup(
  s: State,
  by: string,
  excel = false,
  auto = false,
) {
  const folder = s.config.folder;
  folderCheck(folder);
  const now = new Date(),
    when = now.toISOString(),
    format = excel ? "xlsx" : "json";
  const file =
    "SEAL_" +
    (auto ? "BeforeRestore" : "Backup") +
    "_" +
    day(now) +
    "_" +
    now.toTimeString().slice(0, 8).replaceAll(":", "-") +
    "_" +
    uid().slice(0, 8) +
    "." +
    format;
  const full = path.join(folder, file);
  const json = JSON.stringify({ version: 1, state: s, errors: errors() });
  const data = excel ? await workbook(s, json) : Buffer.from(json);
  fs.writeFileSync(full, data, { flag: "wx", flush: true });
  check(fs.readFileSync(full).equals(data), "אימות הגיבוי נכשל");
  s.backups.unshift({
    id: uid(),
    file,
    format,
    when,
    path: full,
    action: auto ? "לפני שחזור" : "גיבוי ידני",
    by,
  });
  audit(s, by, auto ? "גיבוי לפני שחזור" : "יצירת גיבוי", file, [], full);
  return file;
}
export async function readUpload(s: State, body: Payload) {
  try {
    const data = Buffer.from(body.file, "base64");
    let json = "";
    if (body.filename.toLowerCase().endsWith(".xlsx")) {
      const w = new ExcelJS.Workbook();
      await w.xlsx.load(data as any);
      if (body.mode === "import") {
        const out = {} as ImportData;
        for (const t of ["people", "items"] as const) {
          const sh =
            w.getWorksheet(titles[t]) ||
            w.getWorksheet(t === "people" ? "אנשים" : "ציוד");
          const cols = headers(s, t),
            rows: string[][] = [];
          if (sh) {
            const map = new Map<string, number>();
            sh.getRow(1).eachCell((c, i) =>
              map.set(
                c.text.trim().replace(/["”“]/g, "״").replaceAll("'", "׳"),
                i,
              ),
            );
            sh.eachRow((r, n) => {
              if (n > 1)
                rows.push(
                  cols.map((h) =>
                    map.has(h) ? r.getCell(map.get(h)!).text.trim() : "",
                  ),
                );
            });
          }
          out[t] = { headers: cols, rows };
        }
        check(
          out.people.rows.length + out.items.rows.length,
          "יש למלא את גיליונות הוספת אנשים או קליטת ציוד בקובץ הייצוא",
        );
        return { data: out };
      }
      const sh = w.getWorksheet("SEAL_Snapshot");
      check(sh, "לשחזור מלא נדרש קובץ גיבוי של SEAL");
      let b64 = "";
      sh.eachRow((r) => {
        b64 += r.getCell(1).text;
      });
      json = Buffer.from(b64, "base64").toString();
    } else {
      check(
        body.mode === "restore" &&
          body.filename.toLowerCase().endsWith(".json"),
        "נדרש קובץ מתאים",
      );
      json = data.toString("utf8");
    }
    const raw = JSON.parse(json);
    check(raw.version === 1, "גרסת גיבוי לא נתמכת");
    validate(raw.state);
    const candidate = raw.state as State;
    check(
      Array.isArray(raw.errors) &&
        raw.errors.every(
          (e: any) => typeof e.at === "string" && typeof e.message === "string",
        ),
      "יומן לא תקין",
    );
    return {
      candidate,
      errors: raw.errors as { at: string; message: string }[],
    };
  } catch (e) {
    if (e instanceof InputError) throw e;
    throw new InputError("קובץ לא קריא או מבנה נתונים לא תקין");
  }
}
export function importIssues(s: State, data: ImportData) {
  const nums = new Set(s.people.map((p) => p.num)),
    active = new Set(s.people.filter((p) => !p.archived).map((p) => p.num));
  const serials = new Set([
    ...s.items.filter((x) => !x.archived).map((x) => key(x.serial)),
    ...s.flows.flatMap((f) =>
      f.status === "open" && f.draft ? [key(f.draft.serial)] : [],
    ),
  ]);
  const issues: { people: string[]; items: string[] } = {
    people: [],
    items: [],
  };
  for (const t of ["people", "items"] as const)
    for (const row of data[t].rows) {
      const [a, b, c, d, e, f] = row,
        v: string[] = [];
      if (![a, b, c, d].every((x) => x?.trim())) v.push("שדות חובה חסרים");
      if (t === "people") {
        if (!personalPattern.test(a ?? "")) v.push("נדרשות לפחות 6 ספרות במספר האישי");
        if (nums.has(a)) v.push("מספר אישי כפול");
        nums.add(a);
        active.add(a);
      } else {
        if (!serialPattern.test(a ?? "")) v.push("מספר צ׳ חייב להכיל ספרות בלבד");
        if (serials.has(key(a))) v.push("מספר צ׳ כפול");
        serials.add(key(a));

        if (!s.models.some((m) => m.name === b)) v.push("דגם לא מוכר");
        if (!s.skus.some((m) => m.key === c)) v.push("מק״ט לא מוכר");
        if (!active.has(d)) v.push("המוסר לא פעיל");
        if (!["עובד", "לא עובד"].includes(e) || (e === "לא עובד" && !f?.trim()))
          v.push("בדקי תקינות ותיאור תקלה");
      }
      s.config.fields[t].forEach((field, i) => {
        const issue = fieldError(field, row[(t === "people" ? 4 : 6) + i]);
        if (issue) v.push(field.name + " " + issue);
      });
      issues[t].push(v.join(" · "));
    }
  return issues;
}
export function importRows(s: State, data: ImportData, actor: string) {
  const issues = importIssues(s, data);
  check(
    ![...issues.people, ...issues.items].some(Boolean),
    "יש לתקן את הנתונים ולבדוק שוב",
  );
  for (const t of ["people", "items"] as const)
    for (const row of data[t].rows) {
      const [a, b, c, d, e, f] = row,
        extra = Object.fromEntries(
          s.config.fields[t].map((field, i) => [
            field.id,
            row[(t === "people" ? 4 : 6) + i],
          ]),
        );
      if (t === "people")
        apply(s, {
          op: "person",
          actor,
          num: a,
          name: b,
          unit: c,
          role: d,
          extra,
        });
      else
        apply(s, {
          op: "intake",
          actor,
          serial: a,
          model: s.models.find((m) => m.name === b)!.id,
          sku: s.skus.find((m) => m.key === c)!.id,
          from: s.people.find((p) => p.num === d)!.id,
          broken: e === "לא עובד",
          fault: f,
          extra,
        });
    }
}
