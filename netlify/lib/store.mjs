// Stockage des activités et des photos.
// En ligne : Netlify Blobs. En local (LOCAL_STORE_DIR défini) : simples fichiers sur le disque.
import { getStore } from "@netlify/blobs";
import fs from "node:fs/promises";
import path from "node:path";

function magasinLocal(nom) {
  const dossier = path.join(process.env.LOCAL_STORE_DIR, nom);
  const fichier = (cle) => path.join(dossier, encodeURIComponent(cle));
  return {
    async setJSON(cle, valeur) {
      await fs.mkdir(dossier, { recursive: true });
      await fs.writeFile(fichier(cle), JSON.stringify(valeur));
    },
    async set(cle, donnees) {
      await fs.mkdir(dossier, { recursive: true });
      await fs.writeFile(fichier(cle), Buffer.from(donnees));
    },
    async get(cle, options = {}) {
      try {
        const brut = await fs.readFile(fichier(cle));
        if (options.type === "json") return JSON.parse(brut.toString("utf8"));
        if (options.type === "arrayBuffer") return brut.buffer.slice(brut.byteOffset, brut.byteOffset + brut.byteLength);
        return brut.toString("utf8");
      } catch {
        return null;
      }
    },
    async delete(cle) {
      await fs.rm(fichier(cle), { force: true });
    },
    async list({ prefix = "" } = {}) {
      let noms = [];
      try { noms = await fs.readdir(dossier); } catch {}
      return {
        blobs: noms.map(decodeURIComponent).filter((k) => k.startsWith(prefix)).map((key) => ({ key })),
      };
    },
  };
}

export function magasin(nom) {
  if (process.env.LOCAL_STORE_DIR) return magasinLocal(nom);
  return getStore({ name: nom, consistency: "strong" });
}
