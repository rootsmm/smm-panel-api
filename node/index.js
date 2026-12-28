"use strict";
// Client for the form-based "API v2" that most SMM panels speak. No dependencies, Node 18 or newer.

/** The panel answered with an error. */
class SmmError extends Error { constructor(message, options) { super(message, options); this.name = this.constructor.name; } }
/** An order was sent but no readable answer came back. It may exist: check the panel before sending it again. */
class UnknownResult extends SmmError {}

class SmmApi {
  constructor(url, key, { timeout = 30000, retries = 2 } = {}) { Object.assign(this, { url, key, timeout, retries }); }

  async _call(action, fields = {}, safe = true) {
    const body = new URLSearchParams({ key: this.key, action });
    for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null) body.set(k, String(v));
    for (let attempt = 0; ; attempt++) {
      let status = 0, data, cause;
      try {
        const res = await fetch(this.url, { method: "POST", body, headers: { "User-Agent": "smm-api-v2-node" }, signal: AbortSignal.timeout(this.timeout) });
        status = res.status;
        data = await res.json();
      } catch (e) { cause = e; } // timeout, dropped connection, or a page that is not JSON
      const refused = data && !Array.isArray(data) && data.error !== undefined;
      if (data && status < 400 && !refused) return data;
      if (safe && attempt < this.retries && (cause || status === 429 || status >= 500)) { await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt)); continue; }
      if (refused) throw new SmmError(String(data.error));
      if (!safe && (cause || status >= 500)) throw new UnknownResult(cause ? cause.message : `HTTP ${status}`, { cause });
      throw new SmmError(cause && !status ? cause.message : `HTTP ${status}`, { cause });
    }
  }

  services() { return this._call("services"); }
  balance() { return this._call("balance"); }

  /** Places an order and returns its ID. Never retried, so one call can never create two orders. */
  async add(service, link, { quantity, comments, ...extra } = {}) {
    return (await this._call("add", { service, link, quantity, comments: Array.isArray(comments) ? comments.join("\n") : comments, ...extra }, false)).order;
  }

  status(order) { return this._call("status", { order }); }

  /** Any number of orders, asked 100 at a time. Returns { orderId: status }. */
  async statuses(orders) {
    const out = {};
    for (let i = 0; i < orders.length; i += 100) Object.assign(out, await this._call("status", { orders: orders.slice(i, i + 100).join(",") }));
    return out;
  }

  async refill(order) { return (await this._call("refill", { order }, false)).refill; }
  async refillStatus(refill) { return (await this._call("refill_status", { refill })).status; }
  /** Up to 100 orders. Each row says whether the panel accepted that cancel. */
  cancel(orders) { return this._call("cancel", { orders: orders.join(",") }, false); }
}

exports.SmmApi = SmmApi;
exports.SmmError = SmmError;
exports.UnknownResult = UnknownResult;
