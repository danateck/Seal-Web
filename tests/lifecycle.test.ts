import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID as uid } from "node:crypto";
import {
  apply,
  setup,
  validate,
  empty,
  admin,
  type Payload,
} from "../server/core";
import { next, day } from "../src/model";
function fixture() {
  let s = empty("C:\\SEAL");
  setup(s, { name: "מנהל ניסוי", unit: "א", num: "000001", code: "testing" });
  function doIt(op: string, b: Payload = {}) {
    const copy = structuredClone(s);
    apply(copy, { op, actor: "000001", ...b });
    validate(copy);
    s = copy;
  }
  const manage = (op: string, b: Payload) =>
    doIt(op, { code: "testing", ...b });
  manage("catalog", { name: "Device" });
  manage("catalog", { skuMode: true, key: "0001", description: "Type" });
  for (const num of ["000002", "000003"])
    doIt("person", { name: "אדם " + num, num, unit: "ב", role: "חבר" });
  const [staff, a, b] = s.people.map((x) => x.id);
  const item = {
    serial: "00123",
    sku: s.skus[0].id,
    model: s.models[0].id,
    from: a,
  };
  function vote(ok = true, actor = "000001") {
    const f = s.flows.find((f) => f.status === "open")!;
    doIt(ok ? "approve" : "reject", { actor, id: f.id, step: next(f)!.id });

  }
  function intake() {
    doIt("intake", item);
    vote();
    return s.items.at(-1)!.id;
  }
  return {
    get s() {
      return s;
    },
    staff,
    a,
    b,
    item,
    doIt,
    manage,
    vote,
    intake,
  };
}
test("pending intake, date, duplicate, cancellation, reuse after archive", () => {
  const f = fixture(),
    { doIt, item, vote } = f;
  assert.throws(() => doIt("intake", { ...item, at: "2024-04-05T16:00" }));
  assert.throws(() => doIt("intake", { ...item, broken: true }));
  doIt("intake", { ...item, broken: true, fault: "bad" });
  assert.equal(f.s.items.length, 0);
  assert.throws(() => doIt("intake", item));
  vote();
  const id = f.s.items[0].id;
  assert.equal(f.s.items[0].received, day());
  doIt("gear", { id, name: "charger" });
  doIt("archive", { id });
  vote(false);
  assert.equal(f.s.items[0].archived, false);
  doIt("archive", { id });
  vote();
  const fresh = f.intake();
  assert.notEqual(fresh, id);
  assert.equal(f.s.items[1].accessories.length, 0);
  assert.equal(f.s.items[1].fault, "");
  assert.throws(() => doIt("archive", { id: fresh }));
  assert.throws(() => doIt("fault", { id, broken: true, fault: "bad" }));
  assert.equal(
    f.s.history.filter((l) => l.refs.includes(fresh) && l.refs.includes(id))
      .length,
    0,
  );
});
test("accessories, fault and holder survive direct transfer, return waits for vote", () => {
  const f = fixture(),
    id = f.intake(),
    { doIt, vote, a, b, staff } = f;
  doIt("gear", { id, name: "cable" });
  const accessory = f.s.items[0].accessories[0].id;
  doIt("fault", { id, broken: true, fault: "fault" });
  assert.throws(() => doIt("gear", { id, accessory, remove: true }));
  assert.throws(() => doIt("issue", { id, to: a }));
  doIt("issue", { id, to: a, gear: { [accessory]: true } });
  assert.equal(f.s.items[0].holder, null);
  vote();
  assert.throws(() => doIt("togglePerson", { id: a }));
  assert.throws(() => doIt("archive", { id }));
  doIt("transfer", { id, from: a, to: b });
  vote();
  assert.equal(f.s.items[0].holder, b);
  assert.equal(f.s.items[0].accessories[0].missing, true);
  assert.equal(f.s.items[0].fault, "fault");
  doIt("back", { id, to: staff });
  vote();
  assert.equal(f.s.items[0].holder, null);
  doIt("gear", { id, accessory });
  assert.equal(f.s.items[0].accessories[0].missing, false);
  f.manage("gear", { id, accessory, remove: true });
  assert.equal(f.s.items[0].accessories.length, 0);
});
test("checklist changes preserve prior votes, new approver and ordered completion", () => {
  const f = fixture(),
    { manage, doIt, vote } = f;
  const step = f.s.config.lists.intake[0];
  const second = { id: uid(), name: "", person: "", role: "מנהל" };
  manage("list", { kind: "intake", steps: [step, second] });
  doIt("intake", f.item);
  vote();
  assert.throws(() => vote());
  manage("list", {
    kind: "intake",
    steps: [second, step, { ...step, id: uid() }],
  });
  assert.equal(f.s.flows[0].done.length, 1);
  assert.equal(next(f.s.flows[0])!.id, second.id);
  manage("list", { kind: "intake", steps: [step] });
  assert.equal(f.s.items.length, 1);
});
test("unique personal number, archive, restoration and controlled changes", () => {
  const f = fixture(),
    { a, doIt, manage } = f,
    id = f.intake();
  doIt("togglePerson", { id: a });
  assert.throws(() => doIt("issue", { id, to: a }));
  const p = f.s.people[1];
  assert.throws(() => doIt("person", { ...p, id: undefined }));
  doIt("togglePerson", { id: a });
  assert.throws(() => manage("person", { ...p, num: "000009" }));
  manage("person", { ...p, num: "000009", confirmNumber: true });
  doIt("issue", { id, to: a });
  f.vote();
  manage("person", { ...p, name: "חדש", num: "000009" });
  assert.equal(f.s.items[0].holder, a);
});

