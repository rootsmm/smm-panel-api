# SMM panel API v2: documentation, clients and a practice server

Most SMM panels share one API format, usually called **API v2**: a single address that takes POST form fields and answers in JSON. This repository has everything you need to work with it.

| What | Where |
|---|---|
| Reference of all actions and fields | below, and with more detail at [rootsmm.com](https://rootsmm.com/guides/smm-panel-api-documentation) |
| PHP client | `composer require rootsmm/smm-api-v2` · [`php/`](php) |
| Node.js client | `npm install smm-api-v2` · [`node/`](node) |
| Python client | `pip install smm-api-v2` · [`python/`](python) |
| OpenAPI 3.1 description | [`openapi.json`](openapi.json) |
| Practice server, no account needed | `https://rootsmm.com/api/test` with the key `test` · [`mock/`](mock) |
| MCP server for AI assistants | `https://rootsmm.com/mcp` |
| Order tool for AI agents | [`examples/agent_order_tool.py`](examples/agent_order_tool.py) |

## Try it in ten seconds

```bash
curl -d "key=test&action=services" https://rootsmm.com/api/test
curl -d "key=test&action=add&service=1&quantity=1000&link=https://www.instagram.com/p/abc" https://rootsmm.com/api/test
curl -d "key=test&action=status&order=ORDER_ID" https://rootsmm.com/api/test
```

Nothing is ordered. The practice panel behaves like a real one: service 1 completes in two minutes, service 3 always ends as Partial, service 4 as Canceled, and service 5 answers that there are not enough funds. To run it offline: `node mock/server.mjs`, then use `http://127.0.0.1:8800/api/v2`.

## The same order in three languages

```php
$api = new SmmApiV2\SmmApi('https://rootsmm.com/api/test', 'test');
$order = $api->add(1, 'https://www.instagram.com/p/abc', 1000);
echo $api->status($order)['status'];
```

```js
const { SmmApi } = require("smm-api-v2");
const api = new SmmApi("https://rootsmm.com/api/test", "test");
const order = await api.add(1, "https://www.instagram.com/p/abc", { quantity: 1000 });
console.log((await api.status(order)).status);
```

```python
from smm_api_v2 import SmmApi
api = SmmApi("https://rootsmm.com/api/test", "test")
order = api.add(1, "https://www.instagram.com/p/abc", quantity=1000)
print(api.status(order)["status"])
```

## Use it with an AI assistant

`https://rootsmm.com/mcp` answers questions about wholesale prices and about this API. It only reads, is free and needs no account.

```bash
claude mcp add --transport http rootsmm https://rootsmm.com/mcp
```

To let an agent place orders, start from [`examples/agent_order_tool.py`](examples/agent_order_tool.py): it has a spending limit, refuses a second order for the same link, and shows the price before anything is sent. The reasons are in [the guide](https://rootsmm.com/guides/smm-panel-api-ai-agents).

## Real prices without an account

```bash
curl -d "key=00000000000000000000000000000000&action=services" https://rootsmm.com/api/v2
```

This public key reads the service list of RootSMM and can do nothing else.

## Why use a client for something this simple

Because of what happens when it fails.

1. **A timeout on `add` is not a failure.** The order may exist. All three clients never retry an order and raise `UnknownResult`, so you can check the panel before you pay twice.
2. **Errors arrive with HTTP 200.** The clients read the `error` field and raise it with the panel's own text.
3. **Status calls eat the rate limit.** The clients ask for 100 orders in one request.
4. **Reading calls are safe to repeat**, so those are retried after a timeout, a 429 or a server error.

## API v2 reference

Send `key` and `action` with every request.

| Action | Fields | Answer |
|---|---|---|
| `services` | none | List of `service`, `name`, `type`, `category`, `rate`, `min`, `max`, `refill`, `cancel` |
| `add` | `service`, `link`, `quantity`, and the fields of the order type | `{"order": 23501}` |
| `status` | `order`, or `orders` with up to 100 IDs | `charge`, `start_count`, `status`, `remains`, `currency` |
| `balance` | none | `{"balance": "100.84", "currency": "USD"}` |
| `refill` | `order` or `orders` | `{"refill": "1"}` |
| `refill_status` | `refill` or `refills` | `{"status": "Completed"}` |
| `cancel` | `orders` | One row per order |

### Order types

| `type` of the service | Extra fields for `add` |
|---|---|
| Default | `quantity`, optional `runs` and `interval` (drip feed) |
| Package | none |
| Custom Comments, Custom Comments Package | `comments`, one per line |
| Comment Likes | `quantity`, `username` |
| Mentions Custom List | `usernames`, one per line |
| Mentions Hashtag | `quantity`, `hashtag` |
| Mentions User Followers | `quantity`, `username` |
| Poll | `quantity`, `answer_number` |
| Subscriptions | `username`, `min`, `max`, `delay`, optional `posts`, `expiry` |

### Order status

| Status | Final | What to do |
|---|---|---|
| Pending, Processing, In progress | No | Ask again later |
| Completed | Yes | Close the order |
| Partial | Yes | Refund `price × remains ÷ quantity` |
| Canceled | Yes | Refund in full |

### Errors

| Text | Send again? |
|---|---|
| `Invalid API key` | No |
| `Incorrect service ID` | No, refresh the service list |
| `Quantity must be between …` | No, correct the quantity |
| `Not enough funds on balance` | After a top up |
| `Too many requests` (429) | Yes, after a pause |
| Timeout or HTTP 5xx on `add` | **Never automatically** |

Texts differ slightly between panels.

## Tests

```bash
node --test mock/test.mjs node/test.js
php php/tests/run.php
python3 python/tests/test_client.py
```

## Contributing

Does your panel answer in a different way? Open an issue with the request and the answer, without your key.

MIT license. Maintained by the [RootSMM](https://rootsmm.com) team. The clients work with every panel that speaks API v2.
