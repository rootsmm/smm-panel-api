// node mock/server.mjs [port]   then use http://127.0.0.1:8800/api/v2 with the key "test"
import http from "node:http";
import { sandbox } from "./sandbox.mjs";

const port = Number(process.argv[2] || 8800);
http.createServer(async (req, res) => {
  let body = ""; for await (const c of req) if ((body += c).length > 65536) return req.destroy();
  const [status, out] = req.method === "POST" ? sandbox(Object.fromEntries(new URLSearchParams(body))) : [405, { error: "Use POST" }];
  res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(out));
}).listen(port, "127.0.0.1", function () { console.log(`practice panel on http://127.0.0.1:${this.address().port}/api/v2, key: test`); });
