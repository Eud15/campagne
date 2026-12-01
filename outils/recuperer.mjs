// Télécharge les activités reçues (toutes, ou d'un jour) dans donnees/.
// Utilisation : SITE=https://xxx.netlify.app ADMIN_KEY=... node outils/recuperer.mjs [AAAA-MM-JJ]
import fs from "node:fs/promises";

const site = (process.env.SITE || "").replace(/\/$/, "");
const cle = process.env.ADMIN_KEY;
const date = process.argv[2] || "";
if (!site || !cle) {
  console.error("Indiquez SITE et ADMIN_KEY.");
  process.exit(1);
}
const r = await fetch(`${site}/api/activites${date ? `?date=${date}` : ""}`, { headers: { "x-admin-key": cle } });
if (!r.ok) {
  console.error(`Erreur ${r.status} : ${await r.text()}`);
  process.exit(1);
}
const { activites } = await r.json();
await fs.mkdir("donnees", { recursive: true });
const fichier = `donnees/activites${date ? "-" + date : ""}.json`;
await fs.writeFile(fichier, JSON.stringify(activites, null, 2));
console.log(`${activites.length} activité(s) enregistrée(s) dans ${fichier}`);
