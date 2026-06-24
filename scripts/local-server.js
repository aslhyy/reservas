const http = require("http");
const fs = require("fs");
const path = require("path");
const handler = require("../lib/api-handler");

const publicDir = path.join(__dirname, "..", "public");
const port = Number(process.env.PORT || 3000);

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8"
};

function serveFile(res, filePath) {
  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.statusCode = 404;
      res.end("No encontrado");
      return;
    }

    res.setHeader("Content-Type", contentTypes[path.extname(filePath)] || "application/octet-stream");
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith("/api")) {
    handler(req, res);
    return;
  }

  const url = new URL(req.url, `http://localhost:${port}`);
  const requestedPath = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  const safePath = path.normalize(requestedPath).replace(/^(\.\.[/\\])+/, "");
  serveFile(res, path.join(publicDir, safePath));
});

server.listen(port, () => {
  console.log(`ReservaLab disponible en http://localhost:${port}`);
});
