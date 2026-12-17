/* SimFP VR · Classe en direct (page de l'enseignant).
 * Les casques des élèves se joignent avec le code affiché ; ils envoient la scène, la direction du regard et leurs
 * actions. La vue reproduit ce que voit l'élève choisi, avec le même scénario (bibliothèque ou « Mes scénarios »). */
(function () {
  'use strict';
  var C = window.ScenariosCore;
  var PARAMS = new URLSearchParams(location.search);
  var COULEURS = { navigation: '#4aa3ff', objet: '#ffd166', info: '#ff9f6b', question: '#c792ea', personnage: '#4fd1a5' };
  var eleves = {}, choisi = null, ws = null, essais = 0, code = '';
  function $(s) { return document.querySelector(s); }
  function h(tag, attrs, enfants) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    });
    (enfants || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function vider(e) { while (e.firstChild) e.removeChild(e.firstChild); }

  /* ---------- Connexion au relais ---------- */
  function etatConnexion(texte, ok) { var e = $('#connexion'); e.textContent = texte; e.className = 'etat-connexion ' + (ok ? 'ok' : 'ko'); }
  var generation = 0;
  function refuse() {
    if (window.SimfpAcces) window.SimfpAcces.oublierJeton();
    essais = 0;
    etatConnexion('Le relais demande le mot de passe des enseignants…', false);
  }
  function connecter() {
    var base = C.adresseRelais(PARAMS, location);
    if (!base) { etatConnexion('La classe en direct n’est pas encore configurée sur ce site (relais absent).', false); return; }
    // Teacher token (SIMFP-003): the relay checks the teacher role; offered in the protocol header, not in the address
    var tour = ++generation;
    var jeton = window.SimfpAcces ? window.SimfpAcces.jetonProf() : Promise.resolve('');
    jeton.catch(function () { return ''; }).then(function (j) {
      if (tour !== generation) return; // a newer connection was asked meanwhile
      var w;
      try { w = j ? new WebSocket(base + '/salle/' + code + '?role=prof', ['simfp-prof', j]) : new WebSocket(base + '/salle/' + code + '?role=prof'); } catch (e) { etatConnexion('Connexion impossible.', false); return; }
      ws = w;
      w.onopen = function () { essais = 0; etatConnexion('✓ Prêt : en attente des casques', true); envoyer({ type: 'liste?' }); };
      w.onmessage = function (ev) { var d; try { d = JSON.parse(ev.data); } catch (e) { return; } if (d.type === 'refuse') return refuse(); recevoir(d); };
      w.onclose = function () {
        if (ws !== w) return;
        ws = null; essais++;
        etatConnexion('Connexion perdue : nouvel essai…', false);
        setTimeout(function () { if (!ws) connecter(); }, Math.min(15000, 1000 * essais));
      };
    });
  }
  function envoyer(d) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(d)); }
  // Follow-up file just opened: the headsets send the results they kept
  if (window.SuiviCompetence) window.SuiviCompetence.surOuverture(function () { envoyer({ type: 'suivi?' }); });
  function changerCode(nouveau) {
    code = nouveau;
    // Shared with the « Suivi de la compétence » tab (same class code)
    try { sessionStorage.setItem('simfp.salleProf', code); localStorage.setItem('simfp.salleProf', code); } catch (e) { /* rien */ }
    $('#code').textContent = code;
    eleves = {}; choisi = null; rendreGrille(); rendreVue();
    var ancien = ws; ws = null; if (ancien) try { ancien.close(); } catch (e) { /* rien */ }
    connecter();
  }

  /* ---------- Messages des casques ---------- */
  function eleve(id) { return eleves[id] || (eleves[id] = { id: id, etat: null, regard: null, evts: [], parti: false, vu: Date.now() }); }
  function recevoir(d) {
    if (!d.de) return;
    var e = eleve(d.de);
    e.vu = Date.now();
    if (d.type === 'etat') { e.etat = d; e.parti = false; if (d.yaw != null) e.regard = { yaw: d.yaw, pitch: d.pitch, sceneId: d.sceneId }; if (!choisi) choisir(e.id); }
    else if (d.type === 'regard') { e.regard = { yaw: d.yaw, pitch: d.pitch, sceneId: d.sceneId }; if (e.etat && d.sceneId && d.sceneId !== e.etat.sceneId) envoyer({ type: 'etat?', a: e.id }); }
    else if (d.type === 'evt') { e.evts.unshift({ texte: d.texte, ton: d.ton, quand: new Date() }); e.evts.length = Math.min(e.evts.length, 60); if (e.id === choisi) rendreJournal(); }
    else if (d.type === 'resultat') {
      // Follow-up file: confirmed to the headset once written down (it keeps the result until then)
      if (window.SuiviCompetence && window.SuiviCompetence.recevoir(d)) envoyer({ type: 'recu', id: d.id, a: d.de });
      e.evts.unshift({ texte: '📋 Résultat ' + (window.SuiviCompetence ? 'inscrit au suivi' : 'envoyé au Suivi de la compétence') + ' (' + d.code + ') : ' + d.scenario + ' · ' + d.score + '/' + d.maximum, ton: d.reussi ? 'bon' : 'mauvais', quand: new Date() });
      if (e.id === choisi) rendreJournal();
      return;
    }
    else if (d.type === 'depart') { e.parti = true; }
    else if (d.type === 'image') { recevoirImage(e, d); return; }
    if (d.type !== 'regard') { rendreGrilleBientot(); if (e.id === choisi) rendreVue(); }
  }

  /* ---------- Simulation 3D : le casque envoie des images de ce que voit l'élève ---------- */
  function recevoirImage(e, d) {
    if (typeof d.data !== 'string' || d.data.indexOf('data:image/jpeg;base64,') !== 0) return;
    e.image = d.data; e.imageQuand = Date.now();
    var v = document.querySelector('img[data-vignette="' + e.id + '"]');
    if (v) { v.src = d.data; v.hidden = false; }
    if (e.id === choisi && e.etat && e.etat.mode === '3d') { var f = $('#flux'); f.src = d.data; f.hidden = false; vide(''); }
  }
  // Le casque choisi envoie des images souvent ; les autres, une vignette de temps en temps.
  function signalerVu() { envoyer({ type: 'voir', id: choisi || '' }); }
  setInterval(signalerVu, 5000);

  /* ---------- Cartes des élèves ---------- */
  var minuterieGrille = null;
  function rendreGrilleBientot() { clearTimeout(minuterieGrille); minuterieGrille = setTimeout(rendreGrille, 150); }
  function rendreGrille() {
    var g = $('#grille');
    vider(g);
    var liste = Object.keys(eleves).map(function (k) { return eleves[k]; }).filter(function (e) { return e.etat; });
    liste.sort(function (a, b) { return String(a.etat.nom).localeCompare(String(b.etat.nom), 'fr'); });
    var actifs = liste.filter(function (e) { return !e.parti; }).length;
    if (ws && ws.readyState === 1) etatConnexion(actifs ? '✓ ' + actifs + (actifs > 1 ? ' casques connectés' : ' casque connecté') : '✓ Prêt : en attente des casques', true);
    liste.forEach(function (e) {
      var s = e.etat, dernier = e.evts[0];
      g.appendChild(h('button', { type: 'button', 'class': 'eleve' + (e.id === choisi ? ' choisi' : '') + (e.parti ? ' parti' : ''), onclick: function () { choisir(e.id); } }, [
        s.mode === '3d' ? h('img', { 'class': 'vignette', 'data-vignette': e.id, alt: '', src: e.image || null, hidden: e.image ? null : '' }) : null,
        h('strong', { text: (s.nom || '—') + (e.parti ? ' (parti)' : '') }),
        h('div', { 'class': 'muted small', text: (s.mode === '3d' ? '🧊 ' : '📷 ') + (s.scenario ? s.scenario.titre : (s.mode === '3d' ? 'Simulation 3D' : '')) }),
        h('div', { 'class': 'small', text: '📍 ' + (s.scene || '—') + (s.objets ? ' · ★ ' + s.objets : '') }),
        h('div', { 'class': 'barre' }, [h('i', { style: 'width:' + Math.max(0, Math.min(100, s.pourcent || 0)) + '%' })]),
        h('div', { 'class': 'small', text: (s.termine ? (s.reussi ? '🏁 Réussi · ' : '🏁 Non réussi · ') : '') + (s.mode === '3d' ? 'Score ' + (s.score || '—') + ' · ' + (s.reponses || 0) + ' décision(s)' : (s.pourcent || 0) + ' % · ' + (s.reponses || 0) + ' réponse(s)') }),
        dernier ? h('div', { 'class': 'evt ' + (dernier.ton || ''), text: dernier.texte }) : null
      ]));
    });
    $('#b-msg-eleve').disabled = !choisi || !eleves[choisi] || eleves[choisi].parti;
  }
  function choisir(id) { choisi = id; signalerVu(); rendreGrille(); rendreVue(); rendreJournal(); }
  function rendreJournal() {
    var j = $('#journal'), e = eleves[choisi];
    vider(j);
    if (!e) { j.textContent = 'Choisissez un élève.'; return; }
    if (!e.evts.length) { j.textContent = 'Aucune action pour l’instant.'; return; }
    e.evts.forEach(function (x) {
      j.appendChild(h('div', { 'class': 'evt ' + (x.ton || '') }, [h('span', { 'class': 'muted', text: x.quand.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' · ' }), x.texte]));
    });
  }

  /* ---------- Le scénario de l'élève, sur cet ordinateur ---------- */
  var scenarios = {}; // clé -> Promise<{ sc, urls } | null>
  function lireBD(id) {
    return new Promise(function (ok) {
      if (!window.indexedDB) return ok(null);
      var r = indexedDB.open('simfp-scenarios', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('media', { keyPath: 'id' }); };
      r.onerror = function () { ok(null); };
      r.onsuccess = function () {
        try {
          var q = r.result.transaction('media', 'readonly').objectStore('media').get(id);
          q.onsuccess = function () { ok(q.result ? q.result.blob : null); };
          q.onerror = function () { ok(null); };
        } catch (e) { ok(null); }
      };
    });
  }
  function charger(info) {
    if (!info) return Promise.resolve(null);
    var cle = info.source || ('titre:' + info.titre);
    if (scenarios[cle]) return scenarios[cle];
    var p;
    if (info.source && info.source.indexOf('biblio:') === 0) {
      p = fetch('./bibliotheque-360/' + encodeURIComponent(info.source.slice(7))).then(function (r) { if (!r.ok) throw new Error(); return r.arrayBuffer(); }).then(function (buf) {
        var entrees = C.zipLire(new Uint8Array(buf));
        var json = entrees.filter(function (e) { return e.nom === 'scenario.json'; })[0];
        var sc = C.normaliser(JSON.parse(C.versTexte(json.donnees))), urls = {};
        C.porteursMedias(sc).forEach(function (x) {
          var m = x[0][x[1]], e = entrees.filter(function (z) { return z.nom.indexOf('media/' + m.id + '.') === 0; })[0];
          if (e) urls[m.id] = URL.createObjectURL(new Blob([e.donnees], { type: m.mime || '' }));
        });
        return { sc: sc, urls: urls };
      }).catch(function () { return null; });
    } else {
      var mes = null;
      try { mes = JSON.parse(localStorage.getItem('simfp.scenarios360') || 'null'); } catch (e) { mes = null; }
      var trouve = mes && Array.isArray(mes.liste) ? mes.liste.filter(function (e) { return e.sc && e.sc.titre === info.titre; })[0] : null;
      if (!trouve) p = Promise.resolve(null);
      else {
        var sc = C.normaliser(trouve.sc), urls = {};
        p = Promise.all(C.porteursMedias(sc).map(function (x) {
          var m = x[0][x[1]];
          return lireBD(m.id).then(function (b) { if (b) urls[m.id] = URL.createObjectURL(b); });
        })).then(function () { return { sc: sc, urls: urls }; });
      }
    }
    scenarios[cle] = p;
    return p;
  }

  /* ---------- Vue : ce que voit l'élève choisi ---------- */
  var scene3d = null, camera = null, monde = null, cleVue = '', cible = { yaw: 0, pitch: 0 }, actuel = { yaw: 0, pitch: 0 };
  function preparerScene() {
    if (scene3d) return;
    scene3d = h('a-scene', { embedded: '', 'vr-mode-ui': 'enabled: false', 'loading-screen': 'enabled: false', renderer: 'colorManagement: true', 'device-orientation-permission-ui': 'enabled: false' });
    camera = h('a-entity', { camera: 'fov: 80', 'look-controls': 'enabled: false', position: '0 1.6 0' });
    camera.appendChild(h('a-ring', { 'radius-inner': '0.012', 'radius-outer': '0.02', color: '#ffffff', position: '0 0 -1', material: 'shader: flat; opacity: 0.9' }));
    monde = h('a-entity', {});
    scene3d.appendChild(monde);
    scene3d.appendChild(camera);
    $('#vue').appendChild(scene3d);
    requestAnimationFrame(function tour() {
      var dy = ((cible.yaw - actuel.yaw + 540) % 360) - 180;
      actuel.yaw += dy * 0.25; actuel.pitch += (cible.pitch - actuel.pitch) * 0.25;
      if (camera.object3D) camera.object3D.rotation.set(actuel.pitch * Math.PI / 180, actuel.yaw * Math.PI / 180, 0, 'YXZ');
      requestAnimationFrame(tour);
    });
  }
  function bandeau(textes) {
    var b = $('#bandeau');
    vider(b);
    textes.filter(Boolean).forEach(function (t) { b.appendChild(h('span', { text: t })); });
  }
  function vide(texte) { var v = $('#vue-vide'); v.hidden = !texte; if (texte) v.textContent = texte; }
  function rendreVue() {
    var e = eleves[choisi];
    if (!e || !e.etat) { $('#flux').hidden = true; vide(Object.keys(eleves).length ? 'Choisissez un élève.' : 'En attente des casques…\nLes élèves apparaîtront ici dès qu’ils entrent le code.'); bandeau([]); return; }
    var s = e.etat;
    if (s.mode === '3d') {
      bandeau(['👤 ' + s.nom, '🧊 ' + (s.scenario ? s.scenario.titre : 'Choix du scénario'), '📍 ' + (s.scene || '—'), s.score ? 'Score ' + s.score : '', e.parti ? 'parti' : '']);
      if (scene3d) scene3d.style.display = 'none';
      var f = $('#flux');
      if (e.image) { f.src = e.image; f.hidden = false; vide(''); } else { f.hidden = true; vide('Image en attente du casque…'); }
      return;
    }
    $('#flux').hidden = true;
    if (scene3d) scene3d.style.display = '';
    bandeau(['👤 ' + s.nom, '📍 ' + (s.scene || '—'), s.objets ? '★ ' + s.objets : '', (s.pourcent || 0) + ' %', e.parti ? 'parti' : '']);
    charger(s.scenario).then(function (r) {
      if (eleves[choisi] !== e || (e.etat && e.etat.mode === '3d')) return;
      if (!r) { vide('La vue n’est pas disponible : le scénario « ' + (s.scenario ? s.scenario.titre : '?') + ' » n’est pas sur cet ordinateur.\nOuvrez-le dans Scénarios 360° (Importer ou bibliothèque), puis revenez ici. Les actions de l’élève s’affichent quand même.'); return; }
      var sc = C.trouverScene(r.sc, s.sceneId);
      if (!sc) { vide('Scène inconnue dans votre copie du scénario.'); return; }
      vide('');
      preparerScene();
      var cle = (s.scenario.source || s.scenario.titre) + '|' + sc.id;
      if (cle !== cleVue) { cleVue = cle; dessiner(sc, r.urls); }
    });
  }
  function dessiner(sc, urls) {
    vider(monde);
    var url = sc.media && urls[sc.media.id], type = C.TYPES_MEDIA[sc.mediaType] || C.TYPES_MEDIA.photo360;
    if (url) {
      var source = url;
      if (type.video) {
        var v = h('video', { src: url, muted: '', loop: '', playsinline: '', crossorigin: 'anonymous', id: 'video-vue' });
        v.muted = true; v.play().catch(function () {});
        var vieux = document.getElementById('video-vue'); if (vieux) vieux.remove();
        document.body.appendChild(v); v.style.display = 'none';
        source = '#video-vue';
      }
      var support;
      if (type.sphere) support = type.video ? h('a-videosphere', { src: source }) : h('a-sky', { color: '#1a2229' });
      else { support = type.video ? h('a-video', { src: source, width: '4', height: '2.25', position: '0 1.6 -3' }) : h('a-plane', { width: '4', height: '2.25', position: '0 1.6 -3', material: 'shader: flat; side: double' }); monde.appendChild(h('a-sky', { color: '#1a2229' })); }
      monde.appendChild(support);
      if (!type.video) {
        // Comme dans le lecteur : l'image est chargée, puis posée sur la sphère ou le plan.
        var img = new Image();
        img.onload = function () {
          if (!support.parentNode) return;
          var poser = function () {
            support.setAttribute('material', 'color', '#ffffff'); support.setAttribute('material', 'src', img);
            if (!type.sphere && img.naturalWidth) support.setAttribute('height', String(4 * img.naturalHeight / img.naturalWidth));
          };
          if (support.hasLoaded) poser(); else support.addEventListener('loaded', poser, { once: true });
        };
        img.src = url;
      }
    } else monde.appendChild(h('a-sky', { color: '#1a2229' }));
    sc.points.forEach(function (p) {
      var pos = C.angleVersPosition(p.yaw, p.pitch, type.sphere ? 5 : 2.9);
      monde.appendChild(h('a-sphere', { radius: type.sphere ? '0.16' : '0.1', color: COULEURS[p.type] || '#ffffff', material: 'shader: flat; opacity: 0.85', position: pos.x + ' ' + (pos.y + 1.6) + ' ' + pos.z }));
    });
  }
  setInterval(function () {
    var e = eleves[choisi];
    if (e && e.regard) { cible = { yaw: e.regard.yaw, pitch: e.regard.pitch }; }
  }, 100);

  /* ---------- Démarrage ---------- */
  $('#b-nouveau-code').addEventListener('click', function () { if (confirm('Changer de code ? Les casques connectés devront entrer le nouveau code.')) changerCode(C.nouveauCodeSalle()); });
  $('#b-copier').addEventListener('click', function () { if (navigator.clipboard) navigator.clipboard.writeText(code).then(function () { $('#b-copier').textContent = '✓ Copié'; setTimeout(function () { $('#b-copier').textContent = 'Copier le code'; }, 1500); }); });
  function envoyerMessage(tous) {
    var t = $('#message').value.trim();
    if (!t) return;
    envoyer(tous ? { type: 'message', texte: t } : { type: 'message', texte: t, a: choisi });
    $('#message').value = '';
  }
  $('#b-msg-eleve').addEventListener('click', function () { envoyerMessage(false); });
  $('#b-msg-tous').addEventListener('click', function () { envoyerMessage(true); });
  $('#message').addEventListener('keydown', function (e) { if (e.key === 'Enter') envoyerMessage(!choisi); });
  var depart = ''; try { depart = sessionStorage.getItem('simfp.salleProf') || localStorage.getItem('simfp.salleProf') || ''; } catch (e) { depart = ''; }
  window.addEventListener('storage', function (e) { if (e.key === 'simfp.salleProf' && C.codeSalleValide(e.newValue || '') && e.newValue !== code) changerCode(e.newValue); });
  changerCode(C.codeSalleValide(depart) ? depart : C.nouveauCodeSalle());
  window.SimFPClasse = { eleves: function () { return eleves; }, code: function () { return code; }, choisir: choisir };
})();
