const test = require("node:test"), assert = require("node:assert/strict"), http = require("node:http");
const { SmmApi, SmmError, UnknownResult } = require("./index.js");

let calls = [], sandbox, srv, url;
test.before(async () => {
  ({ sandbox } = await import("../mock/sandbox.mjs"));
  srv = http.createServer(async (req, res) => {
    let b = ""; for await (const c of req) b += c;
    const f = Object.fromEntries(new URLSearchParams(b)); calls.push(f);
    if (f.key === "down") return res.writeHead(502).end("<html>");
    if (f.key === "flaky" && calls.length === 1) return res.writeHead(429).end('{"error":"Too many requests"}');
    const [status, out] = sandbox({ ...f, key: f.key === "flaky" ? "test" : f.key });
    res.writeHead(status).end(JSON.stringify(out));
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r)); url = `http://127.0.0.1:${srv.address().port}/api/v2`;
});
test.after(() => srv.close());
test.beforeEach(() => { calls = []; global.setTimeout = ((real) => (fn, ms, ...a) => real(fn, ms >= 2000 && ms < 30000 ? 0 : ms, ...a))(require("node:timers").setTimeout); });
const api = (key = "test") => new SmmApi(url, key);

test("order, status, balance", async () => {
  const id = await api().add(1, "https://www.instagram.com/p/abc", { quantity: 100 });
  assert.equal((await api().status(id)).status, "Pending"); assert.equal((await api().balance()).currency, "USD");
  await api().add(2, "https://www.instagram.com/p/abc", { comments: ["a", "b", "c", "d", "e"] }); assert.equal(calls.at(-1).comments, "a\nb\nc\nd\ne"); assert.ok(!("quantity" in calls.at(-1)));
});
test("panel errors keep their text", async () => {
  await assert.rejects(api().add(99, "https://x.co/a", { quantity: 100 }), { name: "SmmError", message: "Incorrect service ID" });
  await assert.rejects(api("bad").balance(), { message: "Invalid API key" });
});
test("an order is never sent twice", async () => { await assert.rejects(api("down").add(1, "https://x.co/a", { quantity: 100 }), UnknownResult); assert.equal(calls.length, 1); });
test("reads are retried", async () => { assert.equal((await api("flaky").balance()).balance, "100.84292"); assert.equal(calls.length, 2); await assert.rejects(api("down").balance(), SmmError); assert.equal(calls.length, 5); });
test("statuses go out 100 at a time", async () => { assert.equal(Object.keys(await api().statuses(Array.from({ length: 250 }, (_, i) => i + 1))).length, 250); assert.equal(calls.length, 3); });
