import { useState, useEffect } from "react";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  ArrowDownUp,
  Plus,
  PenLine,
  History,
  Trash2,
  Search,
  ArrowLeftRight,
} from "lucide-react";
import {
  Btn,
  H,
  Sub,
  Empty,
  Field,
  Tick,
  Data,
  ItemLink,
  Confirm,
  card,
  workflow,
  useForm,
  useApp,
  between,
  stack,
  row,
  grid,
  line,
  box,
  Pill,
  stamp,
  type Obj,
  type Dialog,
} from "./ui";
import {
  type Person,
  type Item,
  type Table,
  type View,
  type Log,
  columns,
  who,
  available,
  actions,
  next,
  approver,
} from "./model";
function values(s: View, x: Item | Person): Obj {
  if ("serial" in x) {
    const sku = s.skus.find((k) => k.id === x.sku);
    return {
      ...x.extra,
      serial: x.serial,
      model: s.models.find((m) => m.id === x.model)?.name,
      sku: sku?.key,
      desc: sku?.description,
      place: x.archived ? "ארכיון" : x.holder ? "אצל אדם" : "מחסן",
      holder: x.holder ? who(s.people.find((p) => p.id === x.holder)) : "—",
      health: x.fault ? "לא עובד" : "עובד",
      gear: x.accessories.some((a) => a.missing)
        ? "חסרים"
        : x.accessories.length
          ? "מלא"
          : "ללא אביזרים",
      pending: s.flows.some((f) => f.status === "open" && f.item === x.id)
        ? "ממתין"
        : "מאושר",
    };
  }
  return {
    ...x.extra,
    num: x.num,
    name: x.name,
    unit: x.unit,
    role: x.role,
    staff: x.staff ? "כן" : "לא",
    count: String(available(s, x.id).length),
  };
}
export function Records({
  people = false,
  ids,
  compact = false,
}: {
  people?: boolean;
  ids?: string[];
  compact?: boolean;
}) {
  const { s, t, show } = useApp(),
    table = people ? "people" : "items",
    fields = s.config.fields[table];
  const [archive, setArchive] = useState(false),
    [query, search] = useState(""),
    [sort, order] = useState(""),
    [desc, reverse] = useState(false),
    [page, turn] = useState(0),
    [filters, filter] = useState<Obj>({}),
    [hover, mark] = useState("");
  const headers: Obj = {
    ...columns[table],
    ...Object.fromEntries(fields.map((f) => [f.id, f.name])),
  };
  const visible = s.config.layouts[table]
    .filter((c) => c.visible)
    .map((c) => c.key);
  const rows = (people ? s.people : s.items)
    .filter((x) => (ids ? ids.includes(x.id) : x.archived === archive))
    .map((x) => ({ x, v: values(s, x) }));
  const chosen = rows.filter(
    ({ x, v }) =>
      [
        ...Object.keys(headers).map((k) => v[k]),
        ...x.notes.map((n) => n.body),
        ...("serial" in x
          ? [x.fault, ...x.accessories.map((a) => a.name)]
          : available(s, x.id).map((i) => i.serial)),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()) &&
      Object.entries(filters).every(([k, val]) => !val || v[k] === val),
  );
  if (sort)
    chosen.sort(
      (a, b) =>
        String(a.v[sort] || "").localeCompare(b.v[sort] || "", "he", {
          numeric: true,
        }) * (desc ? -1 : 1),
    );
  const max = Math.max(0, Math.ceil(chosen.length / 25) - 1),
    n = Math.min(page, max);
  function reset() {
    search("");
    filter({});
    turn(0);
  }
  function cell(v: string, k: string) {
    return k === "health" ||
      (k === "gear" && v === "חסרים") ||
      (k === "pending" && v === "ממתין") ? (
      <Pill
        color={
          k === "pending"
            ? t.purple
            : k === "gear"
              ? t.orange
              : v === "עובד"
                ? t.green
                : t.red
        }
      >
        {v}
      </Pill>
    ) : (
      <bdi>{v || "—"}</bdi>
    );
  }
  return (
    <div style={stack}>
      {!ids && (
        <div style={between}>
          <div>
            <h1
              style={{
                fontSize: compact ? 23 : 32,
                margin: 0,
                letterSpacing: -0.7,
              }}
            >
              {people ? "מאגר אנשים" : "מאגר ציוד"}
            </h1>
            <Sub>
              {archive
                ? (people ? "רשומות בארכיון" : "ציוד בארכיון · לצפייה בלבד")
                : people
                  ? "לקוחות ואנשי צוות לוגיסטי"
                  : "מכשירים פעילים במחסן ואצל לקוחות"}
            </Sub>
          </div>
          <div style={row}>
            <Btn
              onClick={() => {
                setArchive(!archive);
                reset();
              }}
            >
              <Archive size={16} />
              {archive ? (people ? "הצגת אנשים פעילים" : "הצגת ציוד פעיל") : "ארכיון"}
            </Btn>
            {!archive && !people && (

              <Btn
                onClick={() =>
                  show({
                    kind: "flowList",
                    title: "ממתינים לאישור",
                    wide: true,
                  })
                }
              >
                ממתינים לאישור
              </Btn>
            )}
            {!archive && (
              <Btn
                mode="main"
                onClick={() =>
                  show(
                    people
                      ? { kind: "edit", op: "person", title: "הוספת אדם" }
                      : { kind: "wizard", op: "intake", title: "קליטת ציוד" },
                  )
                }
              >
                <Plus size={18} />
                {people ? "הוספת אדם" : "קליטת ציוד"}
              </Btn>
            )}
          </div>
        </div>
      )}
      <section style={{ ...box(t), ...stack, padding: 16 }}>
        <div style={between}>
          <div style={{ flex: 1, minWidth: 190 }}>
            <Field
              value={query}
              set={(v) => {
                search(v);
                turn(0);
              }}
              hint={
                people
                  ? "חיפוש לפי שם, מספר אישי, יחידה או ציוד…"
                  : "חיפוש לפי מספר צ׳, מק״ט, דגם, אביזר או אדם…"
              }
            />
          </div>
          <Btn mode="flat" onClick={reset}>
            ניקוי מסננים
          </Btn>
        </div>
        <div style={grid(112)}>
          {(people
            ? ["unit", "role", "staff"]
            : ["model", "holder", "place", "health", "gear", "pending"]
          ).map((k) => (
            <Field
              key={k}
              value={filters[k]}
              set={(v) => {
                filter({ ...filters, [k]: v });
                turn(0);
              }}
              hint={headers[k] + " · הכול"}
              options={Array.from(
                new Set(rows.map((r) => r.v[k] as string)),
              ).sort()}
            />
          ))}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              whiteSpace: "nowrap",
              borderSpacing: 0,
              textAlign: "right",
              fontSize: 14,
            }}
          >
            <thead style={{ background: t.bg }}>
              <tr>
                {visible.map((k) => (
                  <th key={k} style={{ padding: "7px 4px" }}>
                    <Btn
                      mode="flat"
                      style={{ color: t.muted, fontSize: 13 }}
                      onClick={() => {
                        reverse(sort === k ? !desc : false);
                        order(k);
                        turn(0);
                      }}
                    >
                      {headers[k]}
                      {sort === k ? (
                        desc ? (
                          "↓"
                        ) : (
                          "↑"
                        )
                      ) : (
                        <ArrowDownUp size={12} />
                      )}
                    </Btn>
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {chosen.slice(n * 25, n * 25 + 25).map(({ x, v }) => (
                <tr
                  key={x.id}
                  tabIndex={0}
                  style={{
                    cursor: "pointer",
                    background: hover === x.id ? t.hover : "",
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") show(card(x));
                  }}
                  onMouseEnter={() => mark(x.id)}
                  onMouseLeave={() => mark("")}
                  onClick={() => show(card(x))}
                >
                  {visible.map((k) => (
                    <td
                      key={k}
                      style={{
                        padding: "15px 12px",
                        borderBottom: line(t),
                        fontWeight: k === visible[0] ? 650 : 420,
                        maxWidth: 240,
                        textOverflow: "ellipsis",
                        overflow: "hidden",
                      }}
                    >
                      {cell(v[k], k)}
                    </td>
                  ))}
                  <td style={{ borderBottom: line(t) }}>
                    <ChevronLeft size={16} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!chosen.length && (
          <Empty>
            {rows.length
              ? "אין התאמות למסננים"
              : archive
                ? "אין רשומות בארכיון"
                : people
                  ? "כאן יופיעו האנשים שתוסיפי"
                  : "אין מכשירים בתצוגה זו"}
          </Empty>
        )}
        <div style={between}>
          <Sub>{chosen.length} רשומות</Sub>
          <div style={row}>
            <Btn mode="flat" disabled={!n} onClick={() => turn(n - 1)}>
              <ChevronRight size={16} />
            </Btn>
            {n + 1} / {max + 1}
            <Btn mode="flat" disabled={n >= max} onClick={() => turn(n + 1)}>
              <ChevronLeft size={16} />
            </Btn>
          </div>
        </div>
      </section>
    </div>
  );
}
function readable(value: string, s: View) {
  const names: Record<string, string> = {
    ...columns.items,
    ...columns.people,
    fault: "תיאור תקלה",
    received: "תאריך קליטה",
    archived: "בארכיון",
    missing: "חסר",
    accessories: "אביזרים",
    extra: "שדות נוספים",
    notes: "הערות",
    actor: "מאשר",
    when: "מועד",
    at: "זמן אירוע",
    body: "תוכן",
    author: "מחבר",
    versions: "גרסאות קודמות",
    person: "אדם",
    description: "תיאור",
    key: "מפתח",
    visible: "מוצג",
    options: "אפשרויות",
    required: "חובה",
    type: "סוג",
    ...Object.fromEntries(
      [...s.config.fields.items, ...s.config.fields.people].map((f) => [
        f.id,
        f.name,
      ]),
    ),
  };
  function describe(obj: any, depth = 0): string {
    if (obj == null || obj === "") return "—";
    if (typeof obj === "boolean") return obj ? "כן" : "לא";
    if (Array.isArray(obj))
      return obj.map((x) => describe(x, depth + 1)).join(" · ") || "—";
    if (typeof obj !== "object") return String(obj);
    return Object.entries(obj)
      .filter(([k]) => k !== "id")
      .map(([k, v]) => (names[k] || k) + " · " + describe(v, depth + 1))
      .join(depth ? "  |  " : "\n");
  }
  try {
    return value.startsWith("{") ? describe(JSON.parse(value)) : value;
  } catch {
    return value;
  }
}
export function Logs({ id, admin = false }: { id?: string; admin?: boolean }) {
  const { s, t, show, call } = useApp(),
    [recent, setRecent] = useState(true),
    [list, set] = useState<Log[]>([]),
    [more, setMore] = useState(false);
  async function load(start = 0) {
    const r = await call({ op: "logs", ref: id, skip: start, recent });
    if (r) {
      set(start ? [...list, ...r.rows] : r.rows);
      setMore(r.more);
    }
  }
  useEffect(() => {
    load();
  }, [s.config.revision, id, recent]);
  return (
    <div style={{ ...stack, gap: 8 }}>
      <div style={row}>
        <Sub>{recent ? "30 הימים האחרונים לפי מועד הרישום" : "כל התקופות"}</Sub>
        <Btn onClick={() => { set([]); setMore(false); setRecent(!recent); }}>
          {recent ? "הצגת כל התקופות" : "הצגת 30 הימים האחרונים"}
        </Btn>
      </div>
      {!list.length && <Empty>אין פעילות להצגה</Empty>}
      {list.map((l) => (

        <details key={l.id} style={{ padding: 12, borderBottom: line(t) }}>
          <summary style={{ cursor: "pointer" }}>
            <b>{l.title}</b> · <bdi>{l.subject}</bdi>{" "}
            <span style={{ color: t.muted, fontSize: 13 }}>
              {" "}
              · {l.by} · {stamp(l.at)}
            </span>
          </summary>
          <div style={{ ...stack, padding: 12 }}>
            <Sub>
              רישום במערכת {stamp(l.recorded)} {l.admin ? " · באישור מנהל" : ""}
            </Sub>
            <div
              style={{
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                fontSize: 14,
              }}
            >
              {readable(l.details, s)}
            </div>
            {l.refs.map((ref) => {
              const x =
                s.items.find((i) => i.id === ref) ||
                s.people.find((p) => p.id === ref);
              return x ? (
                <Btn key={ref} mode="flat" onClick={() => show(card(x))}>
                  {"serial" in x ? x.serial : x.name}
                </Btn>
              ) : null;
            })}
            {admin && (
              <div style={row}>
                {[false, true].map((remove) => (
                  <Btn
                    key={String(remove)}
                    mode={remove ? "danger" : "base"}
                    onClick={() =>
                      show({
                        kind: "edit",
                        op: "log",
                        title: remove ? "מחיקת רשומה" : "עריכת רשומה",
                        log: l,
                        remove,
                        id: l.id,
                        secure: true,
                      })
                    }
                  >
                    {remove ? "מחיקה" : "עריכה"}
                  </Btn>
                ))}
              </div>
            )}
          </div>
        </details>
      ))}
      {more && <Btn onClick={() => load(list.length)}>טעינת רשומות נוספות</Btn>}
    </div>
  );
}
export function Card({ d }: { d: Dialog }) {
  const { s, t, show } = useApp();
  const flow = s.flows.find((f) => f.item === d.id && f.status === "open");
  const x: Item | Person | undefined =
    d.table === "people"
      ? s.people.find((p) => p.id === d.id)
      : s.items.find((i) => i.id === d.id) || flow?.draft;
  if (!x) return <Empty>התהליך הסתיים. אפשר לסגור את החלון</Empty>;
  const item = "serial" in x,
    headers = columns[d.table as Table],
    v = values(s, x);
  const fields = s.config.fields[d.table as Table];
  const edit = (op: string, title: string, more: Obj = {}) =>
    show({ kind: "edit", id: x.id, table: d.table, op, title, ...more });
  return (
    <>
      <Data
        data={Object.fromEntries([
          ...Object.entries(headers)
            .filter(([k]) => k !== "pending")
            .map(([k, n]) => [n, v[k]]),
          ...fields.map((f) => [f.name, v[f.id]]),
        ])}
      />
      {item && x.fault && (
        <div style={{ color: t.red }}>תיאור תקלה · {x.fault}</div>
      )}
      {item &&
        (flow ? (
          <div style={{ ...box(t), ...stack, background: t.purple + "09" }}>
            <div style={between}>
              <H>{actions[flow.kind]}</H>
              <Pill color={t.purple}>ממתין ל{approver(next(flow))}</Pill>
            </div>
            <Sub>
              {flow.from
                ? who(s.people.find((p) => p.id === flow.from))
                : "מחסן"}{" "}
              ←{" "}
              {flow.to
                ? who(s.people.find((p) => p.id === flow.to))
                : flow.kind === "archive"
                  ? "ארכיון"
                  : "מחסן"}{" "}
              · נפתח על ידי {flow.by}
            </Sub>
            {flow.gear.length > 0 && (
              <Sub>
                {flow.gear
                  .map((a) => a.name + (a.missing ? " (חסר)" : " (קיים)"))
                  .join(" · ")}
              </Sub>
            )}
            {flow.done.map((step) => (
              <Sub key={step.id}>
                ✓ {approver(step)} · {step.actor} · {stamp(step.when)}
              </Sub>
            ))}
            <div style={row}>
              {["approve", "reject"].map((op, i) => (
                <Btn
                  key={op}
                  mode={i ? "danger" : "main"}
                  onClick={() =>
                    edit(op, i ? "דחיית התהליך" : "אישור השלב", {
                      id: flow.id,
                      step: next(flow)?.id,
                      detail:
                        actions[flow.kind] +
                        " · " +
                        x.serial +
                        " · " +
                        approver(next(flow)),
                    })
                  }
                >
                  {i ? "דחייה" : "אישור השלב"}
                </Btn>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <Pill>מאושר</Pill>
          </div>
        ))}
      <div style={row}>
        {!x.archived &&
          !flow &&
          (item ? (
            <>
              {(x.holder ? ["transfer", "back"] : ["issue", "archive"]).map(
                (op, i) => (
                  <Btn
                    key={op}
                    mode={i ? "base" : "main"}
                    onClick={() => show(workflow(x, op))}
                  >
                    {actions[op as keyof typeof actions]}
                  </Btn>
                ),
              )}
              <Btn onClick={() => edit("fault", "עדכון תקינות")}>תקינות</Btn>
              <Btn
                onClick={() => edit("edit", "עדכון פרטים", { secure: true })}
              >
                עדכון פרטים
              </Btn>
            </>
          ) : (
            <Btn onClick={() => edit("person", "עדכון פרטים")}>עדכון פרטים</Btn>
          ))}
        {!item && (
          <Btn
            onClick={() =>
              edit("togglePerson", x.archived ? "שחזור אדם" : "העברה לארכיון", {
                secure: x.staff && !x.archived,
                detail: who(x),
              })
            }
          >
            {x.archived ? "שחזור לפעילים" : "העברה לארכיון"}
          </Btn>
        )}
        <Btn
          onClick={() =>
            show({ kind: "logs", title: "היסטוריה", id: x.id, wide: true })
          }
        >
          <History size={16} />
          היסטוריה
        </Btn>
      </div>
      {item ? (
        <>
          <div style={between}>
            <H small>אביזרים</H>
            {!flow && !x.archived && (
              <Btn mode="flat" onClick={() => edit("gear", "הוספת אביזר")}>
                ＋ הוספת אביזר
              </Btn>
            )}
          </div>
          {!x.accessories.length && <Sub>אין אביזרים משויכים</Sub>}
          {x.accessories.map((a) => (
            <div key={a.id} style={between}>
              <div style={row}>
                {a.name}
                <Pill color={a.missing ? t.orange : t.green}>
                  {a.missing ? "חסר" : "קיים"}
                </Pill>
              </div>
              {!x.archived && !flow && (
                <div style={row}>
                  <Btn
                    onClick={() =>
                      edit("gear", a.missing ? "סגירת חוסר" : "סימון כחסר", {
                        accessory: a.id,
                        detail: a.name,
                      })
                    }
                  >
                    {a.missing ? "האביזר חזר" : "סימון כחסר"}
                  </Btn>
                  <Btn
                    mode="danger"
                    onClick={() =>
                      edit("gear", "הסרת אביזר", {
                        accessory: a.id,
                        remove: true,
                        secure: true,
                        detail: a.name,
                      })
                    }
                  >
                    הסרה
                  </Btn>
                </div>
              )}
            </div>
          ))}
        </>
      ) : (
        <>
          <H small>ציוד באחריות</H>
          <div style={row}>
            {available(s, x.id).map((i) => (
              <ItemLink key={i.id} x={i} />
            ))}
            {!available(s, x.id).length && <Sub>אין ציוד משויך</Sub>}
          </div>
        </>
      )}
      <div style={{ ...between, borderTop: line(t), paddingTop: 15 }}>
        <H small>הערות</H>
        {!x.archived && !flow?.draft && (
          <Btn mode="flat" onClick={() => edit("note", "הוספת הערה")}>
            ＋ הוספת הערה
          </Btn>
        )}
      </div>
      {x.notes.map((n) => (
        <div
          key={n.id}
          style={{
            ...stack,
            background: t.bg,
            padding: 14,
            borderRadius: 12,
            gap: 6,
          }}
        >
          <div style={between}>
            <Sub>
              {n.author} · {stamp(n.at)}
            </Sub>
            {!x.archived && (
              <div style={row}>
                <Btn
                  mode="flat"
                  onClick={() =>
                    edit("note", "עריכת הערה", { note: n.id, body: n.body })
                  }
                >
                  <PenLine size={15} />
                </Btn>
                <Btn
                  mode="flat"
                  onClick={() =>
                    edit("note", "מחיקת הערה", {
                      note: n.id,
                      remove: true,
                      detail: n.body,
                    })
                  }
                >
                  <Trash2 size={15} />
                </Btn>
              </div>
            )}
          </div>
          <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {n.body}
          </div>
          {n.versions.length > 0 && (
            <details>
              <summary>גרסאות קודמות</summary>
              {n.versions.map((v, i) => (
                <Sub key={i}>
                  {v.author} · {stamp(v.at)} · {v.body}
                </Sub>
              ))}
            </details>
          )}
        </div>
      ))}
    </>
  );
}
