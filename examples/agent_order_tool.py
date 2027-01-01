"""Lets an AI agent order on an SMM panel, with a spending limit, a check against double orders and a preview before anything is sent.
Runs against the practice panel, which charges nothing. pip install requests "mcp>=2"
Why each lock is there: https://rootsmm.com/guides/smm-panel-api-ai-agents"""
import os, sqlite3, threading, time
import requests

API = "https://rootsmm.com/api/test"       # practice panel. For real orders: https://rootsmm.com/api/v2
KEY = os.environ.get("SMM_KEY", "test")    # stays in your program, never in the prompt
MAX_ORDER, MAX_DAY = 5.00, 20.00           # US dollars

db = sqlite3.connect("agent-orders.db", check_same_thread=False)
db.execute("CREATE TABLE IF NOT EXISTS orders(at INTEGER, service INTEGER, link TEXT, quantity INTEGER, usd REAL, panel_id TEXT)")
one_at_a_time = threading.Lock()           # two calls at once must not both pass the checks


def call(**fields):
    r = requests.post(API, data={"key": KEY, **fields}, timeout=30)
    r.raise_for_status()
    return r.json()


def place_order(service: int, link: str, quantity: int, confirmed: bool = False) -> dict:
    """Order one service for one public link. The first call returns a preview with the price.
    Call again with confirmed=true only after the person has said yes to that preview."""
    with one_at_a_time:
        s = next((x for x in call(action="services") if int(x["service"]) == service), None)
        if not s:
            return {"error": "No such service"}
        if not int(s["min"]) <= quantity <= int(s["max"]):
            return {"error": f"Quantity must be between {s['min']} and {s['max']}"}
        usd, since = round(float(s["rate"]) * quantity / 1000, 4), time.time() - 86400
        spent = db.execute("SELECT COALESCE(SUM(usd), 0) FROM orders WHERE at > ?", (since,)).fetchone()[0]
        if usd > MAX_ORDER or spent + usd > MAX_DAY:
            return {"error": f"Over the limit: this order ${usd:.2f}, last 24 hours ${spent:.2f}"}
        if db.execute("SELECT 1 FROM orders WHERE at > ? AND service = ? AND link = ?", (since, service, link)).fetchone():
            return {"error": "Same service and link within 24 hours. Look at the first order instead of repeating it"}
        if not confirmed:
            return {"preview": s["name"], "link": link, "quantity": quantity, "usd": usd}
        # written down before it is sent: after a timeout nobody knows if the panel has the order
        row = db.execute("INSERT INTO orders VALUES(?, ?, ?, ?, ?, NULL)", (int(time.time()), service, link, quantity, usd)).lastrowid
        db.commit()
        out = call(action="add", service=service, link=link, quantity=quantity)
        if "order" in out:
            db.execute("UPDATE orders SET panel_id = ? WHERE rowid = ?", (str(out["order"]), row))
        else:                              # the panel said no, so nothing was ordered
            db.execute("DELETE FROM orders WHERE rowid = ?", (row,))
        db.commit()
        return out


if __name__ == "__main__":             # offers the function to Claude, Cursor and others as an MCP server
    from mcp.server import MCPServer

    server = MCPServer("smm-orders")
    server.tool()(place_order)
    server.run()
