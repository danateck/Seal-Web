import { z } from "zod";
// enforce on input, while keeping existing records and backups readable.
export const personalPattern = /^[0-9]{6,}$/;
export const serialPattern = /^[0-9]+$/;
export const recentWindow = 30 * 86400000;
export const actions = {
  intake: "קליטת ציוד",
  issue: "מסירה ללקוח",
  back: "החזרה למחסן",
  transfer: "העברה בין לקוחות",
  archive: "העברה לארכיון",
};
export type Kind = keyof typeof actions;
export const kinds = Object.keys(actions) as Kind[];
export const text = z.string().trim().min(1);
const id = z.uuid(),
  base = z.object({ id }),
  personal = z.string().regex(/^\d+$/);
const named = base.extend({ name: text });
const note = base.extend({
  body: text,
  author: text,
  at: text,
  versions: z.array(z.object({ body: text, author: text, at: text })),
});
const record = base.extend({
  extra: z.record(id, z.string()),
  notes: z.array(note),
  archived: z.boolean(),
});
export const personSchema = record.extend({
  name: text,
  num: personal,
  unit: text,
  role: text,
  staff: z.boolean(),
});
export const itemSchema = record.extend({
  serial: text,
  model: id,
  sku: id,
  holder: id.nullable(),
  fault: z.string(),
  accessories: z.array(named.extend({ missing: z.boolean() })),
  received: z.iso.date(),
});
export const stepSchema = base.extend({
  role: text,
  person: z.union([id, z.literal("")]),
  name: z.string(),
});
export const fieldSchema = named.extend({
  type: z.enum(["טקסט", "מספר", "תאריך", "רשימה"]),
  options: z.array(text),
  required: z.boolean(),
});
export const tables = ["items", "people"] as const;
export type Table = (typeof tables)[number];
export const columns = {
  items: {
    serial: "מספר צ׳",
    model: "דגם",
    sku: "מק״ט",
    desc: "תיאור",
    place: "מיקום",
    holder: "מחזיק",
    health: "תקינות",
    gear: "אביזרים",
    pending: "אישור",
  },
  people: {
    num: "מספר אישי",
    name: "שם מלא",
    unit: "יחידה",
    role: "תפקיד",
    staff: "צוות לוגיסטי",
    count: "ציוד באחריות",
  },
};
const layouts = z.record(
  z.enum(tables),
  z.array(z.object({ key: text, visible: z.boolean() })),
);
const flow = base.extend({
  kind: z.enum(kinds as [Kind, ...Kind[]]),
  item: id,
  draft: itemSchema.optional(),
  from: id.nullable(),
  to: id.nullable(),
  by: text,
  at: text,
  gear: itemSchema.shape.accessories,
  steps: z.array(stepSchema),
  done: z.array(stepSchema.extend({ actor: text, when: text })),
  status: z.enum(["open", "done", "rejected"]),
  ended: z.string().optional(),
});
const log = base.extend({
  title: text,
  by: text,
  at: text,
  recorded: text,
  subject: z.string(),
  refs: z.array(id),
  details: z.string(),
  admin: z.boolean(),
});
const backup = base.extend({
  file: text,
  format: text,
  by: text,
  when: text,
  path: text,
  action: text,
});
const config = base.extend({
  revision: z.number().int(),
  hash: text,
  folder: text,
  dark: z.boolean(),
  fields: z.record(z.enum(tables), z.array(fieldSchema)),
  layouts,
  lists: z.record(
    z.enum(kinds as [Kind, ...Kind[]]),
    z.array(stepSchema).min(1),
  ),
});
export const schema = z.object({
  config,
  items: z.array(itemSchema),
  people: z.array(personSchema),
  models: z.array(named),
  skus: z.array(base.extend({ key: text, description: text })),
  flows: z.array(flow),
  logs: z.array(log),
  history: z.array(log),
  backups: z.array(backup),
});
export type State = z.infer<typeof schema>;
export type Person = State["people"][number];
export type Item = State["items"][number];
export type Step = z.infer<typeof stepSchema>;
export type Field = z.infer<typeof fieldSchema>;
export type Log = z.infer<typeof log>;
export type Flow = z.infer<typeof flow>;
export type View = Omit<State, "config" | "history" | "logs" | "flows"> & {
  config: Omit<State["config"], "hash">;
  logs: Log[];
  flows: Flow[];
};
export const next = (p: Flow) =>
  p.steps.find((s) => !p.done.some((d) => d.id === s.id));
export const who = (p?: Person) => (p ? p.name + " · " + p.num : "מחסן");
export const approver = (s?: Step) =>
  s ? [s.role, s.name].filter(Boolean).join(" · ") : "מאושר";
export const day = (d = new Date()) =>
  new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const key = (x: string) => x.trim().toUpperCase();
export const available = (s: View | State, p: string) =>
  s.items.filter((x) => x.holder === p);
export const validDate = (v: string) =>
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
export function fieldError(f: Field, v: string) {
  if (!v?.trim()) return f.required ? "שדה חובה" : "";
  if (
    (f.type === "מספר" && !Number.isFinite(Number(v))) ||
    (f.type === "תאריך" && !validDate(v)) ||
    (f.type === "רשימה" && !f.options.includes(v))
  )
    return "ערך לא תקין";
  return "";
}
