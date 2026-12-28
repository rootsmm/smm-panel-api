# smm-api-v2

A small Python client for the form-based **SMM panel API v2**, the format most SMM panels and panel software share. Standard library only, Python 3.9 or newer. It works with any panel that speaks API v2: pass that panel's address and your key.

```bash
pip install smm-api-v2
```

```python
from smm_api_v2 import SmmApi

# a practice panel that needs no account and never orders anything
api = SmmApi("https://rootsmm.com/api/test", "test")

print(api.balance())                       # {'balance': '100.84292', 'currency': 'USD'}
order = api.add(1, "https://www.instagram.com/p/abc", quantity=1000)
print(api.status(order))                   # {'status': 'Pending', 'remains': '1000', ...}
```

For a real panel, change the address to `https://PANEL-DOMAIN/api/v2` and use your key.

## Why not just use requests?

You can. These are the three things that usually go wrong:

1. **Duplicate orders.** If `add` times out, the order may already exist. This client never retries `add`, `refill` or `cancel`. It raises `UnknownResult`, so you can check the panel before you send the order again.
2. **Rate limits.** Reads (`services`, `status`, `balance`) are retried after 429 and 5xx answers, with a growing pause.
3. **One status call per order.** `api.statuses([...])` asks for 100 orders at a time.

```python
from smm_api_v2 import SmmError, UnknownResult

try:
    order = api.add(1024, link, quantity=1000)
except UnknownResult:
    ...  # do not resend yet: look at the order list in the panel first
except SmmError as e:
    ...  # the panel refused it, and the text says why
```

## Calls

| Method | API action | Returns |
|---|---|---|
| `services()` | `services` | list of services with rate, min, max |
| `add(service, link, quantity=, comments=)` | `add` | order ID |
| `status(order)` | `status` | charge, start_count, status, remains |
| `statuses(orders)` | `status` with many IDs | dict by order ID |
| `balance()` | `balance` | balance and currency |
| `refill(order)`, `refill_status(refill)` | `refill`, `refill_status` | refill ID, status text |
| `cancel(orders)` | `cancel` | one row per order |

Extra fields that some panels accept can be passed to `add` by name, for example `add(..., runs=5, interval=60)`.

## Partial orders

When a panel closes an order as `Partial`, `remains` is the part that was not delivered. To refund your own customer the same share: `price * int(remains) / quantity`.

Two longer scripts, comparing the prices of several providers and watching for price changes: [SMM panel API in Python](https://rootsmm.com/guides/smm-panel-api-python). Every action, field and error: [API v2 documentation](https://rootsmm.com/guides/smm-panel-api-documentation). PHP and Node.js versions and the practice server: [GitHub](https://github.com/rootsmm/smm-panel-api).

MIT license. Made by AZET LLC, which runs [RootSMM](https://rootsmm.com).
