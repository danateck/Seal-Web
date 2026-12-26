import {
  randomUUID as uid,
  randomBytes,
  createHash,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { masterDigest } from "./master";
import {
  personalPattern,
  serialPattern,
  actions,
  approver,
  columns,
  available,
  kinds,
  day,
  next,
  who,
  key,
  fieldError,
  validDate,
  schema,
  fieldSchema,
  stepSchema,
  type State,
  type Table,
  type Flow,
  type Kind,
  type Person,
  type Item,
  type Log,
} from "../src/model";
export class InputError extends Error {}
export function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new InputError(msg);
}
export function str(v: unknown, msg = "יש למלא את כל שדות החובה") {
  check(typeof v === "string" && v.trim(), msg);
  return v.trim();
}
export function get<T extends { id: string }>(xs: T[], id: string) {
  const x = xs.find((x) => x.id === id);
  check(x, "הרשומה לא נמצאה");
  return x;
}
export function hash(code: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(str(code), salt, 32).toString("hex");
}
function personalNumber(value: unknown) {
  const num = str(value);
  check(personalPattern.test(num), "מספר אישי חייב להכיל לפחות 6 ספרות בלבד");
  return num;
}
function equipmentNumber(value: unknown) {
  const serial = str(value);
  check(serialPattern.test(serial), "מספר צ׳ חייב להכיל ספרות בלבד");
  return serial;
}
function isMaster(pin: string) {
  return timingSafeEqual(
    createHash("sha256").update(pin).digest(),
    Buffer.from(masterDigest, "hex"),
  );
}
export function admin(s: State, code: string) {
  const [salt, digest] = s.config.hash.split(":");
  const pin = str(code, "נדרש קוד מנהל");
  check(
    isMaster(pin) ||
      timingSafeEqual(scryptSync(pin, salt, 32), Buffer.from(digest, "hex")),
    "קוד המנהל שגוי",

  );
}
export function actor(s: State, num: string) {
  const p = s.people.find((p) => p.num === str(num) && !p.archived && p.staff);
  check(p, "המספר האישי אינו של איש צוות לוגיסטי פעיל");
  return p;
}
export function empty(folder: string): State {
  const layout = (t: Table) =>
    Object.keys(columns[t]).map((key) => ({ key, visible: true }));
  const lists = Object.fromEntries(
    kinds.map((k) => [
      k,
      [{ id: uid(), role: "אפסנאי", person: "", name: "" }],
    ]),
  ) as State["config"]["lists"];
  return {
    config: {
      id: uid(),
      revision: 0,
      hash: "",
      folder,
      dark: false,
      fields: { items: [], people: [] },
      lists,
      layouts: { items: layout("items"), people: layout("people") },
    },
    items: [],
    people: [],
    models: [],
    skus: [],
    flows: [],
    logs: [],
    history: [],
    backups: [],
  };
}
export function unique(xs: string[], msg: string) {
  check(new Set(xs.map(key)).size === xs.length, msg);
}
export function validate(s: State) {
  check(
    schema.safeParse(s).success &&
      /^[0-9a-f]{32}:[0-9a-f]{64}$/.test(s.config.hash),
    "מבנה נתונים שגוי. בדקי את שדות החובה ואת המספרים האישיים",
  );
  for (const [k, xs] of Object.entries(s))
    if (Array.isArray(xs))
      unique(
        xs.map((x) => x.id),
        "מזהה כפול " + k,
      );
  check(
    s.people.some((p) => p.staff && !p.archived),
    "חייב להישאר לפחות איש צוות פעיל אחד",
  );
  unique(
    s.people.map((p) => p.num),
    "המספר האישי תפוס, כולל בארכיון",
  );
  unique(
    s.models.map((m) => m.name),
    "הדגם כבר קיים",
  );
  unique(
    s.skus.map((m) => m.key),
    "המק״ט כבר קיים",
  );
  const pending = s.flows.filter((f) => f.status === "open");
  unique(
    pending.map((p) => p.item),
    "כבר קיים תהליך פתוח למכשיר",
  );
  const items = [
    ...s.items,
    ...pending.flatMap((f) => (f.draft ? [f.draft] : [])),
  ];
  unique(
    items.map((x) => x.id),
    "מזהה מכשיר כפול",
  );
  for (const flag of [false, true])
    unique(
      items.filter((i) => i.archived === flag).map((i) => i.serial),
      flag ? "מספר צ׳ כבר קיים בארכיון" : "מספר צ׳ כבר פעיל או ממתין לקליטה",
    );
  for (const x of items) {
    get(s.models, x.model);
    get(s.skus, x.sku);
    if (x.holder)
      check(
        !x.archived && !get(s.people, x.holder).archived,
        "ציוד מחייב מחזיק פעיל",
      );
    unique(
      x.accessories.map((a) => a.id),
      "אביזר כפול",
    );
  }
  for (const k of kinds) {
    const steps = s.config.lists[k];
    unique(
      steps.map((x) => x.id),
      "שלב כפול",
    );
    for (const step of steps)
      if (step.person) {
        const p = get(s.people, step.person);
        check(p.staff && !p.archived, "יש להחליף תחילה מאשר משויך בצ׳קליסט");
      }
  }
  for (const f of pending) {
    check(!!next(f), "חסר שלב ממתין");
    if (f.kind === "intake")
      check(
        !!f.from &&
          f.draft?.id === f.item &&
          !f.draft.archived &&
          !f.draft.holder &&
          !f.draft.accessories.length,
        "קליטה לא תקינה",
      );
    else {
      const device = get(s.items, f.item);
      check(
        !device.archived && device.holder === f.from,
        "מצב הציוד אינו תואם לתהליך",
      );
      check(
        ["transfer", "back"].includes(f.kind) === Boolean(f.from),
        "מוסר לא תקין",
      );
      check(f.kind === "archive" ? !f.to : !!f.to, "יעד לא תקין");
    }
    check(
      JSON.stringify(f.steps) === JSON.stringify(s.config.lists[f.kind]),
      "שלבי אישור לא מעודכנים",
    );
    for (const id of [f.to, f.from])
      if (id) check(!get(s.people, id).archived, "האדם משתתף בתהליך פתוח");
    if (f.kind === "back")
      check(get(s.people, f.to!).staff, "נדרש איש צוות מקבל");
  }
  for (const t of ["people", "items"] as const) {
    const fs = s.config.fields[t],
      ls = s.config.layouts[t];
    unique(
      [...Object.values(columns[t]), ...fs.map((f) => f.name)],
      "שם עמודה כפול",
    );
    unique(
      ls.map((l) => l.key),
      "עמודה כפולה",
    );
    check(
      ls.some((l) => l.visible) &&
        [...Object.keys(columns[t]), ...fs.map((f) => f.id)].sort().join() ===
          ls
            .map((l) => l.key)
            .sort()
            .join(),
      "יש לבחור עמודות תקינות ולהשאיר לפחות אחת גלויה",
    );
  }
}
export type Payload = Record<string, any>;
export function extras(
  s: State,
  t: Table,
  b: Payload,
  old: Record<string, string> = {},
) {
  const out = { ...old };
  for (const f of s.config.fields[t]) {
    const v = String(b?.[f.id] ?? "").trim(),
      error = fieldError(f, v);
    check(!error, f.name + " · " + error);
    out[f.id] = v;
  }
  return out;
}
export function audit(
  s: State,
  by: string,
  title: string,
  subject = "",
  refs: string[] = [],
  details: unknown = "",
  at = new Date().toISOString(),
  protectedOp = false,
) {
  const entry: Log = {
    by,
    title,
    subject,
    refs,
    details:
      typeof details === "string" ? details : JSON.stringify(details, null, 2),
    at,
    recorded: new Date().toISOString(),
    id: uid(),
    admin: protectedOp,
  };
  s.logs.unshift(entry);
  if (refs.length) s.history.unshift(structuredClone(entry));
}
export function setup(s: State, b: Payload) {
  check(!s.config.hash && !s.people.length, "המערכת כבר הוגדרה");
  const p: Person = {
    id: uid(),
    num: personalNumber(b.num),
    name: str(b.name),
    role: "אפסנאי",
    unit: str(b.unit),
    staff: true,
    archived: false,
    notes: [],
    extra: {},
  };
  check(!isMaster(str(b.code)), "יש לבחור קוד מנהל אחר");
  s.config.hash = hash(b.code);
  s.people.push(p);
  audit(s, who(p), "הגדרה ראשונית", who(p), [p.id]);
}
const snapshot = <T>(x: T) => structuredClone(x);
export function apply(s: State, b: Payload) {
  const user = actor(s, b.actor),
    by = who(user),
    c = s.config;
  let at = new Date().toISOString(),
    priv = false;
  function secure() {
    if (!priv) admin(s, b.code);
    priv = true;
  }
  if (b.at) {
    check(b.op !== "intake", "לקליטה תאריך אוטומטי בלבד");
    const t = Date.parse(b.at);
    check(
      /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(b.at) &&
        validDate(b.at.slice(0, 10)) &&
        t <= Date.now() &&
        t >= 0 &&
        new Date(t).getHours() === +b.at.slice(11, 13),
      "מועד לא תקין או עתידי",
    );
    if (Date.now() - t > 48 * 3600000) secure();
    at = new Date(t).toISOString();
  }
  function log(
    title: string,
    subject = "",
    refs: string[] = [],
    info: unknown = "",
  ) {
    audit(s, by, title, subject, refs, info, at, priv);
  }
  const table: Table = b.table === "people" ? "people" : "items";
  const active = (id: string) => {
    const p = get(s.people, id);
    check(!p.archived, "יש לשחזר את האדם מהארכיון");
    return p;
  };
  const editable = () => {
    const x = get(s.items, b.id);
    check(!x.archived, "פריט בארכיון אינו ניתן לשינוי");
    check(
      !s.flows.some((f) => f.status === "open" && f.item === x.id),
      "יש לסיים תחילה את תהליך האישור",
    );
    return x;
  };
  const fault = () => (b.broken ? str(b.fault, "חובה להזין תיאור תקלה") : "");
  function describe(x: Item) {
    return {
      ...x,
      model: get(s.models, x.model).name,
      sku: get(s.skus, x.sku).key,
      holder: x.holder ? who(get(s.people, x.holder)) : "מחסן",
    };
  }
  function complete(f: Flow) {
    const x = f.draft || get(s.items, f.item);
    const before = f.draft ? null : describe(x);
    if (f.kind === "intake") {
      s.items.push(x);
      delete f.draft;
    }
    if (f.kind === "issue" || f.kind === "transfer")
      x.holder = active(f.to!).id;
    if (f.kind === "back") x.holder = null;
    if (f.kind === "archive") x.archived = true;
    x.accessories = snapshot(f.gear);
    f.status = "done";
    f.ended = new Date().toISOString();
    log(
      actions[f.kind] + " הושלמה",
      x.serial,
      [x.id, ...([f.from, f.to].filter(Boolean) as string[])],
      {
        לפני: before,
        אחרי: describe(x),
        אישורים: f.done,
        יוזם: f.by,
        תאריך_אירוע: f.at,
      },
    );
  }
  if (kinds.includes(b.op)) {
    const kind = b.op as Kind;
    let x: Item,
      from: string | null = null,
      to: string | null = null;
    if (kind === "intake") {
      from = active(b.from).id;
      x = {
        id: uid(),
        serial: equipmentNumber(b.serial),
        model: b.model,
        sku: b.sku,
        holder: null,
        archived: false,
        received: day(),
        fault: fault(),
        extra: extras(s, "items", b.extra),
        accessories: [],
        notes: [],
      };
      at = x.received;
    } else {
      x = editable();
      from = x.holder;
      check(
        Boolean(from) === (kind === "transfer" || kind === "back"),
        "הפעולה אינה מתאימה למיקום הנוכחי",
      );
      if (kind === "archive")
        check(
          !s.items.some((i) => i.archived && key(i.serial) === key(x.serial)),
          "מספר צ׳ כבר בארכיון",
        );
      if (kind === "transfer")
        check(from === b.from, "יש לבחור את המחזיק הנוכחי");
      if (kind !== "archive") {
        const target = active(b.to);
        to = target.id;
        if (kind === "back") check(target.staff, "רק איש צוות רשאי לקבל במחסן");
        else check(to !== from, "נדרש מקבל אחר");
      }
    }
    const gear = snapshot(x.accessories);
    if (kind === "issue" || kind === "back")
      for (const a of gear) {
        const v = b.gear?.[a.id];
        if (kind === "issue")
          check(typeof v === "boolean", "יש לבדוק כל אביזר");
        if (typeof v === "boolean") a.missing = v;
      }
    const f: Flow = {
      id: uid(),
      by,
      at,
      kind,
      item: x.id,
      from,
      to,
      gear,
      steps: snapshot(c.lists[kind]),
      done: [],
      status: "open",
      ...(kind === "intake" ? { draft: x } : {}),
    };
    s.flows.unshift(f);
    log(
      "פתיחת תהליך · " + actions[kind],
      x.serial,
      [x.id, ...([from, to].filter(Boolean) as string[])],
      {
        ציוד: describe(x),
        מאת: from ? who(active(from)) : "מחסן",
        אל: to ? who(active(to)) : kind === "archive" ? "ארכיון" : "מחסן",
        אביזרים: gear,
        ממתין: approver(next(f)),
      },
    );
    return;
  }
  switch (b.op) {
    case "approve":
    case "reject": {
      const f = get(s.flows, b.id),
        step = next(f);
      check(
        f.status === "open" && step && step.id === b.step,
        "שלב זה כבר אינו פעיל",
      );
      check(
        step.person ? step.person === user.id : step.role === user.role,
        "רק המאשר שהוגדר לשלב זה יכול לבצע את הפעולה",
      );
      const x = f.draft || get(s.items, f.item);
      const ok = b.op === "approve";
      log(
        (ok ? "אישור" : "דחייה") + " · " + actions[f.kind],
        x.serial,
        [x.id, ...([f.from, f.to].filter(Boolean) as string[])],
        approver(step),
      );
      if (!ok) {
        f.status = "rejected";
        f.ended = new Date().toISOString();
        break;
      }
      f.done.push({ ...step, actor: by, when: at });
      if (!next(f)) complete(f);
      break;
    }
    case "person": {
      const old = b.id ? get(s.people, b.id) : null;
      if (old) check(!old.archived, "יש לשחזר את האדם תחילה");
      const p: Person = {
        id: old?.id || uid(),
        name: str(b.name),
        num: personalNumber(b.num),
        role: str(b.role),
        unit: str(b.unit),
        staff: !!b.staff,
        extra: extras(s, "people", b.extra, old?.extra),
        notes: old?.notes || [],
        archived: false,
      };
      if (
        (old && (old.name !== p.name || old.num !== p.num)) ||
        p.staff !== (old?.staff || false) ||
        (old?.staff && p.role !== old.role)
      )
        secure();
      if (old && old.num !== p.num)
        check(b.confirmNumber === true, "נא לאשר את שינוי המספר האישי");
      log(old ? "עדכון אדם" : "הוספת אדם", who(p), [p.id], {
        לפני: old,
        אחרי: p,
      });
      if (old) Object.assign(old, p);
      else s.people.push(p);
      for (const k of kinds)
        for (const step of c.lists[k])
          if (step.person === p.id) step.name = p.name;
      for (const f of s.flows.filter((f) => f.status === "open"))
        for (const step of f.steps)
          if (step.person === p.id) step.name = p.name;
      break;
    }
    case "togglePerson": {
      const p = get(s.people, b.id);
      check(!available(s, p.id).length, "יש להחזיר או להעביר תחילה את הציוד");
      if (p.staff && !p.archived) secure();
      p.archived = !p.archived;
      log(p.archived ? "ארכוב אדם" : "שחזור אדם", who(p), [p.id]);
      break;
    }
    case "edit":
    case "fault":
    case "gear": {
      const x = editable(),
        before = snapshot(describe(x));
      if (b.op === "edit") {
        secure();
        Object.assign(x, {
          serial: equipmentNumber(b.serial),
          model: b.model,
          sku: b.sku,
          extra: extras(s, "items", b.extra, x.extra),
        });
      }
      if (b.op === "fault") x.fault = fault();
      if (b.op === "gear") {
        if (!b.accessory)
          x.accessories.push({ id: uid(), name: str(b.name), missing: false });
        else {
          const a = get(x.accessories, b.accessory);
          if (b.remove) {
            secure();
            x.accessories = x.accessories.filter((g) => g !== a);
          } else a.missing = !a.missing;
        }
      }
      log(
        b.op === "edit"
          ? "עדכון פרטים"
          : b.op === "fault"
            ? "שינוי תקינות"
            : b.remove
              ? "הסרת אביזר"
              : "עדכון אביזרים",
        x.serial,
        [x.id, ...(x.holder ? [x.holder] : [])],
        { לפני: before, אחרי: describe(x) },
      );
      break;
    }
    case "note": {
      const r = table === "people" ? get(s.people, b.id) : get(s.items, b.id);
      check(!r.archived, "רשומת ארכיון לקריאה בלבד");
      const old = b.note ? get(r.notes, b.note) : null,
        prior = snapshot(old);
      if (b.remove) {
        check(old, "הערה לא נמצאה");
        r.notes = r.notes.filter((n) => n !== old);
      } else if (old) {
        old.versions.push({ at: old.at, body: old.body, author: old.author });
        Object.assign(old, { author: by, body: str(b.body), at });
      } else
        r.notes.push({
          id: uid(),
          body: str(b.body),
          at,
          author: by,
          versions: [],
        });
      log(
        b.remove ? "מחיקת הערה" : old ? "עריכת הערה" : "הוספת הערה",
        "serial" in r ? r.serial : who(r),
        [r.id],
        { לפני: prior, אחרי: b.remove ? null : old || r.notes.at(-1) },
      );
      break;
    }
    default: {
      secure();
      switch (b.op) {
        case "catalog": {
          const sku = b.skuMode === true,
            xs = sku ? s.skus : s.models;
          const old = b.id ? xs.find((m) => m.id === b.id) : null;
          check(!b.id || old, "רשומה חסרה");
          const refs = s.items
            .filter((x) => old && (sku ? x.sku : x.model) === old.id)
            .map((x) => x.id);
          const value = b.remove
            ? null
            : sku
              ? { key: str(b.key), description: str(b.description) }
              : { name: str(b.name) };
          log(
            (b.remove ? "מחיקת " : old ? "עדכון " : "הוספת ") +
              (sku ? "מק״ט" : "דגם"),
            sku ? "קטלוג מק״טים" : "דגמים",
            refs,
            { לפני: old, אחרי: value },
          );
          if (b.remove) {
            check(old && !refs.length, "לא ניתן להסיר רשומה משויכת");
            xs.splice(xs.indexOf(old as never), 1);
          } else if (old) Object.assign(old, value);
          else if (sku)
            s.skus.push({
              id: uid(),
              key: str(b.key),
              description: str(b.description),
            });
          else s.models.push({ id: uid(), name: str(b.name) });
          break;
        }
        case "layout":
          log("התאמת עמודות", table, [], {
            לפני: c.layouts[table],
            אחרי: b.layout,
          });
          c.layouts[table] = b.layout;
          break;
        case "fields": {
          const fields = fieldSchema.array().parse(b.fields);
          for (const f of fields)
            if (f.type === "רשימה")
              check(f.options.length, "חסרות אפשרויות לרשימה");
          const old = c.fields[table],
            layout = c.layouts[table].filter(
              (l) =>
                !old.some((o) => o.id === l.key) ||
                fields.some((f) => f.id === l.key),
            );
          for (const f of fields)
            if (!layout.some((l) => l.key === f.id))
              layout.push({ key: f.id, visible: true });
          log(
            "ניהול שדות",
            table,
            s[table]
              .filter((x) => old.some((f) => x.extra[f.id] !== undefined))
              .map((x) => x.id),
            { לפני: old, אחרי: fields },
          );
          c.layouts[table] = layout;
          c.fields[table] = fields;
          break;
        }
        case "list": {
          const k = b.kind as Kind;
          check(kinds.includes(k), "תהליך לא תקין");
          const steps = stepSchema.array().min(1).parse(b.steps);
          for (const step of steps)
            step.name = step.person ? active(step.person).name : "";
          c.lists[k] = steps;
          log("עדכון צ׳קליסט", actions[k]);
          for (const f of s.flows.filter(
            (f) => f.kind === k && f.status === "open",
          )) {
            f.steps = snapshot(steps);
            if (!next(f)) complete(f);
          }
          break;
        }
        case "code":
          check(isMaster(str(b.code)), "לשינוי קוד נדרש קוד מנהל ראשי");
          check(!isMaster(str(b.newCode)), "יש לבחור קוד מנהל אחר");
          c.hash = hash(b.newCode);
          log("שינוי קוד מנהל");
          break;

        case "folder":
          log("שינוי תיקיית גיבוי", b.folder, [], {
            לפני: c.folder,
            אחרי: b.folder,
          });
          c.folder = str(b.folder);
          break;
        case "log": {
          const l = get(s.logs, b.id),
            before = snapshot(l);
          if (b.remove) s.logs.splice(s.logs.indexOf(l), 1);
          else {
            l.title = str(b.title);
            l.details = String(b.details || "");
          }
          log(
            b.remove ? "מחיקת רשומת יומן" : "עריכת רשומת יומן",
            before.subject,
            [],
            { לפני: before, אחרי: b.remove ? null : l },
          );
          break;
        }
        case "deleteBackup": {
          const x = get(s.backups, b.id);
          s.backups.splice(s.backups.indexOf(x), 1);
          log("מחיקת רשומת גיבוי", x.file, [], x);
          break;
        }
        default:
          throw new InputError("פעולה לא מוכרת");
      }
    }
  }
}
