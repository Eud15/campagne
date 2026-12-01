(function () {
  "use strict";

  var DEBUT = "2026-11-25";          // J1 de la campagne
  var NB_JOURS = 16;
  var MAX_PHOTOS = 10;
  var MAX_TOTAL = 5.5 * 1024 * 1024;  // limite d'envoi d'une fonction Netlify (~6 Mo)
  var MEMO = "remontee16j.expediteur";

  var form = document.getElementById("formulaire");
  var champDate = document.getElementById("date");
  var badge = document.getElementById("jour-badge");
  var inputPhotos = document.getElementById("photos");
  var apercus = document.getElementById("apercus");
  var bouton = document.getElementById("envoyer");
  var progression = document.getElementById("progression");
  var barre = progression.querySelector("div");
  var message = document.getElementById("message");
  var confirmation = document.getElementById("confirmation");
  var blocCode = document.getElementById("bloc-code");

  var photos = [];       // { id, fichier, url }
  var enCours = 0;       // photos en cours de compression
  var codeRequis = false;

  // ---------- Date et jour de campagne ----------
  function aujourdhui() {
    var d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }
  function jourCampagne(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
    var ecart = Math.round((Date.parse(iso) - Date.parse(DEBUT)) / 864e5);
    return ecart >= 0 && ecart < NB_JOURS ? "J" + (ecart + 1) : "";
  }
  function majBadge() {
    var j = jourCampagne(champDate.value);
    badge.textContent = j ? j + " de la campagne" : (champDate.value ? "Hors période de campagne" : "");
  }
  champDate.value = aujourdhui();
  majBadge();
  champDate.addEventListener("input", majBadge);

  // ---------- Mémoriser l'expéditeur ----------
  try {
    var memo = JSON.parse(localStorage.getItem(MEMO) || "{}");
    ["ddfas", "auteur", "telephone", "structure"].forEach(function (k) {
      if (memo[k]) form.elements[k].value = memo[k];
    });
  } catch (e) {}
  function memoriser() {
    try {
      var m = {};
      ["ddfas", "auteur", "telephone", "structure"].forEach(function (k) { m[k] = form.elements[k].value; });
      localStorage.setItem(MEMO, JSON.stringify(m));
    } catch (e) {}
  }

  // ---------- Code d'accès éventuel ----------
  fetch("/api/activites?config=1")
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (c) { codeRequis = !!c.codeRequis; blocCode.hidden = !codeRequis; })
    .catch(function () {});

  // ---------- Photos ----------
  function compresser(fichier) {
    var max = 1600;
    if (!window.createImageBitmap) return Promise.resolve(fichier);
    return createImageBitmap(fichier).then(function (bmp) {
      var s = Math.min(1, max / Math.max(bmp.width, bmp.height));
      var c = document.createElement("canvas");
      c.width = Math.round(bmp.width * s);
      c.height = Math.round(bmp.height * s);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise(function (ok) {
        c.toBlob(function (blob) {
          ok(blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : fichier);
        }, "image/jpeg", 0.8);
      });
    }).catch(function () { return fichier; });
  }

  function afficherPhotos() {
    apercus.innerHTML = "";
    photos.forEach(function (p) {
      var div = document.createElement("div");
      div.className = "apercu";
      var img = document.createElement("img");
      img.src = p.url;
      img.alt = "";
      var x = document.createElement("button");
      x.type = "button";
      x.setAttribute("aria-label", "Retirer la photo");
      x.textContent = "×";
      x.onclick = function () {
        URL.revokeObjectURL(p.url);
        photos = photos.filter(function (q) { return q !== p; });
        afficherPhotos();
      };
      div.appendChild(img);
      div.appendChild(x);
      apercus.appendChild(div);
    });
  }

  inputPhotos.addEventListener("change", function () {
    var choisis = Array.prototype.slice.call(inputPhotos.files || []);
    inputPhotos.value = "";
    var place = MAX_PHOTOS - photos.length - enCours;
    if (choisis.length > place) {
      afficherMessage("info", "Maximum " + MAX_PHOTOS + " photos par activité : seules les " + Math.max(place, 0) + " premières ont été gardées.");
      choisis = choisis.slice(0, Math.max(place, 0));
    }
    choisis.forEach(function (f) {
      if (!/^image\//.test(f.type)) return;
      enCours++;
      compresser(f).then(function (petit) {
        enCours--;
        photos.push({ fichier: petit, url: URL.createObjectURL(petit) });
        afficherPhotos();
      });
    });
  });

  // ---------- Messages ----------
  function afficherMessage(type, texte) {
    message.className = "message " + type;
    message.textContent = texte;
  }
  function effacerMessage() { message.className = "message"; message.textContent = ""; }

  // ---------- Envoi ----------
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    effacerMessage();

    var manquants = [];
    if (!form.ddfas.value) manquants.push("la DDFAS");
    if (!form.date.value) manquants.push("la date");
    if (!form.titre.value.trim()) manquants.push("le titre");
    if (!form.texte.value.trim()) manquants.push("le texte");
    if (codeRequis && !form.code.value.trim()) manquants.push("le code d'accès");
    if (manquants.length) {
      afficherMessage("erreur", "Merci de remplir " + manquants.join(", ") + ".");
      return;
    }
    if (enCours) {
      afficherMessage("info", "Les photos sont encore en préparation, patientez une seconde puis renvoyez.");
      return;
    }
    var total = photos.reduce(function (s, p) { return s + p.fichier.size; }, 0);
    if (total > MAX_TOTAL) {
      afficherMessage("erreur", "Les photos sont trop lourdes pour un seul envoi. Retirez-en quelques-unes et envoyez-les dans une deuxième activité.");
      return;
    }

    var donnees = new FormData(form);
    photos.forEach(function (p, i) { donnees.append("photos", p.fichier, "photo-" + (i + 1) + ".jpg"); });

    bouton.disabled = true;
    bouton.textContent = "Envoi en cours…";
    progression.classList.add("visible");
    barre.style.width = "0";

    var xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/activites");
    xhr.upload.onprogress = function (e) {
      if (e.lengthComputable) barre.style.width = Math.round((e.loaded / e.total) * 100) + "%";
    };
    xhr.onload = function () {
      var rep = {};
      try { rep = JSON.parse(xhr.responseText); } catch (e) {}
      if (xhr.status >= 200 && xhr.status < 300 && rep.ok) {
        memoriser();
        reussite(rep);
      } else {
        echec(rep.erreur || "L'envoi n'a pas abouti (erreur " + xhr.status + "). Réessayez.");
      }
    };
    xhr.onerror = function () { echec("Pas de connexion. Vérifiez votre réseau puis réessayez : rien n'a été perdu."); };
    xhr.send(donnees);
  });

  function echec(texte) {
    bouton.disabled = false;
    bouton.textContent = "Envoyer l'activité";
    progression.classList.remove("visible");
    afficherMessage("erreur", texte);
  }

  function reussite(rep) {
    var j = rep.jour ? " (" + rep.jour + ")" : "";
    document.getElementById("confirmation-texte").textContent =
      "Merci ! L'activité « " + form.titre.value.trim() + " »" + j + " a été enregistrée avec " +
      photos.length + " photo" + (photos.length > 1 ? "s" : "") + ".";
    form.hidden = true;
    confirmation.hidden = false;
    window.scrollTo(0, 0);
  }

  document.getElementById("autre").addEventListener("click", function () {
    ["titre", "theme", "lieu", "texte", "cibles", "participants", "partenaires"].forEach(function (k) {
      form.elements[k].value = "";
    });
    photos.forEach(function (p) { URL.revokeObjectURL(p.url); });
    photos = [];
    afficherPhotos();
    effacerMessage();
    bouton.disabled = false;
    bouton.textContent = "Envoyer l'activité";
    progression.classList.remove("visible");
    confirmation.hidden = true;
    form.hidden = false;
    window.scrollTo(0, 0);
  });
})();
