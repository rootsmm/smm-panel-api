import test from "node:test";
import assert from "node:assert/strict";
import { sandbox } from "./sandbox.mjs";
const now = 1798430000, ask = (f, t = now) => sandbox({ key: "test", ...f }, t), add = (service, quantity = 1000, more = {}) => ask({ action: "add", service, quantity, link: "https://www.instagram.com/p/abc", ...more })[1].order;

test("an order moves from Pending to Completed and can then be refilled", () => {
  const order = add(1), at = (s) => ask({ action: "status", order }, now + s)[1];
  assert.deepEqual([0, 60, 119, 120, 5000].map((s) => at(s).status), ["Pending", "In progress", "In progress", "Completed", "Completed"]);
  assert.equal(at(0).remains, "1000"); assert.ok(Number(at(60).remains) < 600 && Number(at(60).remains) > 400); assert.equal(at(120).charge, "0.90000");
  assert.match(ask({ action: "refill", order }, now + 60)[1].error, /not available/);
  assert.equal(ask({ action: "refill", order }, now + 200)[1].refill, String(order)); assert.equal(ask({ action: "refill_status", refill: order }, now + 201)[1].status, "In progress");
  assert.equal(ask({ action: "cancel", orders: String(order) }, now + 60)[1][0].cancel, 1); assert.ok(ask({ action: "cancel", orders: String(order) }, now + 200)[1][0].cancel.error);
});
test("partial and canceled orders charge only what was delivered", () => {
  const p = ask({ action: "status", order: add(3) }, now + 60)[1]; assert.deepEqual([p.status, p.remains, p.charge], ["Partial", "300", "0.28000"]);
  const c = ask({ action: "status", order: add(4) }, now + 10)[1]; assert.deepEqual([c.status, c.charge], ["Canceled", "0.00000"]);
});
test("mistakes get the same answers as a real panel", () => {
  for (const [f, want] of [[{ action: "add", service: 9, quantity: 10, link: "https://a.co/b" }, "Incorrect service ID"], [{ action: "add", service: 1, quantity: 5, link: "https://a.co/b" }, "Quantity must be between 10 and 50000"], [{ action: "add", service: 1, quantity: 50, link: "nope" }, "Incorrect link"],
    [{ action: "add", service: 5, quantity: 50, link: "https://a.co/b" }, "Not enough funds on balance"], [{ action: "add", service: 2, link: "https://a.co/b" }, "Comments are required for this service, one per line"], [{ action: "status", order: 12 }, "Incorrect order ID"], [{ action: "status" }, "Incorrect order ID"], [{ action: "cancel" }, "Incorrect order ID"], [{ action: "refill" }, "Incorrect order ID"], [{ action: "nope" }, "Incorrect request"]]) assert.equal(ask(f)[1].error, want, JSON.stringify(f));
  assert.equal(sandbox({ key: "x", action: "balance" })[0], 401); assert.equal(Object.keys(ask({ action: "status", orders: "1,2,3" })[1]).length, 3);
});
