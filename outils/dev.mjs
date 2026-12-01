// Serveur de test en local : sert public/ et les fonctions /api/* avec un stockage sur disque (.data/).
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.env.LOCAL_STORE_DIR ??= path.join(racine, ".data");
process.env.ADMIN_KEY ??= "test";

const activites = (await import("../netlify/functions/activites.mjs")).default;
const photo = (await import("../netlify/functions/photo.mjs")).default;

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".json": "application/json" };
const port = Number(process.env.PORT || 8888);

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  try {
    let fn = null;
    if (url.pathname === "/api/activites") fn = activites;
    else if (url.pathname.startsWith("/api/photo/")) fn = photo;
    if (fn) {
      const avecCorps = !["GET", "HEAD"].includes(req.method);
      const requete = new Request(url, {
        method: req.method,
        headers: req.headers,
        body: avecCorps ? Readable.toWeb(req) : undefined,
        duplex: "half",
      });
      const r = await fn(requete);
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    const chemin = path.join(racine, "public", url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
    if (!chemin.startsWith(path.join(racine, "public"))) throw new Error("hors dossier");
    const contenu = await fs.readFile(chemin);
    res.writeHead(200, { "content-type": TYPES[path.extname(chemin)] || "application/octet-stream" });
    res.end(contenu);
  } catch (e) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Introuvable");
  }
}).listen(port, () => console.log(`Site de test : http://localhost:${port}  (admin : /admin.html, clé « ${process.env.ADMIN_KEY} »)`));
