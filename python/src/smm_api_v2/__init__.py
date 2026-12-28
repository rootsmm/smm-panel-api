"""Client for the form-based "API v2" that most SMM panels speak. Standard library only."""
import json
import time
import urllib.error
import urllib.parse
import urllib.request

__all__ = ["SmmApi", "SmmError", "UnknownResult"]


class SmmError(Exception):
    """The panel answered with an error."""


class UnknownResult(SmmError):
    """An order was sent but no readable answer came back. It may exist: check the panel before sending it again."""


class SmmApi:
    def __init__(self, url, key, timeout=30, retries=2):
        self.url, self.key, self.timeout, self.retries = url, key, timeout, retries

    def _call(self, action, safe=True, **fields):
        data = urllib.parse.urlencode({"key": self.key, "action": action, **{k: v for k, v in fields.items() if v is not None}}).encode()
        attempt = 0
        while True:
            try:
                req = urllib.request.Request(self.url, data=data, headers={"User-Agent": "smm-api-v2-python"})
                with urllib.request.urlopen(req, timeout=self.timeout) as r:
                    out = json.loads(r.read())
                break
            except urllib.error.HTTPError as e:
                body = e.read()
                if safe and attempt < self.retries and (e.code == 429 or e.code >= 500):
                    attempt += 1
                    time.sleep(2 ** attempt)
                    continue
                try:
                    message = json.loads(body)["error"]
                except (ValueError, KeyError, TypeError):
                    if not safe and e.code >= 500:
                        raise UnknownResult(f"HTTP {e.code}") from e
                    message = f"HTTP {e.code}"
                raise SmmError(message) from e
            except (OSError, ValueError) as e:  # timeout, dropped connection, or a page that is not JSON
                if not safe:
                    raise UnknownResult(str(e)) from e
                if attempt >= self.retries:
                    raise SmmError(str(e)) from e
                attempt += 1
                time.sleep(2 ** attempt)
        if isinstance(out, dict) and "error" in out:
            raise SmmError(out["error"])
        return out

    def services(self):
        return self._call("services")

    def balance(self):
        return self._call("balance")

    def add(self, service, link, quantity=None, comments=None, **extra):
        """Place an order and return its ID. Never retried, so one call can never create two orders."""
        if comments is not None and not isinstance(comments, str):
            comments = "\n".join(comments)
        return self._call("add", safe=False, service=service, link=link, quantity=quantity, comments=comments, **extra)["order"]

    def status(self, order):
        return self._call("status", order=order)

    def statuses(self, orders):
        """Any number of orders, asked 100 at a time. Returns {order_id: status}."""
        orders, out = [str(o) for o in orders], {}
        for i in range(0, len(orders), 100):
            out.update(self._call("status", orders=",".join(orders[i:i + 100])))
        return out

    def refill(self, order):
        return self._call("refill", safe=False, order=order)["refill"]

    def refill_status(self, refill):
        return self._call("refill_status", refill=refill)["status"]

    def cancel(self, orders):
        """Up to 100 orders. Each row says whether the panel accepted that cancel."""
        return self._call("cancel", safe=False, orders=",".join(str(o) for o in orders))
