import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Anchor,
  LayoutDashboard,
  Package,
  UsersRound,
  ShieldCheck,
  Sun,
  Moon,
  HardDrive,
  TriangleAlert,
  Check,
  LockKeyhole,
  ChevronLeft,
  ArrowLeft,
  Warehouse,
} from "lucide-react";
import { Dashboard, Contours } from "./Dashboard";
import { Admin, Errors, Backups, Upload } from "./Admin";
import { Edit, Wizard } from "./Forms";
import { Records, Card, Logs } from "./Records";
import {
  Btn,
  H,
  Sub,
  Confirm,
  Modal,
  FlowList,
  useApp,
  useForm,
  ctx,
  light,
  night,
  font,
  stack,
  between,
  grid,
  row,
  box,
  line,
  request,
  type Dialog,
  type Obj,
} from "./ui";
import { type View } from "./model";
document.body.style.margin = "0";
for (const subset of ["hebrew", "latin"]) {
  const f = new FontFace(
    "Heebo",
    "url(/heebo-" + subset + "-wght-normal.woff2)",
    {
      weight: "100 900",
      unicodeRange:
        subset === "hebrew"
          ? "U+0590-05FF,U+FB1D-FB4F"
          : "U+0000-00FF,U+2000-206F",
    },
  );
  f.load()
    .then((x) => document.fonts.add(x))
    .catch(() => {});
}
function Brand({ inverse = false }: { inverse?: boolean }) {
  const { t } = useApp();
  return (
    <div style={{ ...row, gap: 10, color: inverse ? "white" : t.brand }}>
      <span
        style={{
          display: "grid",
          placeItems: "center",
          background: inverse ? "#ffffff23" : t.brand,
          color: inverse ? "#fff" : t.panel,
          width: 40,
          height: 40,
          borderRadius: 13,
        }}
      >
        <Anchor size={25} strokeWidth={1.8} />
      </span>
      <b style={{ font: "800 24px Arial", letterSpacing: 1.4 }}>SEAL</b>
    </div>
  );
}
function Setup() {
  const { t, run, busy, notice, connected } = useApp(),
    { b, input } = useForm();
  return (
    <div
      style={{
        maxWidth: 920,
        margin: "6vh auto",
        ...box(t),
        display: "flex",
        flexWrap: "wrap",
        padding: 0,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          flex: "1 1 230px",
          position: "relative",
          color: "#fff",
          background: "#344b35",
          ...stack,
          padding: 42,
          justifyContent: "space-between",
          gap: 55,
        }}
      >
        <Contours />
        <Brand inverse />
        <div style={{ position: "relative" }}>
          <Warehouse size={45} strokeWidth={1.3} />
          <h1 style={{ fontSize: 37, lineHeight: 1.24, margin: "22px 0 15px" }}>
            ניהול ציוד
            <br />
            ואחריות במחסן
          </h1>
          <div style={{ color: "#e3e6d4" }}>
            מלאי, מסירות ואישורים במקום אחד.
          </div>
        </div>
        <div style={{ fontSize: 13, opacity: 0.75 }}>
          מערכת מקומית · הנתונים נשמרים במחשב הזה
        </div>
      </div>
      <form
        autoComplete="off"
        style={{ ...stack, padding: 40, flex: "1.35 1 280px" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (b.code !== b.verify) return notice("הקודים אינם זהים", true);
          run({ ...b, op: "setup" }, 0);
        }}
      >
        <H>הגדרה ראשונית</H>
        <Sub>
          איש הצוות הראשון יוגדר כאפסנאי ויוכל לאשר קליטות. בהמשך אפשר להוסיף
          אנשי צוות ולשנות את הצ׳קליסטים.
        </Sub>
        {input("name", "שם מלא", { required: true })}
        <div style={grid(120)}>
          {input("num", "מספר אישי", { required: true })}
          {input("unit", "יחידה", { required: true })}
        </div>
        {input("code", "בחירת קוד מנהל", { type: "password", required: true })}
        {input("verify", "אימות קוד מנהל", {
          type: "password",
          required: true,
        })}
        <Btn mode="main" submit disabled={busy || !connected}>
          שמירה וכניסה למערכת
          <ArrowLeft size={17} />
        </Btn>
      </form>
    </div>
  );
}
function Gate() {
  const { go, call } = useApp(),
    { b, input } = useForm();
  return (
    <form
      style={stack}
      onSubmit={async (e) => {
        e.preventDefault();
        if (await call({ op: "access", code: b.code })) go(2);
      }}
    >
      <LockKeyhole size={26} />
      <Sub>בכל כניסה ללשונית הניהול יש להזין קוד מחדש.</Sub>
      {input("code", "קוד מנהל", {
        type: "password",
        focus: true,
        required: true,
      })}
      <Btn mode="main" submit>
        כניסה
      </Btn>
    </form>
  );
}
function WindowContent({ d }: { d: Dialog }) {
  switch (d.kind) {
    case "gate":
      return <Gate />;
    case "people":
      return <Records people compact />;
    case "logs":
      return <Logs id={d.id} />;
    case "errors":
      return <Errors />;
    case "backup":
      return <Backups />;
    case "itemList":
      return <Records ids={d.ids} />;
    case "flowList":
      return <FlowList ids={d.ids} />;
    case "card":
      return <Card d={d} />;
    case "edit":
      return <Edit d={d} />;
    case "wizard":
      return <Wizard d={d} />;
    case "upload":
      return <Upload d={d} />;
    case "save":
      return (
        <Confirm
          body={d.payload}
          manual={false}
          secure={!d.regular}
          submit={d.title}
        >
          <Sub>
            {d.title} ·{" "}
            {d.regular
              ? "הקובץ יישמר בתיקיית הגיבויים"
              : "השינוי יחול על כל המשתמשים"}
          </Sub>
        </Confirm>
      );
  }
}
function App() {
  const [s, update] = useState<View>(),
    [status, setStatus] = useState<Obj>({}),
    [tab, choose] = useState(0),
    [windows, open] = useState<Dialog[]>([]),
    [busy, wait] = useState(false),
    [toast, notify] = useState<Obj>(),
    [epoch, refresh] = useState(0);
  const timer = useRef(0),
    rev = useRef(-1),
    lock = useRef(false);
  const t = s?.config.dark ? night : light;
  function notice(text: string, error = false) {
    notify({ text, error });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => notify(undefined), 4300);
  }
  function absorb(r: any) {
    if (r?.connected === undefined) return;
    if (r.state && r.state.config.revision < rev.current) return;
    if (r.state) {
      update(r.state);
      rev.current = r.state.config.revision;
    }
    setStatus({
      connected: r.connected,
      tries: r.tries,
      warning: r.warning,
      setup: r.setup,
    });
  }
  function show(d: Dialog) {
    open((old) => [...old, { ...d, key: crypto.randomUUID() }]);
  }
  function close(n = 1) {
    if (n) open((old) => old.slice(0, -n));
  }
  function go(i: number) {
    open([]);
    choose(i);
    refresh((v) => v + 1);
    window.scrollTo(0, 0);
  }
  async function call(b: Obj) {
    try {
      const r = await request({ rev: rev.current, ...b });
      absorb(r);
      return r;
    } catch (e) {
      notice((e as Error).message, true);
      return null;
    }
  }
  async function run(b: Obj, n = 1) {
    if (lock.current) return false;
    lock.current = true;
    wait(true);
    try {
      const r = await call(b);
      if (!r) return false;
      close(n);
      if (b.op === "restore") go(0);
      if (r.message && b.op !== "theme") notice(r.message);
      return true;
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    let stopped = false;
    async function sync() {
      try {
        const r = await request({ op: "state", rev: rev.current });
        if (!stopped) absorb(r);
      } catch {
        if (!stopped) setStatus({ connected: false, server: true });
      }
    }
    sync();
    const h = setInterval(sync, 2500);
    return () => {
      stopped = true;
      clearInterval(h);
    };
  }, []);
  const banner =
    status.connected === false ? (
      <div
        role="alert"
        style={{
          ...between,
          background: "#a7352a",
          color: "white",
          padding: "10px 5%",
        }}
      >
        {status.server
           ? "השירות המקומי אינו זמין. יש להפעיל את SEAL."
          : status.tries >= 5
            ? "אין חיבור ל־MongoDB · הכתיבה חסומה · ניסיון אוטומטי כל 30 שניות. יש לבדוק את השירות אם התקלה נמשכת."
            : "אין חיבור ל־MongoDB · הכתיבה חסומה · ניסיון " +
              status.tries +

              " מתוך 5 בכל 10 שניות"}
        <div style={row}>
          <Btn onClick={() => show({ kind: "errors", title: "שגיאות" })}>
            יומן שגיאות
          </Btn>
          <Btn onClick={() => call({ op: "retry" })}>נסה להתחבר מחדש</Btn>
        </div>
      </div>
    ) : null;
  if (!s)
    return (
      <div dir="rtl" style={{ fontFamily: font, padding: 40 }}>
        {status.server
          ? "השירות המקומי אינו זמין. יש להפעיל את SEAL."
          : "מתחבר למערכת…"}
      </div>
    );
  const tabs = [
    ["לוח בקרה", LayoutDashboard],
    ["מאגר ציוד", Package],
    ["ניהול מנהל", ShieldCheck],
  ] as const;
  return (
    <ctx.Provider
      value={{
        s,
        t,
        call,
        run,
        go,
        tab,
        show,
        close,
        notice,
        busy,
        connected: status.connected,
      }}
    >
      <div
        style={{
          fontFamily: font,
          background: t.bg,
          color: t.ink,
          minHeight: "100vh",
          colorScheme: s.config.dark ? "dark" : "light",
          accentColor: t.brand,
        }}
      >
        {banner}
        {status.warning && (
          <div
            style={{
              background: t.orange + "1c",
              color: t.orange,
              padding: "10px 5%",
            }}
          >
            {status.warning}
          </div>
        )}
        {!status.setup && (
          <header
            inert={windows.length > 0}
            style={{ background: t.panel, borderBottom: line(t) }}
          >
            <div
              style={{
                ...between,
                maxWidth: 1400,
                margin: "auto",
                padding: "0 4.5%",
                minHeight: 78,
                gap: 18,
              }}
            >
              <Brand />
              <nav style={{ ...row, gap: 6 }}>
                {tabs.map(([label, Icon], i) => (
                  <Btn
                    key={label}
                    mode={tab === i ? "soft" : "flat"}
                    style={{
                      padding: "11px 17px",
                      fontSize: 15,
                      color: tab === i ? t.brand : t.muted,
                      fontWeight: tab === i ? 670 : 480,
                    }}
                    onClick={() =>
                      i === 2 && tab !== 2
                        ? show({ kind: "gate", title: "כניסת מנהל" })
                        : go(i)
                    }
                  >
                    <Icon size={18} />
                    {label}
                  </Btn>
                ))}
              </nav>
              <div style={row}>
                <Sub style={{ ...row, fontSize: 13, gap: 7 }}>
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 7,
                      background: status.connected ? t.green : t.red,
                    }}
                  />
                  {status.connected ? "מחובר מקומית" : "מנותק"}
                </Sub>
                <div
                  style={{ height: 21, borderLeft: line(t), margin: "0 5px" }}
                />
                <Btn
                  mode="flat"
                  title="מאגר אנשים"
                  onClick={() =>
                    show({ kind: "people", title: "אנשים וציוד", wide: true })
                  }
                >
                  <UsersRound size={19} />
                </Btn>
                <Btn
                  mode="flat"
                  title="גיבויים וייצוא"
                  onClick={() =>
                    show({
                      kind: "backup",
                      title: "גיבויים וייצוא",
                      wide: true,
                    })
                  }
                >
                  <HardDrive size={19} />
                </Btn>
                <Btn
                  mode="flat"
                  title="מצב יום ולילה"
                  disabled={!status.connected}
                  onClick={() => run({ op: "theme" }, 0)}
                >
                  {s.config.dark ? <Sun size={19} /> : <Moon size={19} />}
                </Btn>
              </div>
            </div>
          </header>
        )}
        <main
          inert={windows.length > 0}
          style={{ maxWidth: 1400, padding: "30px 4.5%", margin: "auto" }}
          key={epoch}
        >
          {status.setup ? (
            status.connected && <Setup />
          ) : tab === 0 ? (
            <Dashboard />
          ) : tab === 1 ? (
            <Records />
          ) : (
            <Admin />
          )}
          {!status.setup && (
            <footer style={{ ...between, marginTop: 26 }}>
              <div style={row}>
                <Btn
                  mode="flat"
                  onClick={() =>
                    show({ kind: "people", title: "אנשים וציוד", wide: true })
                  }
                >
                  מאגר אנשים
                </Btn>
                <Btn
                  mode="flat"
                  onClick={() =>
                    show({
                      kind: "backup",
                      title: "גיבויים וייצוא",
                      wide: true,
                    })
                  }
                >
                  גיבויים וייצוא
                </Btn>
                <Btn
                  mode="flat"
                  onClick={() =>
                    show({ kind: "errors", title: "יומן שגיאות", wide: true })
                  }
                >
                  יומן שגיאות
                </Btn>
              </div>
              <Sub style={{ fontSize: 12 }}>
                SEAL · System Equipment Accountability Log
              </Sub>
            </footer>
          )}
        </main>
        {windows.map((d, i) => (
          <Modal
            key={d.key}
            active={i === windows.length - 1}
            title={d.title}
            wide={d.wide}
          >
            <WindowContent d={d} />
          </Modal>
        ))}
        {toast && (
          <div
            role="status"
            style={{
              ...row,
              position: "fixed",
              bottom: 28,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 40,
              padding: "13px 24px",
              borderRadius: 14,
              color: "white",
              background: toast.error ? "#ad392e" : "#356847",
              boxShadow: "0 4px 24px #0002",
            }}
          >
            {toast.error ? <TriangleAlert size={18} /> : <Check size={18} />}
            {toast.text}
          </div>
        )}
      </div>
    </ctx.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