test("event time restrictions and previous note versions, audit deletion retains history", () => {
  const f = fixture(),
    id = f.intake(),
    { doIt, manage } = f;
  const n = { id, table: "items", body: "first" };
  for (const at of ["2099-01-01T12:30", "2025-02-30T01:00", "2020-01-02T02:00"])
    assert.throws(() => doIt("note", { ...n, at }));
  manage("note", { ...n, at: "2020-01-02T02:00" });
  const note = f.s.items[0].notes[0].id;
  doIt("note", { ...n, body: "second", note });
  assert.equal(f.s.items[0].notes[0].versions[0].body, "first");
  doIt("note", { ...n, note, remove: true });
  const logId = f.s.logs[0].id;
  manage("log", { id: logId, remove: true });
  assert(f.s.history.some((l) => l.id === logId));
  assert(!f.s.logs.some((l) => l.id === logId));
});
test("manager code, staff authorization and model / SKU changes", () => {
  const f = fixture(),
  id = f.intake(),
    { manage, doIt } = f;
  assert.throws(() => doIt("fault", { id, actor: "000002" }));
  assert.throws(() => doIt("edit", { ...f.item, id }));
  assert.throws(() =>

    manage("catalog", { id: f.item.sku, skuMode: true, remove: true }),
  );
  manage("catalog", { id: f.item.model, name: "Updated" });
  assert.equal(f.s.models[0].name, "Updated");
  assert.throws(() => manage("code", { newCode: "new test" }), /ראשי/);
  admin(f.s, "testing");
  assert.throws(() => admin(f.s, "new test"));
});
test("required custom fields, options, order and historical retention", () => {

  const f = fixture(),
    { manage, doIt, item } = f;
  const field = {
    id: uid(),
    name: "color",
    type: "רשימה",
    options: ["red", "green"],
    required: true,
  };
  manage("fields", { table: "items", fields: [field] });
  assert.throws(() => doIt("intake", item));
  assert.throws(() =>
    doIt("intake", { ...item, extra: { [field.id]: "invalid" } }),
  );
  doIt("intake", { ...item, extra: { [field.id]: "red" } });
  f.vote();
  manage("fields", { table: "items", fields: [] });
  assert.equal(f.s.items[0].extra[field.id], "red");
  assert(!f.s.config.layouts.items.some((c) => c.key === field.id));
});

test("numeric identifiers preserve leading zeroes", () => {
  const f = fixture();
  for (const num of ["12345", "12345x", "12.345", "-123456"]) {
    assert.throws(() => setup(empty("test"), { num, name: "x", unit: "y", code: "demo" }));
    assert.throws(() => f.doIt("person", { num, name: "x", unit: "y", role: "z" }));
  }
  for (const serial of ["1e3", "A-123", "12.3", "-1"]) {
    assert.throws(() => f.doIt("intake", { ...f.item, serial }));
  }
  const id = f.intake();
  assert.equal(f.s.items[0].serial, "00123");
  assert.throws(() => f.manage("edit", { ...f.item, id, serial: "A" }));
});
