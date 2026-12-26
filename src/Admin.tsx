import { useState, useEffect, type ReactNode } from "react";
import {
  Users,
  Tags,
  ClipboardList,
  Settings2,
  Columns3,
  ShieldCheck,
  History,
  TriangleAlert,
  HardDrive,
  GripVertical,
  Trash2,
  PenLine,
  Plus,
  FolderOpen,
  FileSpreadsheet,
  FileJson,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  useApp,
  Btn,
  Confirm,
  Field,
  Tick,
  Data,
  Sub,
  H,
  Empty,
  stack,
  row,
  between,
  grid,
  line,
  box,
  stamp,
  type Dialog,
  type Obj,
} from "./ui";
import { Records, Logs } from "./Records";
import {
  type Table,
  type Step,
  type Field as F,
  type Kind,
  actions,
  kinds,
  who,
  columns,
} from "./model";
export function Errors({ admin = false }: { admin?: boolean }) {
  const { call, s, t, show } = useApp(),
    [entries, put] = useState<Obj[]>([]);
  useEffect(() => {
    const load = () => call({ op: "errors" }).then((x) => x && put(x));
    load();
    const h = setInterval(load, 5000);
    return () => clearInterval(h);
  }, [s.config.revision]);
  return (
    <div style={stack}>
      <div style={between}>
        <H>יומן שגיאות טכניות</H>
        {admin && (
          <Btn
            mode="danger"
            onClick={() =>
              show({
                kind: "edit",
                op: "clearErrors",
                title: "ניקוי כל השגיאות",
                secure: true,
                detail: "כל הרשומות ביומן השגיאות יימחקו.",
              })
            }
          >
            ניקוי היומן
          </Btn>
        )}
      </div>
      {entries.map((e, i) => (
        <div
          key={i}
          style={{
            borderBottom: line(t),
            paddingBottom: 9,
            overflowWrap: "anywhere",
          }}
        >
          <Sub>{stamp(e.at)}</Sub>
          <bdi>{e.message}</bdi>
        </div>
      ))}
      {!entries.length && <Empty>לא נרשמו שגיאות טכניות</Empty>}
    </div>
  );
}
function Catalog() {
  const { s, t, show } = useApp();
  return (
    <div style={stack}>
      {[true, false].map((sku) => {
        const edit = (x?: any, remove = false) =>
          show({
            kind: "edit",
            op: "catalog",
            id: x?.id,
            secure: true,
            skuMode: sku,
            value: x,
            remove,
            title:
              (remove ? "מחיקת " : x ? "עריכת " : "הוספת ") +
              (sku ? "מק״ט" : "דגם"),
            detail: x?.key || x?.name,
          });
        return (
          <div key={String(sku)} style={{ ...box(t), ...stack }}>
            <div style={between}>
              <H>{sku ? "קטלוג מק״טים" : "דגמים"}</H>
              <Btn mode="main" onClick={() => edit()}>
                <Plus size={16} />
                {sku ? "הוספת מק״ט" : "הוספת דגם"}
              </Btn>
            </div>
            {sku && (
              <Sub>
                המק״ט הוא מפתח ייחודי לסוג ציוד. כמה מכשירים בעלי מספרי צ׳ שונים
                יכולים לחלוק אותו.
              </Sub>
            )}
            {(sku ? s.skus : s.models).map((x) => (
              <div
                key={x.id}
                style={{ ...between, borderTop: line(t), paddingTop: 10 }}
              >
                <div>
                  {"key" in x ? (
                    <>
                      <bdi>{x.key}</bdi> · {x.description}
                    </>
                  ) : (
                    x.name
                  )}
                </div>
                <div style={row}>
                  <Btn mode="flat" onClick={() => edit(x)}>
                    <PenLine size={15} />
                    עריכה
                  </Btn>
                  <Btn mode="danger" onClick={() => edit(x, true)}>
                    <Trash2 size={15} />
                  </Btn>
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
function Ordered<T>({
  list,
  put,
  render,
}: {
  list: T[];
  put: (v: T[]) => void;
  render: (x: T, set: (v: T) => void, i: number) => ReactNode;
}) {
  const { t } = useApp();
  function move(i: number, j: number) {
    if (
      !Number.isInteger(i) ||
      i < 0 ||
      i >= list.length ||
      j < 0 ||
      j >= list.length
    )
      return;
    const copy = list.slice();
    copy.splice(j, 0, copy.splice(i, 1)[0]);
    put(copy);
  }
  return (
    <div style={{ ...stack, gap: 9 }}>
      {list.map((x, i) => (
        <div
          key={(x as any).id || (x as any).key}
          style={{ ...row, background: t.bg, borderRadius: 12, padding: 12 }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            move(Number(e.dataTransfer.getData("text/plain")), i);
          }}
        >
          <span
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
            style={{ cursor: "grab" }}
          >
            <GripVertical size={19} />
          </span>
          <div style={{ flex: 1, minWidth: 180 }}>
            {render(x, (v) => put(list.map((y, j) => (j === i ? v : y))), i)}
          </div>
          <div style={{ ...row, gap: 0 }}>
            <Btn
              title="מעלה"
              mode="flat"
              disabled={!i}
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp size={15} />
            </Btn>
            <Btn
              title="מטה"
              mode="flat"
              disabled={i + 1 === list.length}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown size={15} />
            </Btn>
          </div>
        </div>
      ))}
    </div>
  );
}
function Designer({ op, which }: { op: string; which: string }) {
  const { s, show, t } = useApp(),
    table = which as Table,
    k = which as Kind,
    c = s.config;
  const [fields, update] = useState<F[]>(c.fields[table] || []),
    [steps, change] = useState<Step[]>(c.lists[k] || []),
    [layout, put] = useState(c.layouts[table] || []);
  const labels: Obj = {
    ...columns[table],
    ...Object.fromEntries((c.fields[table] || []).map((f) => [f.id, f.name])),
  };
  const id = () => crypto.randomUUID();
  return (
    <div style={stack}>
      {op === "list" ? (
        <>
          <Sub>
            אפשר לבחור איש צוות מסוים או להשאיר את האישור לכל איש צוות בתפקיד
            שהוגדר. שלבים שכבר אושרו יישארו מאושרים.
          </Sub>
          <Ordered
            list={steps}
            put={change}
            render={(step, set, i) => (
              <div style={row}>
                <b>{i + 1}</b>
                <div style={{ ...grid(145), flex: 1 }}>
                  <Field
                    label="תפקיד מאשר"
                    value={step.role}
                    set={(role) => set({ ...step, role })}
                  />
                  <Field
                    label="מאשר"
                    value={step.person}
                    hint="לפי תפקיד"
                    options={s.people
                      .filter((p) => p.staff && !p.archived)
                      .map((p) => [p.id, who(p)])}
                    set={(person) =>
                      set({
                        ...step,
                        person,
                        name: s.people.find((p) => p.id === person)?.name || "",
                      })
                    }
                  />
                </div>
                <Btn
                  mode="danger"
                  disabled={steps.length === 1}
                  onClick={() => change(steps.filter((x) => x !== step))}
                >
                  <Trash2 size={16} />
                </Btn>
              </div>
            )}
          />
          <Btn
            onClick={() =>
              change([...steps, { id: id(), role: "", person: "", name: "" }])
            }
          >
            ＋ הוספת שלב
          </Btn>
        </>
      ) : op === "fields" ? (
        <>
          <Ordered
            list={fields}
            put={update}
            render={(f, set) => (
              <div style={stack}>
                <div style={grid(125)}>
                  <Field
                    label="שם השדה"
                    value={f.name}
                    set={(name) => set({ ...f, name })}
                  />
                  <Field
                    label="סוג"
                    options={["טקסט", "מספר", "תאריך", "רשימה"]}
                    value={f.type}
                    set={(v) => set({ ...f, type: v as F["type"] })}
                  />
                  {f.type === "רשימה" && (
                    <Field
                      label="ערכים בהפרדת פסיק"
                      value={f.options.join(",")}
                      set={(v) => set({ ...f, options: v.split(",") })}
                    />
                  )}
                </div>
                <div style={between}>
                  <Tick
                    value={f.required}
                    set={(required) => set({ ...f, required })}
                  >
                    שדה חובה
                  </Tick>
                  <Btn
                    mode="danger"
                    onClick={() => update(fields.filter((x) => x !== f))}
                  >
                    הסרת שדה
                  </Btn>
                </div>
              </div>
            )}
          />
          <Btn
            onClick={() =>
              update([
                ...fields,
                {
                  name: "",
                  id: id(),
                  type: "טקסט",
                  required: false,
                  options: [],
                },
              ])
            }
          >
            ＋ הוספת שדה
          </Btn>
        </>
      ) : (
        <>
          <Sub>
            גררו את העמודות לסדר הרצוי או השתמשו בחצים. הבחירה משותפת לכל הצוות.
          </Sub>
          <Ordered
            list={layout}
            put={put}
            render={(x, set) => (
              <Tick value={x.visible} set={(visible) => set({ ...x, visible })}>
                {labels[x.key]}
              </Tick>
            )}
          />
        </>
      )}
      <Btn
        mode="main"
        onClick={() =>
          show({
            kind: "save",
            title: "שמירת שינויים",
            payload:
              op === "list"
                ? { op, kind: k, steps }
                : op === "layout"
                  ? { op, table, layout }
                  : {
                      op,
                      table,
                      fields: fields.map((f) => ({
                        ...f,
                        options:
                          f.type === "רשימה"
                            ? f.options.map((x) => x.trim()).filter(Boolean)
                            : [],
                      })),
                    },
          })
        }
      >
        שמור שינויים
      </Btn>
    </div>
  );
}
function Settings({ op }: { op: string }) {
  const { s, t } = useApp(),
    [which, choose] = useState(op === "list" ? "issue" : "items");
  return (
    <section style={{ ...box(t), ...stack }}>
      <H>
        {op === "list"
          ? "צ׳קליסטים ואישורים"
          : op === "layout"
            ? "התאמת עמודות"
            : "שדות מותאמים אישית"}
      </H>
      <div style={row}>
        {(op === "list" ? kinds : ["items", "people"]).map((k) => (
          <Btn
            key={k}
            mode={which === k ? "main" : "base"}
            onClick={() => choose(k)}
          >
            {op === "list"
              ? actions[k as Kind]
              : k === "items"
                ? "ציוד"
                : "אנשים"}
          </Btn>
        ))}
      </div>
      <Designer key={which + s.config.revision} op={op} which={which} />
    </section>
  );
}
export function Backups({ admin = false }: { admin?: boolean }) {
  const { s, t, show, call } = useApp();
  return (
    <div style={stack}>
      <H>גיבויים וייצוא</H>
      <div style={between}>
        <Sub style={{ overflowWrap: "anywhere" }}>
          <bdi>{s.config.folder}</bdi>
        </Sub>
        {admin && (
          <Btn
            onClick={() =>
              show({
                kind: "edit",
                title: "שינוי תיקיית גיבוי",
                op: "folder",
                secure: true,
              })
            }
          >
            שינוי תיקייה
          </Btn>
        )}
      </div>
      <div style={row}>
        {[false, true].map((excel) => (
          <Btn
            key={String(excel)}
            mode={excel ? "base" : "main"}
            onClick={() =>
              show({
                kind: "save",
                title: excel ? "ייצוא Excel" : "גיבוי מלא JSON",
                payload: { op: "backup", excel },
                regular: true,
              })
            }
          >
            {excel ? <FileSpreadsheet size={16} /> : <FileJson size={16} />}
            {excel ? "ייצוא Excel" : "גיבוי מלא JSON"}
          </Btn>
        ))}
      </div>
      {admin && (
        <>
          <div style={row}>
            <Btn
              onClick={() =>
                show({
                  kind: "upload",
                  title: "ייבוא שורות מ־Excel",
                  mode: "import",
                  wide: true,
                })
              }
            >
              ייבוא Excel
            </Btn>
            <Btn
              onClick={() =>
                show({
                  kind: "upload",
                  title: "שחזור מלא מגיבוי",
                  mode: "restore",
                  wide: true,
                })
              }
            >
              שחזור JSON או Excel
            </Btn>
          </div>
          <Sub>
            לייבוא חדש מלאו את הגיליונות ״הוספת אנשים״ ו״קליטת ציוד״ בקובץ
            הייצוא. שחזור מלא קורא את תמונת המצב המקורית השמורה בקובץ ומחליף את
            הנתונים הקיימים.
          </Sub>
        </>
      )}
      <H small>היסטוריית גיבויים ושחזורים</H>
      {s.backups.length === 0 && <Empty>עדיין לא נוצרו גיבויים</Empty>}
      {s.backups.map((b) => (
        <div
          key={b.id}
          style={{ ...between, padding: "9px 0", borderTop: line(t) }}
        >
          <div style={{ maxWidth: "100%", overflowWrap: "anywhere" }}>
            <bdi>{b.file}</bdi>
            <Sub>
              {b.action} · {b.format} · {stamp(b.when)} · {b.by}
            </Sub>
            <Sub>
              <bdi>{b.path}</bdi>
            </Sub>
          </div>
          <div style={row}>
            {!b.path.startsWith("קובץ") && (
              <Btn mode="flat" onClick={() => call({ op: "open", id: b.id })}>
                <FolderOpen size={16} />
                מיקום
              </Btn>
            )}
            {admin && (
              <Btn
                mode="danger"
                onClick={() =>
                  show({
                    kind: "edit",
                    title: "מחיקת רשומה בלבד",
                    detail: b.file,
                    id: b.id,
                    op: "deleteBackup",
                    secure: true,
                  })
                }
              >
                <Trash2 size={15} />
              </Btn>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
export function Upload({ d }: { d: Dialog }) {
  const { call, t, close, notice, run } = useApp(),
    [file, pick] = useState<File>(),
    [preview, set] = useState<any>(),
    [checked, mark] = useState(false),
    [reviewCode, putCode] = useState("");
  if (!preview)
    return (
      <Confirm
        body={{ op: "preview", mode: d.mode, filename: file?.name }}
        manual={false}
        secure
        disabled={!file}
        submit="גיבוי וטעינת תצוגה מקדימה"
        onDone={async (b) => {
          if (!file) return;
          const reader = new FileReader();
          reader.onerror = () => notice("לא ניתן לקרוא את הקובץ", true);
          reader.onload = async () => {
            const r = await call({
              ...b,
              file: String(reader.result).split(",")[1],
            });
            if (r) {
              set(r);
              mark(true);
            }
          };
          reader.readAsDataURL(file);
        }}
      >
        <Sub>
         לפני התצוגה יישמר גיבוי של המצב הנוכחי.{" "}
          {d.mode === "restore"
            ? "שחזור מחליף את המידע ומשאיר את קוד המנהל הנוכחי בתוקף."
            : "מכשירים חדשים ימתינו לאישורי קליטה."}
        </Sub>

        <input
          type="file"
          accept={d.mode === "import" ? ".xlsx" : ".json,.xlsx"}
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </Confirm>
    );
  const { data, issues, summary, id } = preview;
  const bad = issues && [...issues.items, ...issues.people].some(Boolean);
  return (
    <Confirm
      body={{ op: "restore", data, token: id, filename: file?.name }}
      manual={false}
      secure
      submit={data ? "אישור סופי לייבוא" : "אישור סופי לשחזור מלא"}
      disabled={!checked || bad}
      onDone={async (b) => {
        if (await run(b, 0)) close(100);
      }}
    >
      <Sub>הגיבוי נוצר בהצלחה · {file?.name}</Sub>
      {summary && <Data data={summary} />}
      {data && (
        <>
          {["people", "items"].map((k) => (
            <div key={k} style={stack}>
              <H small>
                {k === "people" ? "אנשים" : "ציוד"} · {data[k].rows.length}
              </H>
              <div style={{ overflow: "auto", maxHeight: 300 }}>
                <table style={{ textAlign: "right", fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th>בדיקה</th>
                      {data[k].headers.map((h: string) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data[k].rows.map((r: string[], i: number) => (
                      <tr key={i}>
                        <td
                          style={{
                            minWidth: 135,
                            color: issues[k][i] ? t.red : t.green,
                          }}
                        >
                          {issues[k][i] || "תקין"}
                        </td>
                        {r.map((v, j) => (
                          <td key={j} style={{ minWidth: 125 }}>
                            <Field
                              value={v}
                              set={(val) => {
                                data[k].rows[i][j] = val;
                                set({ ...preview });
                                mark(false);
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
          {(!checked || bad) && (
            <>
              <Field
                type="password"
                label="קוד מנהל לבדיקת התיקונים"
                value={reviewCode}
                set={putCode}
              />
              <Btn
                disabled={!reviewCode}
                onClick={async () => {
                  const r = await call({
                    op: "review",
                    token: id,
                    data,
                    code: reviewCode,
                  });
                  putCode("");
                  if (r) {
                    set({ ...preview, issues: r.issues });
                    mark(true);
                  }
                }}
              >
                בדיקת התיקונים
              </Btn>
            </>
          )}
        </>
      )}
    </Confirm>
  );
}
export function Admin() {
  const { show, t } = useApp(),
    [n, choose] = useState(0);
  const menu = [
    ["ניהול אנשים", Users],
    ["דגמים ומק״טים", Tags],
    ["צ׳קליסטים", ClipboardList],
    ["ניהול שדות", Settings2],
    ["עמודות", Columns3],
    ["גיבויים וייבוא", HardDrive],
    ["יומן פעילות", History],
    ["יומן שגיאות", TriangleAlert],
    ["קוד מנהל", ShieldCheck],
  ] as const;
  return (
    <div style={stack}>
      <H>ניהול מנהל</H>
      <div
        style={{
          display: "flex",
          gap: 20,
          alignItems: "start",
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            ...box(t),
            padding: 10,
            ...stack,
            gap: 5,
            flex: "1 1 170px",
          }}
        >
          {menu.map(([label, Icon], i) => (
            <Btn
              key={label}
              style={{ justifyContent: "start", padding: 12 }}
              mode={i === n ? "main" : "flat"}
              onClick={() => choose(i)}
            >
              <Icon size={17} />
              {label}
            </Btn>
          ))}
        </div>
        <div style={{ flex: "5 1 590px", minWidth: 0 }}>
          {n === 0 ? (
            <Records compact people />
          ) : n === 1 ? (
            <Catalog />
          ) : n < 5 ? (
            <Settings key={n} op={["list", "fields", "layout"][n - 2]} />
          ) : (
            <section style={{ ...box(t), ...stack }}>
              {n === 5 ? (
                <Backups admin />
              ) : n === 6 ? (
                <Logs admin />
              ) : n === 7 ? (
                <Errors admin />
              ) : (
                <>
                  <H>קוד מנהל</H>
                  <Sub>לשינוי הקוד הרגיל נדרשים מספר אישי וקוד מנהל ראשי.</Sub>
                  <Btn
                    onClick={() =>

                      show({
                        kind: "edit",
                        op: "code",
                        secure: true,
                        title: "שינוי קוד מנהל",
                      })
                    }
                  >
                    שינוי קוד
                  </Btn>
                </>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
