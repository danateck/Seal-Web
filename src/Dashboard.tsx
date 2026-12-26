import { useState } from "react";
import {
  Warehouse,
  UsersRound,
  Unplug,
  CircleAlert,
  MoveUpLeft,
  ArrowLeft,
  ArrowRightLeft,
  ClipboardCheck,
  Plus,
  History,
  Boxes,
  RadioTower,
  Layers,
  ChevronLeft,
} from "lucide-react";
import {
  useApp,
  Btn,
  box,
  line,
  row,
  stack,
  between,
  grid,
  H,
  Sub,
  Empty,
  FlowList,
  num,
  stamp,
} from "./ui";
import { recentWindow, approver, next, type Item, type Flow } from "./model";
export function Contours() {
  return (

    <svg
      viewBox="0 0 260 180"
      preserveAspectRatio="xMinYMid slice"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
      }}
      fill="none"
      stroke="#e3e9b3"
      opacity=".23"
      strokeWidth=".8"
    >
      {Array.from({ length: 19 }, (_, i) => (
        <path
          key={i}
          d={
            "M " +
            (12 + i * 7) +
            " 210 C " +
            (135 + i * 6) +
            " " +
            (88 - i * 3) +
            " " +
            (-71 + i * 6) +
            " " +
            (170 - i * 4) +
            " " +
            i * 5 +
            " " +
            (30 - i * 5) +
            " S 175 -5 178 -92"
          }
        />
      ))}
    </svg>
  );
}
export function Dashboard() {
  const { s, t, show, go } = useApp(),
    items = s.items.filter((x) => !x.archived);
  const stock = items.filter((i) => !i.holder),
    held = items.filter((i) => i.holder),
    pending = s.flows.filter((p) => p.status === "open"),
    since = Date.now() - recentWindow,
    recentLogs = s.logs.filter((l) => Date.parse(l.recorded) > since),
    transfers = s.flows.filter((p) => p.status === "done" && Date.parse(p.ended!) > since);
  const cards = [
    { label: "במחסן", rows: stock, icon: Warehouse, color: t.green },

    { label: "אצל אנשים", rows: held, icon: UsersRound, color: t.brand },
    {
      label: "לא עובדים",
      rows: items.filter((i) => i.fault),
      icon: CircleAlert,
      color: t.red,
    },
    {
      label: "אביזרים חסרים",
      rows: items.filter((i) => i.accessories.some((a) => a.missing)),
      icon: Unplug,
      color: t.orange,
    },
  ];
  const itemList = (title: string, xs: Item[]) =>
    show({ kind: "itemList", title, ids: xs.map((x) => x.id), wide: true });
  const flowList = (title: string, xs: Flow[]) =>
    show({ kind: "flowList", title, ids: xs.map((x) => x.id), wide: true });
  const roles = Array.from(
    new Set([
      "אפסנאי",
      "מרכז הנוב",
      "מדור צור",
      ...pending.map((f) => next(f)!.role),
    ]),
  );
  const names = Array.from(new Set(pending.map((f) => approver(next(f)))));
  const [byName, choose] = useState(false);
  const [hover, over] = useState(-1);
  const pct = items.length ? stock.length / items.length : 0;
  return (
    <div style={{ ...stack, gap: 22 }}>
      <div style={between}>
        <div>
          <h1 style={{ fontSize: 34, letterSpacing: -1.1, margin: 0 }}>
            לוח בקרה
          </h1>
          <Sub>תמונת מצב של המלאי ותהליכי האישור</Sub>
        </div>
        <div style={row}>
          <Btn
            onClick={() =>
              show({ kind: "logs", title: "יומן פעילות", wide: true })
            }
          >
            <History size={17} />
            יומן פעילות
          </Btn>
          <Btn
            mode="main"
            onClick={() =>
              show({ kind: "wizard", op: "intake", title: "קליטת ציוד" })
            }
          >
            <Plus size={18} />
            קליטת ציוד
          </Btn>
        </div>
      </div>
      <div style={grid(195)}>
        {cards.map(({ label, rows, icon: Icon, color }, i) => (
          <button
            key={label}
            onClick={() => itemList(label, rows)}
            onMouseEnter={() => over(i)}
            onMouseLeave={() => over(-1)}
            style={{
              ...box(t),
              position: "relative",
              overflow: "hidden",
              textAlign: "right",
              cursor: "pointer",
              font: "inherit",
              color: i ? t.ink : "#fffcf2",
              background: i ? t.panel : "#354d35",
              padding: "20px 23px",
              transition: "transform .2s",
              transform: hover === i ? "translateY(-3px)" : "",
            }}
          >
            {!i && <Contours />}
            <div style={between}>
              <div style={{ ...row, fontWeight: 560, fontSize: 16 }}>
                <span
                  style={{
                    display: "grid",
                    placeItems: "center",
                    width: 39,
                    height: 39,
                    borderRadius: 12,
                    background: i ? color + "12" : "#ffffff1f",
                    color: i ? color : "#eef2d2",
                  }}
                >
                  <Icon size={21} />
                </span>
                {label}
              </div>
              <MoveUpLeft size={17} color={i ? t.muted : "#dae3cb"} />
            </div>
            <div
              style={{ ...row, marginTop: 17, gap: 12, alignItems: "baseline" }}
            >
              <strong style={{ ...num, fontSize: 39, letterSpacing: -1.5 }}>
                {rows.length}
              </strong>
              <span style={{ color: i ? t.muted : "#e3e8d9", fontSize: 13 }}>
                מכשירים
              </span>
            </div>
          </button>
        ))}
      </div>
      <div style={grid(310)}>
        <section style={{ ...box(t), ...stack }}>
          <div style={between}>
            <H>חלוקת המלאי</H>
            <Boxes size={19} color={t.muted} />
          </div>
          <div
            style={{
              display: "grid",
              placeItems: "center",
              margin: "auto",
              position: "relative",
              width: 173,
              height: 173,
            }}
          >
            <svg
              viewBox="0 0 120 120"
              style={{
                width: "100%",
                height: "100%",
                transform: "rotate(-90deg)",
              }}
            >
              <circle
                cx="60"
                cy="60"
                r="50"
                strokeWidth="11"
                fill="none"
                stroke={t.line}
              />
              {[stock, held].map((xs, i) =>
                xs.length ? (
                  <circle
                    key={i}
                    cx="60"
                    cy="60"
                    r="50"
                    strokeWidth="11"
                    fill="none"
                    stroke={i ? t.gold : t.brand}
                    pathLength="100"
                    strokeDasharray={
                      Math.max(
                        0.2,
                        (xs.length / items.length) * 100 -
                          (pct > 0 && pct < 1 ? 1 : 0),
                      ) + " 100"
                    }
                    strokeDashoffset={i ? -pct * 100 : 0}
                    style={{ cursor: "pointer" }}
                    onClick={() => itemList(cards[i].label, xs)}
                  />
                ) : null,
              )}
            </svg>
            <Btn
              mode="flat"
              style={{
                position: "absolute",
                display: "block",
                borderRadius: 60,
                padding: 19,
              }}
              onClick={() => itemList("כל המכשירים", items)}
            >
              <strong style={{ ...num, fontSize: 34, color: t.ink }}>
                {items.length}
              </strong>
              <Sub>סה״כ פעילים</Sub>
            </Btn>
          </div>
          <div>
            {cards.slice(0, 2).map(({ label, rows }, i) => (
              <Btn
                key={label}
                mode="flat"
                style={{
                  width: "100%",
                  justifyContent: "space-between",
                  color: t.ink,
                }}
                onClick={() => itemList(label, rows)}
              >
                <span style={row}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 4,
                      background: i ? t.gold : t.brand,
                    }}
                  />
                  {label}
                </span>
                <span style={row}>
                  <b>{rows.length}</b>
                  <Sub>
                    {items.length
                      ? Math.round((rows.length / items.length) * 100)
                      : 0}
                    %
                  </Sub>
                </span>
              </Btn>
            ))}
          </div>
        </section>
        <section style={{ ...box(t), ...stack }}>
          <div style={between}>
            <H>ממתינים לאישור</H>
            <ClipboardCheck size={20} color={t.muted} />
          </div>
          <div style={between}>
            <Btn mode="flat" onClick={() => flowList("כל הממתינים", pending)}>
              <strong style={{ ...num, fontSize: 35, color: t.ink }}>
                {pending.length}
              </strong>
              <Sub>תהליכים</Sub>
            </Btn>
            <Btn mode="soft" onClick={() => choose(!byName)}>
              {byName ? "לפי תפקיד" : "לפי מאשר"}
            </Btn>
          </div>
          <div style={{ ...stack, gap: 9, maxHeight: 200, overflow: "auto" }}>
            {(byName ? names : roles).map((r, i) => {
              const xs = pending.filter(
                (p) => (byName ? approver(next(p)) : next(p)?.role) === r,
              );
              return (
                <Btn
                  key={r}
                  mode="flat"
                  onClick={() => flowList("ממתינים · " + r, xs)}
                  style={{ display: "block", width: "100%", color: t.ink }}
                >
                  <div style={between}>
                    <span>{r}</span>
                    <b>{xs.length}</b>
                  </div>
                  <div
                    style={{
                      height: 8,
                      borderRadius: 7,
                      background: t.soft,
                      marginTop: 8,
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        borderRadius: 7,
                        width:
                          (xs.length / Math.max(1, pending.length)) * 100 + "%",
                        background: [t.purple, t.gold, t.brand][i % 3],
                      }}
                    />
                  </div>
                </Btn>
              );
            })}
            {byName && !names.length && <Empty>אין תהליכים פתוחים</Empty>}
          </div>
          <Btn
            mode="flat"
            style={{
              marginTop: "auto",
              justifyContent: "space-between",
              color: t.ink,
              borderTop: line(t),
              paddingTop: 15,
              borderRadius: 0,
            }}
            onClick={() => flowList("העברות ב־30 הימים האחרונים", transfers)}
          >
            <span style={row}>
              <ArrowRightLeft size={17} />
              העברות ב־30 הימים האחרונים
            </span>
            <b>{transfers.length}</b>

          </Btn>
        </section>
        <section style={{ ...box(t), ...stack, gap: 8 }}>
          <div style={{ ...between, marginBottom: 4 }}>
            <H>פעילות ב־30 הימים האחרונים</H>
            <History size={19} color={t.muted} />
          </div>
          {!recentLogs.length && <Empty>אין פעילות בתקופה זו</Empty>}
          {recentLogs.slice(0, 5).map((l) => (
            <Btn
              key={l.id}

              mode="flat"
              onClick={() =>
                show({ kind: "logs", title: "יומן פעילות", wide: true })
              }
              style={{
                ...between,
                flexWrap: "nowrap",
                textAlign: "right",
                padding: "5px 0",
                color: t.ink,
              }}
            >
              <div style={{ ...row, minWidth: 0, flexWrap: "nowrap" }}>
                <span
                  style={{
                    display: "grid",
                    placeItems: "center",
                    padding: 9,
                    background: t.soft,
                    color: t.brand,
                    borderRadius: 12,
                  }}
                >
                  <Layers size={16} />
                </span>
                <div style={{ overflow: "hidden" }}>
                  <div style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                    {l.title}
                  </div>
                  <Sub
                    style={{
                      fontSize: 12,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {l.subject || l.by}
                  </Sub>
                </div>
              </div>
              <Sub style={{ fontSize: 12 }}>{stamp(l.recorded)}</Sub>
            </Btn>
          ))}

          <Btn
            mode="flat"
            style={{ marginTop: "auto", alignSelf: "start" }}
            onClick={() =>
              show({ kind: "logs", title: "יומן פעילות", wide: true })
            }
          >
            לכל האירועים
            <ArrowLeft size={16} />
          </Btn>

        </section>
      </div>
      <section style={{ ...box(t), ...stack }}>
        <div style={between}>
          <H>תהליכים פתוחים</H>
          <Btn mode="flat" onClick={() => go(1)}>
            למאגר הציוד
            <ArrowLeft size={16} />
          </Btn>
        </div>
        <FlowList />
      </section>
    </div>
  );
}
