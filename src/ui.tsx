import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  type CSSProperties as CSS,
  type ReactNode as Child,
} from "react";
import {
  X,
  ArrowLeft,
  Check,
  LockKeyhole,
  IdCard,
  ChevronLeft,
} from "lucide-react";
import {
  type View,
  type Table,
  type Item,
  type Person,
  type Log,
  who,
  actions,
  approver,
  next,
} from "./model";
export type Obj = Record<string, any>;
export type Dialog = { kind: string; title: string; [k: string]: any };
export const light = {
  bg: "#E9EEF2",
  panel: "#F8FAFC",
  ink: "#273646",
  muted: "#5A6C7B",
  line: "#D5DFE6",
  brand: "#405A73",
  soft: "#E0E8EF",
  green: "#327047",
  red: "#b24135",
  orange: "#af5e1c",
  purple: "#795399",
  gold: "#d5a65e",
  hover: "#E4EBF1",
};

export const night = {
  bg: "#293440",
  panel: "#354451",
  ink: "#F0F4F8",
  muted: "#BAC8D6",
  line: "#536375",
  brand: "#ABC3DA",
  soft: "#405264",
  green: "#88d7a0",
  red: "#ff958b",
  orange: "#ffbe73",
  purple: "#d8a9ff",
  gold: "#e4b06a",
  hover: "#405060",
};
export type Theme = typeof light;
export const ctx = createContext<{
  s: View;
  t: Theme;
  show: (d: Dialog) => void;
  close: (n?: number) => void;
  call: (b: Obj) => Promise<any>;
  run: (b: Obj, n?: number) => Promise<boolean>;
  notice: (text: string, error?: boolean) => void;
  connected: boolean;
  busy: boolean;
  go: (tab: number) => void;
  tab: number;
}>(null!);
export const useApp = () => useContext(ctx);
export const row: CSS = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  flexWrap: "wrap",
};
export const between: CSS = { ...row, justifyContent: "space-between" };
export const stack: CSS = {
  display: "flex",
  flexDirection: "column",
  gap: 16,
  minWidth: 0,
};
export const grid = (size = 200): CSS => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(min(" + size + "px,100%),1fr))",
  gap: 14,
});
export const font = "Heebo, Arial, sans-serif";
export const line = (t: Theme) => "1px solid " + t.line;
export const box = (t: Theme): CSS => ({
  background: t.panel,
  border: line(t),
  borderRadius: 19,
  padding: 22,
  boxShadow: "0 2px 5px #393b2003",
  minWidth: 0,
});
export const num: CSS = {
  fontFamily: "Arial, sans-serif",
  fontVariantNumeric: "tabular-nums",
  direction: "ltr",
  display: "inline-block",
};
export const stamp = (v: string) =>
  v.length === 10
    ? v.split("-").reverse().join("/")
    : new Date(v).toLocaleString("he-IL", {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
export async function request(b: Obj) {
  const response = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(b),
  });
  const out = await response.json();
  if (!response.ok) throw Error(out.error);
  return out;
}
export function Btn({
  children,
  onClick,
  mode = "base",
  style,
  title,
  disabled,
  submit = false,
}: {
  children: Child;
  onClick?: () => void;
  mode?: "main" | "flat" | "danger" | "base" | "soft";
  style?: CSS;
  title?: string;
  disabled?: boolean;
  submit?: boolean;
}) {
  const { t } = useApp(),
    [over, set] = useState(false);
  return (
    <button
      title={title}
      type={submit ? "submit" : "button"}
      disabled={disabled}
      onMouseEnter={() => set(true)}
      onMouseLeave={() => set(false)}
      onClick={onClick}
      style={{
        ...row,
        display: "inline-flex",
        flexWrap: "nowrap",
        justifyContent: "center",
        font: "inherit",
        fontSize: 14,
        fontWeight: 550,
        padding: mode === "flat" ? "5px 7px" : "9px 16px",
        borderRadius: 10,
        border: mode === "base" ? line(t) : "1px solid transparent",
        background:
          mode === "main"
            ? t.brand
            : mode === "danger"
              ? t.red + "15"
              : over
                ? t.hover
                : mode === "soft"
                  ? t.soft
                  : mode === "flat"
                    ? "transparent"
                    : t.panel,
        color:
          mode === "main"
            ? t.panel
            : mode === "danger"
              ? t.red
              : mode === "base"
                ? t.ink
                : t.brand,
        whiteSpace: "nowrap",
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.48 : 1,
        transition: "background .15s,filter .15s",
        filter: over && !disabled ? "brightness(.96)" : "",
        ...style,
      }}
    >
      {children}
    </button>
  );
}
export function Sub({ children, style }: { children: Child; style?: CSS }) {
  const { t } = useApp();
  return (
    <div style={{ fontSize: 14, color: t.muted, ...style }}>{children}</div>
  );
}
export function H({
  children,
  small = false,
}: {
  children: Child;
  small?: boolean;
}) {
  return (
    <div
      style={{
        fontWeight: 680,
        fontSize: small ? 16 : 19,
        letterSpacing: -0.45,
      }}
    >
      {children}
    </div>
  );
}
export function Pill({ children, color }: { children: Child; color?: string }) {
  const { t } = useApp(),
    c = color || t.green;
  return (
    <span
      style={{
        ...row,
        display: "inline-flex",
        gap: 6,
        fontSize: 13,
        fontWeight: 550,
        borderRadius: 7,
        padding: "4px 9px",
        background: c + "15",
        color: c,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: 9, background: c }} />
      {children}
    </span>
  );
}
export function Field({
  label,
  value,
  set,
  type = "text",
  options,
  hint,
  disabled,
  focus,
  required,
  list,
  digits,
}: {
  label?: string;

  value: any;
  set: (v: string) => void;
  type?: string;
  options?: (string | [string, string])[];
  hint?: string;
  disabled?: boolean;
  focus?: boolean;
  required?: boolean;
  list?: string;
  digits?: "num" | "serial";
}) {
  const { t } = useApp();

  const props = {
    value: value ?? "",
    onChange: (e: any) => set(e.target.value),
    required,
    autoFocus: focus,
    disabled,
    autoComplete: "off",
    style: {
      width: "100%",
      boxSizing: "border-box",
      padding: "10px 12px",
      font: "inherit",
      fontWeight: 400,
      fontSize: 14,
      background: t.panel,
      border: line(t),
      borderRadius: 10,
      color: t.ink,
      outlineColor: t.brand,
      accentColor: t.brand,
      minWidth: 0,
    } as CSS,
  };
  return (
    <label style={{ ...stack, gap: 6, fontSize: 14, fontWeight: 550 }}>
      {label && (
        <span>
          {label}
          {required ? " *" : ""}
        </span>
      )}
      {options ? (
        <select {...props}>
          <option value="">{hint || "בחירה"}</option>
          {options.map((x) => {
            const [v, k] = typeof x === "string" ? [x, x] : x;
            return (
              <option key={v} value={v}>
                {k}
              </option>
            );
          })}
        </select>
      ) : type === "area" ? (
        <textarea {...props} rows={4} placeholder={hint} />
      ) : (
        <input
          {...props}
          list={list}
          inputMode={digits ? "numeric" : undefined}
          pattern={digits === "num" ? "[0-9]{6,}" : digits ? "[0-9]+" : undefined}
          title={digits === "num" ? "לפחות 6 ספרות" : digits ? "ספרות בלבד" : undefined}
          type={type}
          step={type === "number" ? "any" : undefined}
          placeholder={hint}
        />
      )}
    </label>
  );
}
export function Tick({
  children,
  value,
  set,
}: {
  children: Child;
  value: boolean;
  set: (v: boolean) => void;
}) {
  const { t } = useApp();
  return (
    <label style={{ ...row, fontSize: 14, cursor: "pointer", gap: 6 }}>
      <input
        type="checkbox"
        style={{ accentColor: t.brand, width: 17, height: 17 }}
        checked={!!value}
        onChange={(e) => set(e.target.checked)}
      />
      {children}
    </label>
  );
}
export function Empty({ children }: { children: Child }) {
  const { t } = useApp();
  return (
    <div
      style={{
        padding: "26px 14px",
        fontSize: 14,
        textAlign: "center",
        background: t.bg,
        borderRadius: 13,
        color: t.muted,
      }}
    >
      {children}
    </div>
  );
}
export function Modal({
  title,
  children,
  wide = false,
  active = true,
}: {
  title: string;
  children: Child;
  wide?: boolean;
  active?: boolean;
}) {
  const { close, t, busy } = useApp();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (active && e.key === "Escape" && !busy) close();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  });
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 8,
        display: active ? "grid" : "none",
        placeItems: "center",
        background: "#11190e78",
        backdropFilter: "blur(4px)",
        padding: 14,
      }}
    >
      <section
        role="dialog"
        aria-label={title}
        style={{
          ...box(t),
          padding: 0,
          width: "100%",
          maxWidth: wide ? 940 : 560,
          maxHeight: "91vh",
          overflow: "auto",
          boxShadow: "0 30px 80px #0d130d29",
        }}
      >
        <div
          style={{
            ...between,
            position: "sticky",
            top: 0,
            zIndex: 2,
            background: t.panel,
            borderBottom: line(t),
            padding: "17px 24px",
          }}
        >
          <H>{title}</H>
          <Btn
            disabled={busy}
            mode="flat"
            title="סגירה"
            onClick={() => close()}
          >
            <X size={20} />
          </Btn>
        </div>
        <div style={{ ...stack, padding: 24 }}>{children}</div>
      </section>
    </div>
  );
}
export function useForm(initial: Obj = {}) {
  const [b, put] = useState<Obj>(initial);
  const set = (k: string, v: any) => put((old) => ({ ...old, [k]: v }));
  const input = (
    k: string,
    label: string,
    opts: Partial<React.ComponentProps<typeof Field>> = {},
  ) => (
    <Field
      key={k}
      digits={k === "num" || k === "serial" ? k : undefined}
      label={label}
      value={b[k]}
      set={(v) => set(k, v)}
      {...opts}
    />
  );
  return { b, set, input, put };
}
export function Confirm({
  body,
  secure = false,
  children,
  manual = true,
  actor,
  submit = "אישור ושמירה",
  onDone,
  disabled = false,
}: {
  body: Obj;
  secure?: boolean;
  children?: Child;
  manual?: boolean;
  actor?: string;
  submit?: string;
  onDone?: (data: Obj) => Promise<void>;
  disabled?: boolean;
}) {
  const { run, busy, connected, t } = useApp(),
    { b, input } = useForm();
  const [confirm, set] = useState(false);
  const protectedOp =
    secure || (b.at && Date.now() - Date.parse(b.at) > 48 * 3600000);
  return (
    <form
      autoComplete="off"
      style={stack}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!confirm) {
          set(true);
          return;
        }
        const data = { ...body, ...b, actor: actor || b.actor };
        if (onDone) await onDone(data);
        else await run(data);
      }}
    >
      <div style={{ ...stack, display: confirm ? "none" : "flex" }}>
        {children}
        {manual && (
          <details>
            <summary
              style={{ cursor: "pointer", color: t.muted, fontSize: 14 }}
            >
              מועד האירוע · {b.at || "עכשיו"}
            </summary>
            {input("at", "מועד בעבר (רשות)", { type: "datetime-local" })}
          </details>
        )}
      </div>
      {confirm && (
        <>
          <H small>אישור הפעולה</H>
          <Sub>
            {submit} ·{" "}
            {body.name ||
              body.serial ||
              body.filename ||
              "הרישום יישמר ביומן הפעילות"}
          </Sub>
          {!actor && (
            <div style={stack}>
              <IdCard size={21} />
              {input("actor", "מספר אישי של איש הצוות", {
                required: true,
                focus: true,
              })}
            </div>
          )}
          {protectedOp && (
            <>
              <LockKeyhole size={19} />
              {input("code", body.op === "code" ? "קוד מנהל ראשי" : "קוד מנהל", { required: true, type: "password" })}
            </>
          )}
        </>
      )}
      <div style={{ ...between, borderTop: line(t), paddingTop: 15 }}>
        {confirm ? (
          <Btn onClick={() => set(false)}>חזרה לתיקון</Btn>
        ) : (
          <Sub>{secure ? "נדרש קוד מנהל" : ""}</Sub>
        )}
        <Btn mode="main" submit disabled={!connected || busy || disabled}>
          {confirm ? <Check size={17} /> : <ArrowLeft size={17} />}
          {confirm ? submit : "המשך לאישור"}
        </Btn>
      </div>
    </form>
  );
}
export const card = (x: Person | Item): Dialog => ({
  kind: "card",
  id: x.id,
  table: "serial" in x ? "items" : "people",
  title: "serial" in x ? "כרטיס מכשיר · " + x.serial : "כרטיס אדם · " + x.name,
  wide: true,
});
export const workflow = (x: Item, op: string) => ({
  kind: "wizard",
  title: actions[op as keyof typeof actions],
  id: x.id,
  op,
});
export function ItemLink({ x }: { x: Item }) {
  const { show, s } = useApp();
  return (
    <Btn mode="flat" onClick={() => show(card(x))}>
      <bdi>{x.serial}</bdi> · {s.models.find((m) => m.id === x.model)?.name}
      <ChevronLeft size={16} />
    </Btn>
  );
}
export function Data({ data }: { data: Obj }) {
  const { t } = useApp();
  return (
    <div
      style={{ ...grid(155), padding: 17, background: t.bg, borderRadius: 13 }}
    >
      {Object.entries(data).map(([k, v]) => (
        <div key={k} style={{ overflowWrap: "anywhere" }}>
          <Sub>{k}</Sub>
          <strong style={{ fontSize: 15 }}>{v || "—"}</strong>
        </div>
      ))}
    </div>
  );
}
export function FlowList({ ids }: { ids?: string[] }) {
  const { s, t, show } = useApp(),
    rows = s.flows.filter((p) =>
      ids ? ids.includes(p.id) : p.status === "open",
    );
  return rows.length ? (
    <div>
      {rows.map((p) => {
        const x = p.draft || s.items.find((i) => i.id === p.item)!;
        return (
          <div
            key={p.id}
            style={{ ...between, borderBottom: line(t), padding: "12px 0" }}
          >
            <Btn mode="flat" onClick={() => show(card(x))}>
              <bdi>{x.serial}</bdi> · {actions[p.kind]}
              <ChevronLeft size={16} />
            </Btn>
            <Sub>
              {p.to
                ? who(s.people.find((y) => y.id === p.to))
                : p.kind === "archive"
                  ? "ארכיון"
                  : "מחסן"}
            </Sub>
            <Pill color={p.status === "open" ? t.purple : t.green}>
              {p.status === "open" ? "ממתין ל" + approver(next(p)) : "הושלם"}
            </Pill>
          </div>
        );
      })}
    </div>
  ) : (
    <Empty>אין תהליכים להצגה</Empty>
  );
}
