import json, os, sys, threading, unittest, urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))
import smm_api_v2 as s

calls = []
class Panel(BaseHTTPRequestHandler):
    def do_POST(self):
        f = dict(urllib.parse.parse_qsl(self.rfile.read(int(self.headers["Content-Length"])).decode())); calls.append(f)
        code, a = 200, f["action"]
        if f["key"] == "bad": code, out = 401, {"error": "Invalid API key"}
        elif f["key"] == "down": code, out = 502, None
        elif f["key"] == "flaky" and len(calls) == 1: code, out = 429, {"error": "Too many requests"}
        elif a == "add": out = {"order": 7} if f["service"] != "9" else {"error": "Incorrect service ID"}
        elif a == "status": out = {o: {"status": "Completed"} for o in f["orders"].split(",")} if "orders" in f else {"status": "Partial", "remains": "157"}
        elif a == "refill": out = {"refill": "1"}
        elif a == "balance": out = {"balance": "1.5", "currency": "USD"}
        else: out = []
        b = b"<html>" if out is None else json.dumps(out).encode()
        self.send_response(code); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass

srv = HTTPServer(("127.0.0.1", 0), Panel); threading.Thread(target=srv.serve_forever, daemon=True).start()
api = lambda key="k": s.SmmApi(f"http://127.0.0.1:{srv.server_port}/api/v2", key, timeout=5)

class T(unittest.TestCase):
    def setUp(self): calls.clear(); s.time.sleep = lambda n: None
    def test_add(self):
        self.assertEqual(api().add(1, "https://x", quantity=100), 7); self.assertNotIn("comments", calls[0])
        api().add(1, "https://x", comments=["a", "b"]); self.assertEqual(calls[1]["comments"], "a\nb")
    def test_errors(self):
        with self.assertRaisesRegex(s.SmmError, "Incorrect service ID"): api().add(9, "x", 1)
        with self.assertRaisesRegex(s.SmmError, "Invalid API key"): api("bad").balance()
    def test_order_is_never_sent_twice(self):
        with self.assertRaises(s.UnknownResult): api("down").add(1, "x", 1)
        self.assertEqual(len(calls), 1)
    def test_reads_retry(self):
        self.assertEqual(api("flaky").balance()["balance"], "1.5"); self.assertEqual(len(calls), 2)
    def test_status_batches(self):
        self.assertEqual(len(api().statuses(range(250))), 250); self.assertEqual(len(calls), 3)
        self.assertEqual(api().status(1)["remains"], "157")

if __name__ == "__main__": unittest.main()
