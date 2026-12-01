(function () {
  "use strict";

  var DEBUT = Date.UTC(2026, 10, 25); // 25 novembre 2026 = J1
  var NB_JOURS = 16;
  var DDFAS = ["Alibori", "Atacora", "Atlantique", "Borgou", "Collines", "Couffo", "Donga",
    "Littoral", "Mono", "Ouémé", "Plateau", "Zou"].map(function (d) { return "DDFAS " + d; });
  var CLE = "remontee16j.admin";

  var $ = function (id) { return document.getElementById(id); };
  var toutes = [];

  function isoJour(n) { return new Date(DEBUT + (n - 1) * 864e5).toISOString().slice(0, 10); }
  function dateLongue(iso) {
    var d = new Date(iso + "T12:00:00Z");
    return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  }
  function el(tag, cls, texte) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texte != null) e.textContent = texte;
    return e;
  }

  // ---------- Filtres ----------
  var selJour = $("filtre-jour");
  selJour.appendChild(new Option("Tous les jours", ""));
  for (var n = 1; n <= NB_JOURS; n++) {
    selJour.appendChild(new Option("J" + n + " · " + dateLongue(isoJour(n)), isoJour(n)));
  }
  var aujourdhui = new Date().toISOString().slice(0, 10);
  var selDdfas = $("filtre-ddfas");
  DDFAS.concat(["Direction centrale / autre structure"]).forEach(function (d) { selDdfas.appendChild(new Option(d, d)); });

  // ---------- Accès ----------
  function cle() { return sessionStorage.getItem(CLE) || ""; }

  function charger() {
    return fetch("/api/activites", { headers: { "x-admin-key": cle() } }).then(function (r) {
      if (r.status === 401) throw new Error("cle");
      if (!r.ok) throw new Error("serveur");
      return r.json();
    }).then(function (d) {
      toutes = d.activites || [];
      $("connexion").hidden = true;
      $("tableau").hidden = false;
      afficher();
    });
  }

  $("form-cle").addEventListener("submit", function (e) {
    e.preventDefault();
    sessionStorage.setItem(CLE, $("cle").value.trim());
    charger().catch(function (err) {
      var m = $("msg-cle");
      m.className = "message erreur";
      m.textContent = err.message === "cle" ? "Clé incorrecte." : "Le serveur ne répond pas.";
    });
  });

  $("deconnexion").addEventListener("click", function () {
    sessionStorage.removeItem(CLE);
    location.reload();
  });
  $("actualiser").addEventListener("click", function () { charger().catch(function () {}); });
  selJour.addEventListener("change", afficher);
  selDdfas.addEventListener("change", afficher);

  $("exporter").addEventListener("click", function () {
    var data = filtrees();
    var blob = new Blob([JSON.stringify({ exporteLe: new Date().toISOString(), activites: data }, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "remontees-16jours" + (selJour.value ? "-" + selJour.value : "") + ".json";
    a.click();
  });

  // ---------- Affichage ----------
  function filtrees() {
    return toutes.filter(function (a) {
      return (!selJour.value || a.date === selJour.value) && (!selDdfas.value || a.ddfas === selDdfas.value);
    });
  }

  function afficher() {
    var liste = filtrees();
    var parJour = toutes.filter(function (a) { return !selJour.value || a.date === selJour.value; });
    var ont = {};
    parJour.forEach(function (a) { ont[a.ddfas] = true; });
    var nbOnt = DDFAS.filter(function (d) { return ont[d]; }).length;
    var manquent = DDFAS.filter(function (d) { return !ont[d]; });

    $("s-act").textContent = liste.length;
    $("s-ddfas").textContent = nbOnt + " / 12";
    $("s-photos").textContent = liste.reduce(function (s, a) { return s + (a.photos || []).length; }, 0);

    var bloc = $("manquants");
    if (manquent.length && !selDdfas.value) {
      bloc.hidden = false;
      bloc.innerHTML = "";
      bloc.appendChild(el("b", "", "Pas encore de remontée" + (selJour.value ? " ce jour" : "") + " : "));
      bloc.appendChild(document.createTextNode(manquent.map(function (d) { return d.replace("DDFAS ", ""); }).join(", ")));
    } else {
      bloc.hidden = true;
    }

    var zone = $("liste");
    zone.innerHTML = "";
    if (!liste.length) {
      zone.appendChild(el("div", "vide", "Aucune activité pour ce filtre."));
      return;
    }

    var dateCourante = null;
    liste.slice().sort(function (x, y) {
      return x.date === y.date ? (x.ddfas + x.recuLe).localeCompare(y.ddfas + y.recuLe) : x.date.localeCompare(y.date);
    }).forEach(function (a) {
      if (a.date !== dateCourante) {
        dateCourante = a.date;
        var h = el("h2", "jour-titre");
        if (a.jour) h.appendChild(el("span", "j", a.jour));
        h.appendChild(document.createTextNode(dateLongue(a.date)));
        zone.appendChild(h);
      }
      zone.appendChild(carte(a));
    });
  }

  // Première ligne non vide du texte, en guise de titre
  function resume(a) {
    var ligne = (a.titre || a.texte.split("\n").map(function (l) { return l.trim(); }).filter(Boolean)[0] || "");
    return ligne.length > 140 ? ligne.slice(0, 137) + "…" : ligne;
  }

  function carte(a) {
    var c = el("article", "act");
    var tete = el("div", "act-tete");
    tete.appendChild(el("span", "tag", a.ddfas));
    if (a.lieu) tete.appendChild(el("span", "tag clair", a.lieu));
    c.appendChild(tete);
    c.appendChild(el("h3", "", resume(a)));

    var dl = el("dl", "meta");
    [["Structure", a.structure], ["Public", a.cibles], ["Participants", a.participants],
      ["Autorités / partenaires", a.partenaires]]
      .forEach(function (p) {
        if (!p[1]) return;
        dl.appendChild(el("dt", "", p[0]));
        dl.appendChild(el("dd", "", p[1]));
      });
    if (dl.children.length) c.appendChild(dl);

    var t = el("div", "texte", a.texte);
    c.appendChild(t);
    if (a.texte.length > 500) {
      var b = el("button", "lire", "Lire tout");
      b.type = "button";
      b.onclick = function () {
        t.classList.toggle("ouvert");
        b.textContent = t.classList.contains("ouvert") ? "Réduire" : "Lire tout";
      };
      c.appendChild(b);
    }

    if (a.photos && a.photos.length) {
      var g = el("div", "galerie");
      a.photos.forEach(function (p) {
        var lien = el("a");
        lien.href = "/api/photo/" + p;
        lien.target = "_blank";
        lien.rel = "noopener";
        var img = el("img");
        img.src = "/api/photo/" + p;
        img.loading = "lazy";
        img.alt = a.ddfas;
        lien.appendChild(img);
        g.appendChild(lien);
      });
      c.appendChild(g);
    }

    var pied = el("div", "act-pied");
    pied.appendChild(el("span", "", "Reçu le " + new Date(a.recuLe).toLocaleString("fr-FR")));
    var s = el("button", "suppr", "Supprimer");
    s.type = "button";
    s.onclick = function () {
      if (!confirm("Supprimer définitivement cette activité et ses photos ?")) return;
      fetch("/api/activites?cle=" + encodeURIComponent(a.date + "/" + a.id), {
        method: "DELETE", headers: { "x-admin-key": cle() }
      }).then(function (r) {
        if (r.ok) { toutes = toutes.filter(function (x) { return x.id !== a.id; }); afficher(); }
        else alert("Suppression impossible.");
      });
    };
    pied.appendChild(s);
    c.appendChild(pied);
    return c;
  }

  // ---------- Démarrage ----------
  for (var i = 0; i < selJour.options.length; i++) {
    if (selJour.options[i].value === aujourdhui) selJour.value = aujourdhui;
  }
  if (cle()) {
    charger().catch(function () { $("connexion").hidden = false; });
  } else {
    $("connexion").hidden = false;
  }
})();
