import { magasin } from "../lib/store.mjs";

export const config = { path: "/api/photo/*" };

const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export default async (req) => {
  const cle = decodeURIComponent(new URL(req.url).pathname.replace(/^\/api\/photo\//, ""));
  if (!/^[0-9a-f-]{36}\/\d{1,2}\.(jpg|png|webp)$/.test(cle)) {
    return new Response("Photo introuvable", { status: 404 });
  }
  const donnees = await magasin("photos").get(cle, { type: "arrayBuffer" });
  if (!donnees) return new Response("Photo introuvable", { status: 404 });
  return new Response(donnees, {
    headers: {
      "content-type": TYPES[cle.split(".").pop()],
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
};
