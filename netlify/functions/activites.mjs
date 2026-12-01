import { magasin } from "../lib/store.mjs";

const DEBUT = "2026-11-25"; // J1 de la campagne
const NB_JOURS = 16;
const MAX_PHOTOS = 10;

export const config = { path: "/api/activites" };

const json = (donnees, statut = 200) =>
  new Response(JSON.stringify(donnees), {
    status: statut,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function jourCampagne(date) {
  const ecart = Math.round((Date.parse(date) - Date.parse(DEBUT)) / 864e5);
  return ecart >= 0 && ecart < NB_JOURS ? `J${ecart + 1}` : "";
}

function estAdmin(req) {
  const cle = process.env.ADMIN_KEY;
  if (!cle) return false;
  return req.headers.get("x-admin-key") === cle || new URL(req.url).searchParams.get("key") === cle;
}

const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export default async (req) => {
  const url = new URL(req.url);
  const activites = magasin("activites");
  const photos = magasin("photos");

  // --- Envoi d'une activité (public) ---
  if (req.method === "POST") {
    let form;
    try {
      form = await req.formData();
    } catch {
      return json({ erreur: "Envoi illisible. Réessayez." }, 400);
    }
    if (form.get("site_web")) return json({ ok: true }); // piège à robots

    const code = process.env.SUBMIT_CODE;
    if (code && String(form.get("code") || "").trim() !== code) {
      return json({ erreur: "Code d'accès incorrect." }, 403);
    }

    const champ = (k, max = 300) => String(form.get(k) || "").trim().slice(0, max);
    const a = {
      ddfas: champ("ddfas"),
      auteur: champ("auteur"),
      telephone: champ("telephone"),
      structure: champ("structure"),
      date: champ("date"),
      lieu: champ("lieu"),
      titre: champ("titre"),
      theme: champ("theme"),
      cibles: champ("cibles"),
      participants: champ("participants", 10),
      partenaires: champ("partenaires", 500),
      texte: champ("texte", 10000),
    };
    if (!a.ddfas || !/^\d{4}-\d{2}-\d{2}$/.test(a.date) || !a.titre || !a.texte) {
      return json({ erreur: "Merci de remplir la DDFAS, la date, le titre et le texte." }, 400);
    }

    a.id = crypto.randomUUID();
    a.jour = jourCampagne(a.date);
    a.recuLe = new Date().toISOString();
    a.photos = [];

    const fichiers = form
      .getAll("photos")
      .filter((f) => f && typeof f === "object" && f.size > 0 && EXTENSIONS[f.type])
      .slice(0, MAX_PHOTOS);
    let n = 0;
    for (const f of fichiers) {
      n += 1;
      const cle = `${a.id}/${n}.${EXTENSIONS[f.type]}`;
      await photos.set(cle, await f.arrayBuffer());
      a.photos.push(cle);
    }

    await activites.setJSON(`${a.date}/${a.id}`, a);
    return json({ ok: true, id: a.id, jour: a.jour });
  }

  // --- Réglages publics du formulaire ---
  if (req.method === "GET" && url.searchParams.has("config")) {
    return json({ codeRequis: Boolean(process.env.SUBMIT_CODE) });
  }

  // --- Tout le reste est réservé à l'administration ---
  if (!estAdmin(req)) return json({ erreur: "Accès réservé." }, 401);

  if (req.method === "GET") {
    const date = url.searchParams.get("date") || "";
    const { blobs } = await activites.list({ prefix: date ? `${date}/` : "" });
    const liste = (await Promise.all(blobs.map((b) => activites.get(b.key, { type: "json" })))).filter(Boolean);
    liste.sort((x, y) => (x.date + x.recuLe).localeCompare(y.date + y.recuLe));
    return json({ activites: liste });
  }

  if (req.method === "DELETE") {
    const cle = url.searchParams.get("cle") || "";
    const a = await activites.get(cle, { type: "json" });
    if (!a) return json({ erreur: "Activité introuvable." }, 404);
    for (const p of a.photos || []) await photos.delete(p);
    await activites.delete(cle);
    return json({ ok: true });
  }

  return json({ erreur: "Méthode non prise en charge." }, 405);
};
