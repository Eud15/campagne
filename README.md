# Remontée des activités · 16 jours d'activisme

Petit site où chaque DDFAS envoie ses activités (texte + photos) pendant la campagne
du 25 novembre au 10 décembre 2026. Le jour de campagne (J1 à J16) est calculé à partir de la date.

- `/` : formulaire d'envoi (pensé pour le téléphone, les photos sont allégées avant l'envoi)
- `/admin.html` : suivi des remontées par jour et par DDFAS, liste des DDFAS sans remontée, export JSON

## Mise en ligne sur Netlify

1. Déployer le dossier via un dépôt Git relié à Netlify ou la commande `netlify deploy --prod`
   (le glisser-déposer de Netlify Drop ne prend pas en charge les fonctions).
2. Dans Netlify : *Site configuration > Environment variables*, ajouter :
   - `ADMIN_KEY` : la clé pour ouvrir `/admin.html` (obligatoire, choisir une clé longue)
   - `SUBMIT_CODE` : code à donner aux DDFAS pour pouvoir envoyer (facultatif ; sans lui, le formulaire est ouvert à toute personne ayant le lien)
3. Redéployer après avoir ajouté les variables.

Les activités et les photos sont stockées dans Netlify Blobs (magasins `activites` et `photos`), sans base de données à gérer.

## Tester en local

```
npm install
npm run dev
```

Puis ouvrir http://localhost:8888 (administration : `/admin.html`, clé `test`). Les données de test vont dans `.data/`.

## Récupérer les données pour le rapport

```
SITE=https://votre-site.netlify.app ADMIN_KEY=... npm run recuperer -- 2026-12-01
```

Le fichier est enregistré dans `donnees/`.
