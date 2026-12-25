import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };
createServer(async (req, res) => {
  const path = req.url === "/" ? "index.html" : req.url.slice(1);
  try { const body = await readFile(join("web", path));
    res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" }); res.end(body);
  } catch { res.writeHead(404); res.end("not found"); }
}).listen(4173, () => console.log("http://localhost:4173"));
