# smm-api-v2

Node.js client for the form-based **SMM panel API v2**, the format that most SMM panels and panel scripts share. No dependencies, Node 18 or newer, TypeScript types included.

```bash
npm install github:rootsmm/smm-panel-api
```

```js
import { SmmApi, SmmError, UnknownResult } from "smm-api-v2"; // or: const { SmmApi } = require("smm-api-v2")

// a practice panel that needs no account and never orders anything
const api = new SmmApi("https://rootsmm.com/api/test", "test");

const order = await api.add(1, "https://www.instagram.com/p/abc", { quantity: 1000 });
console.log(await api.status(order)); // { status: 'Pending', remains: '1000', ... }
```

For a real panel, change the address to `https://PANEL-DOMAIN/api/v2` and use your key.

## What it does for you

- **An order is never sent twice.** `add`, `refill` and `cancel` are not retried. If no readable answer comes back, you get `UnknownResult`: the order may exist, so look at the panel before you send it again.
- **Reading calls are retried** twice after a timeout, a 429 or a server error, with a growing pause.
- **`statuses([...])`** takes any number of order IDs and asks for 100 at a time.
- **Errors in the answer** (`{"error": "..."}` with HTTP 200) are thrown as `SmmError` with the panel's own text.

## Calls

| Method | Returns |
|---|---|
| `services()` | Array of services with `rate`, `min`, `max`, `refill`, `cancel` |
| `add(service, link, { quantity, comments, ...extra })` | Order ID |
| `status(order)` | `charge`, `start_count`, `status`, `remains`, `currency` |
| `statuses(orders)` | Object keyed by order ID |
| `balance()` | `balance`, `currency` |
| `refill(order)`, `refillStatus(refill)` | Refill ID, status text |
| `cancel(orders)` | One row per order |

Options: `new SmmApi(url, key, { timeout: 30000, retries: 2 })`.

An order worker with safe states and a comparison of one call against 100 per call: [SMM panel API in Node.js](https://rootsmm.com/guides/smm-panel-api-nodejs). All actions, fields and errors: [API v2 documentation](https://rootsmm.com/guides/smm-panel-api-documentation). PHP and Python versions: [GitHub](https://github.com/rootsmm/smm-panel-api).

MIT license. Made by AZET LLC, which runs [RootSMM](https://rootsmm.com).
