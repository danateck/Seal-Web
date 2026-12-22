import { useState } from "react";
import { ArrowLeft, IdCard, ShieldCheck } from "lucide-react";
import {
  useApp,
  useForm,
  Field,
  Btn,
  Confirm,
  Data,
  Tick,
  Sub,
  H,
  Empty,
  stack,
  row,
  between,
  card,
  type Obj,
  type Dialog,
} from "./ui";
import {
  type Table,
  type Kind,
  type Item,
  who,
  actions,
  approver,
} from "./model";
type Form = ReturnType<typeof useForm>;
function Extra({ table, form }: { table: Table; form: Form }) {
  const { s } = useApp(),
    { b, set } = form;
  return (
    <>
      {s.config.fields[table].map((f) => (
        <Field
          key={f.id}
          value={b.extra?.[f.id]}
          set={(v) => set("extra", { ...b.extra, [f.id]: v })}
          label={f.name}
          required={f.required}
          type={
            f.type === "תאריך" ? "date" : f.type === "מספר" ? "number" : "text"
          }
          options={f.type === "רשימה" ? f.options : undefined}
        />
      ))}
    </>
  );
}
function Health({ form }: { form: Form }) {
  return (
    <>
      <Tick value={form.b.broken} set={(v) => form.set("broken", v)}>
        המכשיר לא עובד
      </Tick>
      {form.b.broken &&
        form.input("fault", "תיאור התקלה", { type: "area", required: true })}
    </>
  );
}
function ItemInputs({ form }: { form: Form }) {
  const { s } = useApp(),
    { input } = form;
  return (
    <>
      {input("serial", "מספר צ׳", { required: true })}
      {input("model", "דגם", {
        options: s.models.map((m) => [m.id, m.name]),
        required: true,
      })}
      {input("sku", "מק״ט ותיאור", {
        options: s.skus.map((m) => [m.id, m.key + " · " + m.description]),
        required: true,
      })}
      <Extra table="items" form={form} />
    </>
  );
}
export function Edit({ d }: { d: Dialog }) {
  const { s } = useApp(),
    { op, id } = d;
  const p = s.people.find((x) => x.id === id),
    x = s.items.find((x) => x.id === id);
  const form = useForm(
    op === "person" && p
      ? {
          num: p.num,
          name: p.name,
          unit: p.unit,
          role: p.role,
          staff: p.staff,
          extra: p.extra,
        }
      : op === "edit" && x
        ? { serial: x.serial, model: x.model, sku: x.sku, extra: x.extra }
        : op === "fault"
          ? { broken: !!x?.fault, fault: x?.fault }
          : op === "note"
            ? { body: d.body }
            : op === "log"
              ? { title: d.log.title, details: d.log.details }
              : op === "catalog"
                ? d.value || {}
                : op === "folder"
                  ? { folder: s.config.folder }
                  : op === "person"
                    ? { num: d.num }
                    : {},
  );
  const { b, set, input } = form,
    changedNum = p && b.num !== p.num;
  const secure =
    d.secure ||
    (op === "person" &&
      ((p &&
        (p.name !== b.name || changedNum || (p.staff && b.role !== p.role))) ||
        !!p?.staff !== !!b.staff));
  const data = {
    op,
    id,
    table: d.table,
    step: d.step,
    remove: d.remove,
    accessory: d.accessory,
    note: d.note,
    skuMode: d.skuMode,
    ...b,
  };
  return (
    <Confirm
      body={data}
      submit={d.title}
      manual={
        !["folder", "code", "deleteBackup", "clearErrors", "log"].includes(op)
      }
      secure={secure}
    >
      {d.detail && <Sub>{d.detail}</Sub>}
      {op === "person" && (
        <>
          {input("num", "מספר אישי", { required: true })}
          {changedNum && (
            <Tick value={b.confirmNumber} set={(v) => set("confirmNumber", v)}>
              אני מאשרת שינוי מספר אישי מ־{p?.num} ל־{b.num}
            </Tick>
          )}
          {input("name", "שם מלא", { required: true })}
          {input("unit", "יחידה", { required: true })}
          {input("role", "תפקיד", { required: true })}
          <Tick value={b.staff} set={(v) => set("staff", v)}>
            איש צוות לוגיסטי מורשה
          </Tick>
          <Extra table="people" form={form} />
        </>
      )}
      {op === "edit" && <ItemInputs form={form} />}
      {op === "fault" && <Health form={form} />}
      {op === "gear" &&
        !d.accessory &&
        input("name", "שם האביזר", { required: true })}
      {op === "note" &&
        !d.remove &&
        input("body", "תוכן ההערה", { type: "area", required: true })}
      {op === "log" && !d.remove && (
        <>
          {input("title", "פעולה", { required: true })}
          {input("details", "פרטים", { type: "area" })}
        </>
      )}
      {op === "catalog" &&
        !d.remove &&
        (d.skuMode ? (
          <>
            {input("key", "מק״ט · מפתח ייחודי", { required: true })}
            {input("description", "תיאור", { required: true })}
          </>
        ) : (
          input("name", "שם הדגם", { required: true })
        ))}
      {op === "code" &&
        input("newCode", "קוד מנהל חדש", { type: "password", required: true })}
      {op === "folder" &&
        input("folder", "נתיב מלא לתיקייה מקומית קיימת", { required: true })}
    </Confirm>
  );
}
export function Wizard({ d }: { d: Dialog }) {
  const { s, call, show, run, t, notice, busy, connected } = useApp();
  const k = d.op as Kind,
    intake = k === "intake",
    x = s.items.find((i) => i.id === d.id),
    target = k === "issue" || k === "transfer";
  const form = useForm({ gear: {} }),
    { b, input, set } = form;
  const [staff, identify] = useState(""),
    [stage, step] = useState(0);
  const person = s.people.find((p) => p.num === b.number);
  const selected = s.people.find((p) => p.id === (intake ? b.from : b.to));
  const active = s.people.filter((p) => !p.archived);
  const data = { ...b, op: k, id: d.id, to: target ? person?.id : b.to };
  if (intake && (!s.models.length || !s.skus.length))
    return (
      <Empty>
        לפני הקליטה הראשונה יש להוסיף דגם ומק״ט בלשונית ניהול מנהל, תחת דגמים
        ומק״טים.
      </Empty>
    );
  if (!intake && !x) return <Empty>המכשיר אינו זמין</Empty>;
  if (!staff)
    return (
      <form
        style={stack}
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await call({ op: "identify", actor: b.actor });
          if (r) identify(r.name);
        }}
      >
        <IdCard size={30} color={t.brand} />
        <Sub>שלב 1 מתוך 3 · אימות איש צוות לוגיסטי</Sub>
        {input("actor", "מספר אישי של איש הצוות", {
          focus: true,
          required: true,
        })}
        <Btn mode="main" submit disabled={!connected}>
          אימות והמשך
          <ArrowLeft size={16} />
        </Btn>
      </form>
    );
  if (!stage)
    return (
      <form
        style={stack}
        onSubmit={(e) => {
          e.preventDefault();
          if (target && (!person || person.archived))
            return notice("יש לבחור אדם פעיל", true);
          step(1);
        }}
      >
        <Sub>שלב 2 מתוך 3 · {staff}</Sub>
        {x && (
          <Data
            data={{
              "מספר צ׳": x.serial,
              דגם: s.models.find((m) => m.id === x.model)?.name,
              תקינות: x.fault ? "לא עובד" : "עובד",
            }}
          />
        )}
        {intake && (
          <>
            <ItemInputs form={form} />
            {input("from", "מוסר הציוד למחסן", {
              required: true,
              options: active.map((p) => [p.id, who(p)]),
            })}
            <Health form={form} />
          </>
        )}
        {k === "transfer" &&
          input("from", "מעביר הציוד", {
            required: true,
            options: active
              .filter((p) => p.id === x?.holder)
              .map((p) => [p.id, who(p)]),
          })}
        {target && (
          <>
            {input("number", "מספר אישי של מקבל הציוד", {
              required: true,
              list: "receivers",
            })}
            <datalist id="receivers">
              {active.map((p) => (
                <option key={p.id} value={p.num}>
                  {p.name}
                </option>
              ))}
            </datalist>
            {b.number &&
              (person && !person.archived ? (
                <Sub>
                  {who(person)} · {person.unit}
                </Sub>
              ) : person ? (
                <Btn onClick={() => show(card(person))}>
                  האדם בארכיון · פתיחת כרטיס לשחזור
                </Btn>
              ) : (
                <Btn
                  onClick={() =>
                    show({
                      kind: "edit",
                      op: "person",
                      title: "הוספת אדם",
                      num: b.number,
                    })
                  }
                >
                  אין התאמה · הוספת אדם
                </Btn>
              ))}
          </>
        )}
        {k === "back" &&
          input("to", "איש הצוות המקבל במחסן", {
            required: true,
            options: active.filter((p) => p.staff).map((p) => [p.id, who(p)]),
          })}
        {(k === "issue" || k === "back") &&
          x?.accessories.map((a) => (
            <Field
              key={a.id}
              label={a.name + (a.missing ? " · סומן כחסר" : "")}
              required={k === "issue"}
              value={
                b.gear[a.id] === undefined
                  ? ""
                  : b.gear[a.id]
                    ? "missing"
                    : "ok"
              }
              options={["ok", "missing"].map((v, i) => [v, i ? "חסר" : "קיים"])}
              hint={k === "back" ? "ללא שינוי" : "יש לבחור מצב"}
              set={(v) =>
                set("gear", {
                  ...b.gear,
                  [a.id]: v ? v === "missing" : undefined,
                })
              }
            />
          ))}
        {!intake && (
          <details>
            <summary>מועד האירוע · {b.at || "עכשיו"}</summary>
            {input("at", "מועד בעבר", { type: "datetime-local" })}
          </details>
        )}
        <div style={between}>
          <Btn
            onClick={() => {
              identify("");
              set("actor", "");
            }}
          >
            חזרה
          </Btn>
          <Btn mode="main" submit>
            בדיקת הסיכום
            <ArrowLeft size={16} />
          </Btn>
        </div>
      </form>
    );
  return (
    <div style={stack}>
      <Sub>שלב 3 מתוך 3 · בדיקה לפני פתיחת צ׳קליסט</Sub>
      <Data
        data={{
          פעולה: actions[k],
          "מספר צ׳": x?.serial || b.serial,
          דגם: s.models.find((m) => m.id === (x?.model || b.model))?.name,
          "מק״ט": s.skus.find((m) => m.id === (x?.sku || b.sku))?.key,
          מבצע: staff,
          מאת: intake
            ? who(selected)
            : who(s.people.find((p) => p.id === x?.holder)),
          יעד: target
            ? who(person)
            : k === "archive"
              ? "ארכיון"
              : k === "back"
                ? "מחסן · " + who(selected)
                : "מחסן",
          תקינות: intake ? (b.broken ? b.fault : "עובד") : x?.fault || "עובד",
          מועד: b.at || "אוטומטי",
          ...Object.fromEntries(
            s.config.fields.items.map((f) => [
              f.name,
              (x?.extra || b.extra)?.[f.id],
            ]),
          ),
        }}
      />
      {x?.accessories.map((a) => (
        <Sub key={a.id}>
          {a.name} · {(b.gear[a.id] ?? a.missing) ? "חסר" : "קיים"}
        </Sub>
      ))}
      <H small>סדר האישורים</H>
      <Sub>{s.config.lists[k].map(approver).join(" ← ")}</Sub>
      {b.at &&
        Date.now() - Date.parse(b.at) > 48 * 3600000 &&
        input("code", "קוד מנהל לאירוע ישן", { type: "password" })}
      <div style={between}>
        <Btn onClick={() => step(0)}>חזרה לתיקון</Btn>
        <Btn
          mode="main"
          disabled={busy || !connected}
          onClick={() => run(data)}
        >
          אישור ופתיחת תהליך
        </Btn>
      </div>
    </div>
  );
}
