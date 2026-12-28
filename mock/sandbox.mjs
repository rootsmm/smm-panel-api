// Practice panel for the SMM API v2: same requests and answers, no account, no database, nothing is ever ordered.
// The order ID carries its own start time, quantity and service, so an order can move from Pending to Completed without being stored.
const T0 = 1798000000;
const SERVICES = [
  { service: 1, name: "Test followers | completes in 2 minutes | Refill 30D", type: "Default", category: "Practice", rate: "0.90", min: "10", max: "50000", refill: true, cancel: true },
  { service: 2, name: "Test custom comments | completes in 2 minutes", type: "Custom Comments", category: "Practice", rate: "8.00", min: "5", max: "500", refill: false, cancel: true },
  { service: 3, name: "Test likes | always ends as Partial, 30% missing", type: "Default", category: "Practice", rate: "0.40", min: "10", max: "50000", refill: false, cancel: false },
  { service: 4, name: "Test views | always Canceled after 10 seconds", type: "Default", category: "Practice", rate: "0.05", min: "100", max: "50000", refill: false, cancel: true },
  { service: 5, name: "Test members | always answers: not enough funds", type: "Default", category: "Practice", rate: "1.20", min: "10", max: "50000", refill: false, cancel: false },
];
const BAD_ORDER = { error: "Incorrect order ID" };

function look(id, now) {
  const n = Number(id), s = SERVICES[(n % 10) - 1], quantity = Math.floor(n / 10) % 100000, age = now - T0 - Math.floor(n / 1e6);
  if (!Number.isSafeInteger(n) || n < 1e6 || !s || quantity < s.min || !(age >= 0 && age < 30 * 86400)) return null;
  const done = Math.min(quantity, Math.floor((quantity * Math.max(0, age - 5)) / 115));
  const [status, remains] = s.service === 4 && age >= 10 ? ["Canceled", quantity]
    : s.service === 3 && age >= 60 ? ["Partial", Math.ceil(quantity * 0.3)]
    : done === quantity ? ["Completed", 0] : age < 5 ? ["Pending", quantity] : ["In progress", quantity - done];
  const paid = status === "Canceled" ? 0 : status === "Partial" ? quantity - remains : quantity;
  return { s, status, out: { charge: ((s.rate * paid) / 1000).toFixed(5), start_count: "200", status, remains: String(remains), currency: "USD" } };
}

/** Takes the form fields of one request and returns [HTTP status, JSON answer]. */
export function sandbox(f, now = Math.floor(Date.now() / 1000)) {
  if (f.key !== "test") return [401, { error: "Invalid API key" }];
  const ids = String(f.orders ?? f.order ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 100);
  const each = (fn) => ids.map((id) => ({ order: Number(id), [f.action]: fn(look(id, now), id) }));
  switch (f.action) {
    case "services": return [200, SERVICES];
    case "balance": return [200, { balance: "100.84292", currency: "USD" }];
    case "add": {
      const s = SERVICES[Number(f.service) - 1], lines = String(f.comments || "").split(/\r?\n/).filter((x) => x.trim());
      if (!s) return [200, { error: "Incorrect service ID" }];
      if (s.service === 2 && !lines.length) return [200, { error: "Comments are required for this service, one per line" }];
      const q = s.service === 2 ? lines.length : Number(f.quantity);
      if (!Number.isInteger(q) || q < s.min || q > s.max) return [200, { error: `Quantity must be between ${s.min} and ${s.max}` }];
      if (!/^https?:\/\/[^\s/]+\.[^\s]+/.test(f.link || "")) return [200, { error: "Incorrect link" }];
      if (s.service === 5) return [200, { error: "Not enough funds on balance" }];
      return [200, { order: (now - T0) * 1e6 + q * 10 + s.service }];
    }
    case "status":
      if (!f.orders) return [200, look(ids[0], now)?.out || BAD_ORDER];
      return [200, Object.fromEntries(ids.map((id) => [id, look(id, now)?.out || BAD_ORDER]))];
    case "refill": {
      const out = each((o, id) => !o ? BAD_ORDER : o.s.refill && o.status === "Completed" ? Number(id) : { error: "Refill is not available for this order" });
      return [200, f.orders ? out : !out[0] ? BAD_ORDER : out[0].refill.error ? out[0].refill : { refill: String(out[0].refill) }];
    }
    case "refill_status": return [200, look(f.refill, now) ? { status: "In progress" } : { error: "Refill not found" }];
    case "cancel": return [200, ids.length ? each((o) => !o ? BAD_ORDER : o.s.cancel && /Pending|progress/.test(o.status) ? 1 : { error: "Cancel is not available for this order" }) : BAD_ORDER];
    default: return [400, { error: "Incorrect request" }];
  }
}
