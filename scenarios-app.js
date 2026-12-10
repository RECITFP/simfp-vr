/* SimFP VR · Scénarios — interface (éditeur + lecteur) */
(function () {
  'use strict';
  var C = window.ScenariosCore;
  var CAM_Y = 1.6;
  var COULEURS = { navigation: '#4aa3ff', objet: '#ffd166', info: '#ff9f6b', question: '#c792ea' };
  var NOMS_OUTILS = { navigation: '➜ Passage', objet: '★ Objet à trouver', info: 'ℹ Information', question: '? Question' };

  var PROGRAMMES = ['Santé, assistance et soins infirmiers (DEP 5325)', 'Assistance à la personne en établissement et à domicile (DEP 5358)', 'Vente-conseil (DEP 5321)', 'Assistance dentaire (DEP 5144)', 'Mécanique automobile (DEP 5298)', 'Autre programme'];
  var PARAMS = new URLSearchParams(location.search);
  var LECTURE = PARAMS.has('jouer'); // page élève : aucun outil d'édition, rien n'est modifié
  function programmeDe(sc) { return sc.programme || 'Autre programme'; }
  var filtre = (function () { try { return localStorage.getItem('simfp.programme') || PROGRAMMES[0]; } catch (e) { return PROGRAMMES[0]; } })();
  function choisirFiltre(p) { filtre = p; try { localStorage.setItem('simfp.programme', p); } catch (e) { /* stockage indisponible */ } }
  var etat = { sc: C.nouveauScenario(), sceneId: null, pointId: null, outil: null, mode: 'edit', session: null, glisse: false, cleSupport: null };
  var medias = {}; // id -> { blob, url }

  function $(s, r) { return (r || document).querySelector(s); }
  function h(tag, attrs, enfants) {
    var e = document.createElement(tag), valeur;
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'value') valeur = v;
      else if (k === 'checked') e.checked = !!v;
      else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    });
    (enfants || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    if (valeur !== undefined) e.value = valeur;
    return e;
  }
  function vider(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function sceneActive() { return C.trouverScene(etat.sc, etat.sceneId); }
  function pointActif() { var s = sceneActive(); return s && etat.pointId ? C.trouverPoint(s, etat.pointId) : null; }

  /* ---------- Stockage : « Mes scénarios » dans localStorage, médias (partagés par id) dans IndexedDB ---------- */
  var CLE_LISTE = 'simfp.scenarios360', CLE_ANCIENNE = 'simfp.scenario';
  var mes = { courant: null, liste: [] }; // liste : [{ id, modifie, sc }] ; etat.sc est toujours l'objet sc de l'entrée courante
  function entreeCourante() { return mes.liste.filter(function (e) { return e.id === mes.courant; })[0] || null; }
  var minuterie = null, avertiPlein = false;
  function ecrireListe() {
    if (LECTURE) return;
    try { localStorage.setItem(CLE_LISTE, JSON.stringify(mes)); avertiPlein = false; }
    catch (e) { if (!avertiPlein) { avertiPlein = true; message('Le stockage du navigateur est plein : exportez vos scénarios.'); } }
  }
  function sauver() {
    var e = entreeCourante();
    if (e) e.modifie = Date.now();
    clearTimeout(minuterie);
    minuterie = setTimeout(ecrireListe, 250);
  }
  function chargerListe() {
    var brut = null;
    try { brut = JSON.parse(localStorage.getItem(CLE_LISTE) || 'null'); } catch (e) { brut = null; }
    if (brut && Array.isArray(brut.liste)) {
      brut.liste.forEach(function (e) {
        try { mes.liste.push({ id: String(e.id || genIdScenario()), modifie: Number(e.modifie) || Date.now(), sc: C.normaliser(e.sc) }); } catch (err) { /* entrée illisible ignorée */ }
      });
      mes.courant = brut.courant;
    }
    // Reprise de l'ancienne version (un seul scénario).
    var ancien = null;
    try { ancien = JSON.parse(localStorage.getItem(CLE_ANCIENNE) || 'null'); } catch (e) { ancien = null; }
    if (ancien) {
      try { var sc = C.normaliser(ancien); if (sc.scenes.length) mes.liste.push({ id: genIdScenario(), modifie: Date.now(), sc: sc }); } catch (e) { /* ignoré */ }
      localStorage.removeItem(CLE_ANCIENNE);
    }
    if (!entreeCourante() && mes.liste.length) mes.courant = plusRecente().id;
  }
  function genIdScenario() { return 'sc' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4); }
  function plusRecente() { return mes.liste.slice().sort(function (a, b) { return b.modifie - a.modifie; })[0]; }
  function ouvrirBD() {
    return new Promise(function (ok, ko) {
      if (!window.indexedDB) return ko(new Error('IndexedDB indisponible'));
      var r = indexedDB.open('simfp-scenarios', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('media', { keyPath: 'id' }); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { ko(r.error); };
    });
  }
  function bd(mode, fn) {
    return ouvrirBD().then(function (db) {
      return new Promise(function (ok, ko) {
        var tx = db.transaction('media', mode), st = tx.objectStore('media'), res = fn(st);
        tx.oncomplete = function () { ok(res && res.result); };
        tx.onerror = function () { ko(tx.error); };
      });
    });
  }
  function bdPut(id, blob) { return bd('readwrite', function (st) { return st.put({ id: id, blob: blob }); }).catch(function () {}); }
  function bdDel(id) { return bd('readwrite', function (st) { return st.delete(id); }).catch(function () {}); }
  function bdTout() { return bd('readonly', function (st) { return st.getAll(); }).catch(function () { return []; }); }

  function enregistrerMedia(id, blob) {
    if (medias[id]) URL.revokeObjectURL(medias[id].url);
    medias[id] = { blob: blob, url: URL.createObjectURL(blob) };
    return bdPut(id, blob);
  }
  function retirerMedia(id) {
    if (!medias[id]) return;
    URL.revokeObjectURL(medias[id].url);
    delete medias[id];
    bdDel(id);
  }
  function mediasInutilises() {
    var utilises = {};
    mes.liste.forEach(function (e) { e.sc.scenes.forEach(function (s) { if (s.media) utilises[s.media.id] = true; }); });
    Object.keys(medias).forEach(function (id) { if (!utilises[id]) retirerMedia(id); });
  }

  /* ---------- Rendu 3D ---------- */
  var monde, panneau3d, video;
  function estVR() { var sc = $('a-scene'); return !!(sc && sc.is && sc.is('vr-mode')); }

  function rayonPlat(p) {
    var c = Math.cos(p.yaw * Math.PI / 180) * Math.cos(p.pitch * Math.PI / 180);
    return 2.85 / Math.max(c, 0.2);
  }
  function positionPoint(p, scene) {
    var plat = !C.TYPES_MEDIA[scene.mediaType].sphere;
    var q = C.angleVersPosition(p.yaw, p.pitch, plat ? rayonPlat(p) : 8);
    return q.x.toFixed(3) + ' ' + (q.y + CAM_Y).toFixed(3) + ' ' + q.z.toFixed(3);
  }
  function viderSupport() {
    var anc = $('#support');
    if (anc) anc.parentNode.removeChild(anc);
    var pts = $('#points');
    if (pts) pts.parentNode.removeChild(pts);
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  function creerSupport(scene) {
    var T = C.TYPES_MEDIA[scene.mediaType], m = scene.media && medias[scene.media.id];
    var support;
    if (!m) {
      support = h('a-sky', { color: '#1b2630' });
    } else if (T.sphere && !T.video) {
      support = h('a-sky', { color: '#1b2630' });
      donnerImage(support, m.url);
    } else if (T.sphere && T.video) {
      video.muted = etat.mode === 'edit';
      video.src = m.url;
      video.play().catch(function () {});
      support = h('a-videosphere', { src: '#video-cache' });
    } else {
      support = h('a-sky', { color: '#10181f' });
      var plan = h('a-plane', { position: '0 ' + CAM_Y + ' -3', width: '4', height: '2.25', material: 'shader: flat; side: double' });
      if (T.video) {
        video.muted = etat.mode === 'edit';
        video.src = m.url;
        video.play().catch(function () {});
        plan.setAttribute('material', 'shader: flat; side: double; src: #video-cache');
        video.onloadedmetadata = function () { ajusterPlan(plan, video.videoWidth, video.videoHeight); };
      } else {
        donnerImage(plan, m.url, function (img) { ajusterPlan(plan, img.naturalWidth, img.naturalHeight); });
      }
      plan.classList.add('clickable', 'support');
      plan.addEventListener('click', clicSupport);
      var groupe = h('a-entity', { id: 'support' }, [support, plan]);
      support.classList.add('clickable', 'support');
      support.addEventListener('click', clicSupport);
      return groupe;
    }
    support.id = 'support';
    support.classList.add('clickable', 'support');
    support.addEventListener('click', clicSupport);
    return support;
  }
  /* Charge l'image soi-même puis la donne à A-Frame comme élément : A-Frame valide les URL
   * « blob: » par une requête qui échoue, et la texture reste alors vide. */
  function donnerImage(entite, url, apres) {
    var img = new Image();
    img.onload = function () {
      if (!entite.parentNode) return; // la scène a changé entre-temps
      var appliquer = function () { entite.setAttribute('material', 'color', '#ffffff'); entite.setAttribute('material', 'src', img); };
      if (entite.hasLoaded) appliquer(); else entite.addEventListener('loaded', appliquer, { once: true });
      if (apres) apres(img);
    };
    img.src = url;
  }
  function ajusterPlan(plan, w, hh) {
    if (!w || !hh) return;
    var r = w / hh, largeur = Math.min(4.6, 2.6 * r), haut = largeur / r;
    plan.setAttribute('width', largeur);
    plan.setAttribute('height', haut);
  }
  function afficherScene() {
    var s = sceneActive();
    var cle = s ? [s.id, s.mediaType, s.media ? s.media.id : '', etat.mode].join('|') : '';
    if (cle !== etat.cleSupport) {
      viderSupport();
      etat.cleSupport = cle;
      if (s) monde.appendChild(creerSupport(s));
    } else {
      var anc = $('#points');
      if (anc) anc.parentNode.removeChild(anc);
    }
    if (!s) return;
    var conteneur = h('a-entity', { id: 'points' });
    var liste = etat.mode === 'play' ? C.pointsAffiches(etat.sc, etat.session) : s.points;
    liste.forEach(function (p) { conteneur.appendChild(creerPoint(p, s)); });
    monde.appendChild(conteneur);
  }
  function creerPoint(p, scene) {
    var jeu = etat.mode === 'play';
    var geo = { navigation: 'primitive: ring; radiusInner: 0.17; radiusOuter: 0.27', objet: 'primitive: octahedron; radius: 0.13', info: 'primitive: sphere; radius: 0.2', question: 'primitive: sphere; radius: 0.22' }[p.type];
    var verrou = jeu && C.estVerrouille(etat.sc, etat.session, p);
    var couleur = verrou ? '#6b7680' : COULEURS[p.type];
    var e = h('a-entity', { 'class': 'clickable pt', position: positionPoint(p, scene), 'face-camera': '' });
    e.setAttribute('geometry', geo);
    e.setAttribute('material', 'color: ' + couleur + '; shader: flat; side: double; opacity: ' + (p.type === 'objet' && jeu ? '0.8' : '0.95'));
    e.setAttribute('animation', 'property: scale; dir: alternate; dur: 900; loop: true; to: 1.18 1.18 1.18; easing: easeInOutSine');
    if (p.type === 'question') e.appendChild(h('a-text', { value: '?', align: 'center', color: '#1a0f26', width: '1.2', position: '0 0 0.02' }));
    if (p.type === 'info') e.appendChild(h('a-text', { value: 'i', align: 'center', color: '#2a1608', width: '1.2', position: '0 0 0.02' }));
    var montrerLibelle = p.libelle && (p.type !== 'objet' || !jeu);
    if (montrerLibelle) e.appendChild(h('a-text', { value: p.libelle, align: 'center', color: '#ffffff', width: '2.2', position: '0 -0.42 0', 'wrap-count': '24' }));
    if (!jeu && p.id === etat.pointId) e.appendChild(h('a-ring', { 'radius-inner': '0.3', 'radius-outer': '0.34', color: '#ffffff', material: 'shader: flat', position: '0 0 -0.01' }));
    e.addEventListener('click', function () { clicPoint(p.id); });
    return e;
  }
  if (window.AFRAME && !AFRAME.components['face-camera']) {
    AFRAME.registerComponent('face-camera', {
      init: function () { this.v = new THREE.Vector3(); },
      tick: function () {
        var cam = document.getElementById('camera');
        var c = cam && cam.getObject3D('camera');
        if (!c) return;
        c.getWorldPosition(this.v);
        this.el.object3D.lookAt(this.v);
      }
    });
  }

  /* ---------- Clics ---------- */
  function clicSupport(evt) {
    if (etat.mode !== 'edit' || etat.glisse || !etat.outil) return;
    var inter = evt.detail && evt.detail.intersection;
    if (!inter) return;
    var s = sceneActive();
    if (!s) return;
    var a = C.positionVersAngle(inter.point.x, inter.point.y - CAM_Y, inter.point.z);
    if (etat.outil === 'deplacer') {
      var p = pointActif();
      if (p) { p.yaw = a.yaw; p.pitch = a.pitch; }
      etat.outil = null;
    } else {
      var n = C.nouveauPoint(etat.outil, a.yaw, a.pitch);
      s.points.push(n);
      etat.pointId = n.id;
      etat.outil = null;
    }
    sauver();
    rafraichir();
  }
  function clicPoint(id) {
    if (etat.mode === 'edit') {
      if (etat.glisse) return;
      etat.pointId = id;
      etat.outil = null;
      rafraichir();
      return;
    }
    clicPointJeu(id);
  }

  /* ---------- Jeu ---------- */
  function jouer() {
    var pbs = C.valider(etat.sc);
    var erreurs = pbs.filter(function (x) { return x.niveau === 'erreur'; });
    if (erreurs.length) { afficherProblemes(pbs, true); return; }
    etat.mode = 'play';
    etat.session = C.creerSession(etat.sc);
    etat.sceneId = etat.session.sceneId;
    etat.pointId = null;
    etat.outil = null;
    etat.cleSupport = null;
    document.body.dataset.mode = 'play';
    $('#b-jouer').hidden = true;
    $('#b-editer').hidden = false;
    rafraichir();
  }
  function editer() {
    fermerDialogue();
    etat.mode = 'edit';
    etat.session = null;
    etat.cleSupport = null;
    document.body.dataset.mode = 'edit';
    $('#b-jouer').hidden = false;
    $('#b-editer').hidden = true;
    var s = sceneActive();
    if (!s && etat.sc.scenes.length) etat.sceneId = etat.sc.scenes[0].id;
    rafraichir();
  }
  function apresDeplacement() {
    etat.sceneId = etat.session.sceneId;
    etat.cleSupport = null;
    afficherScene();
    majHUD();
    if (etat.session.termine) montrerResultat();
  }
  function clicPointJeu(id) {
    var s = sceneActive(), p = s && C.trouverPoint(s, id);
    if (!p || !etat.session || etat.session.termine) return;
    if (p.type === 'navigation') {
      var r = C.naviguer(etat.sc, etat.session, p.id);
      if (!r.ok) message(r.message); else apresDeplacement();
    } else if (p.type === 'objet') {
      C.ramasser(etat.sc, etat.session, p.id);
      afficherScene();
      majHUD();
      message(p.texte || 'Trouvé : ' + p.libelle);
    } else if (p.type === 'info') {
      dialogue(p.libelle, p.texte, [{ texte: 'Fermer' }]);
    } else if (p.type === 'question') {
      poserQuestion(p);
    }
  }
  function poserQuestion(p) {
    dialogue(p.libelle || 'Question', p.texte, p.choix.map(function (c, i) {
      return { texte: c.texte, action: function () { retourQuestion(C.repondre(etat.sc, etat.session, p.id, i)); } };
    }));
  }
  function retourQuestion(r) {
    if (!r) return;
    var suite = r.cible ? 'Continuer' : (r.correct ? 'Continuer' : 'Réessayer');
    dialogue(r.correct ? '✔ Bonne réponse' : '✘ Pas tout à fait', r.retro, [{ texte: suite, action: function () {
      if (r.cible) { C.aller(etat.sc, etat.session, r.cible); apresDeplacement(); } else { afficherScene(); majHUD(); }
    } }]);
  }
  function montrerResultat() {
    var r = C.resultat(etat.sc, etat.session);
    var lignes = [];
    if (r.questionsTotal) lignes.push('Questions réussies : ' + r.questionsReussies + ' / ' + r.questionsTotal + ' (' + r.tentatives + ' réponse' + (r.tentatives > 1 ? 's' : '') + ' au total)');
    if (r.objetsTotal) lignes.push('Objets trouvés : ' + r.objetsTrouves + ' / ' + r.objetsTotal);
    lignes.push('Parcours : ' + r.parcours.join(' → '));
    dialogue('Scénario terminé', lignes.join('\n'), [
      { texte: 'Recommencer', action: function () { etat.session = C.creerSession(etat.sc); apresDeplacement(); } },
      LECTURE ? null : { texte: 'Retour à l’édition', action: editer }
    ].filter(Boolean));
  }
  function majHUD() {
    var hud = $('#hud');
    vider(hud);
    if (etat.mode !== 'play' || !etat.session) return;
    var s = sceneActive();
    hud.appendChild(h('strong', { text: s.nom }));
    var req = s.points.filter(function (p) { return p.type === 'objet' && p.requis !== false; });
    if (req.length) hud.appendChild(h('span', { text: 'Objets : ' + (req.length - C.objetsManquants(s, etat.session).length) + ' / ' + req.length }));
    if (C.TYPES_MEDIA[s.mediaType].video) {
      hud.appendChild(h('button', { type: 'button', text: '⏯ Vidéo', onclick: function () {
        video.muted = false;
        if (video.paused) video.play().catch(function () {}); else video.pause();
      } }));
    }
  }

  /* ---------- Dialogues (DOM hors VR, panneau 3D en VR) ---------- */
  var toastMin = null;
  function message(texte) {
    if (estVR()) { panneau3D('', texte, [{ texte: 'OK' }]); return; }
    var t = $('#toast');
    t.textContent = texte;
    t.hidden = false;
    clearTimeout(toastMin);
    toastMin = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function fermerDialogue() {
    $('#dialogue').hidden = true;
    vider(panneau3d);
  }
  function dialogue(titre, texte, boutons) {
    fermerDialogue();
    if (estVR()) { panneau3D(titre, texte, boutons); return; }
    var d = $('#dialogue');
    vider(d);
    var zone = h('div', {}, [
      h('h2', { text: titre }),
      texte ? h('p', { text: texte }) : null,
      h('div', { 'class': 'choix' }, boutons.map(function (b, i) {
        return h('button', { type: 'button', 'class': i === 0 && boutons.length === 1 ? 'principal' : '', text: b.texte, onclick: function () { fermerDialogue(); if (b.action) b.action(); } });
      }))
    ]);
    d.appendChild(zone);
    d.hidden = false;
    var premier = $('button', zone);
    if (premier) premier.focus();
  }
  function panneau3D(titre, texte, boutons) {
    vider(panneau3d);
    var cam = $('#camera').getObject3D('camera'), pos = new THREE.Vector3(), dir = new THREE.Vector3();
    cam.getWorldPosition(pos);
    cam.getWorldDirection(dir);
    dir.y = 0;
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
    dir.normalize();
    var lignes = Math.ceil((texte || '').length / 40) + ((texte || '').split('\n').length - 1);
    var hauteur = 0.35 + (titre ? 0.2 : 0) + lignes * 0.085 + boutons.length * 0.32;
    var racine = h('a-entity', { position: (pos.x + dir.x * 2.2) + ' ' + pos.y + ' ' + (pos.z + dir.z * 2.2), 'face-camera': '' });
    racine.appendChild(h('a-plane', { width: '2.4', height: String(hauteur), color: '#1a2229', material: 'shader: flat; opacity: .96' }));
    var y = hauteur / 2 - 0.15;
    if (titre) { racine.appendChild(h('a-text', { value: titre, align: 'center', width: '2.2', color: '#ffffff', position: '0 ' + y + ' 0.01' })); y -= 0.22; }
    if (texte) { racine.appendChild(h('a-text', { value: texte, align: 'center', anchor: 'center', baseline: 'top', width: '2.1', 'wrap-count': '40', color: '#dfe7ee', position: '0 ' + y + ' 0.01' })); y -= lignes * 0.085 + 0.12; }
    boutons.forEach(function (b) {
      var bt = h('a-plane', { 'class': 'clickable', width: '2.2', height: '0.26', color: '#2c3842', position: '0 ' + (y - 0.13) + ' 0.02', material: 'shader: flat' });
      bt.appendChild(h('a-text', { value: b.texte, align: 'center', width: '2', color: '#ffffff', position: '0 0 0.01', 'wrap-count': '44' }));
      bt.addEventListener('mouseenter', function () { bt.setAttribute('color', '#4aa3ff'); });
      bt.addEventListener('mouseleave', function () { bt.setAttribute('color', '#2c3842'); });
      bt.addEventListener('click', function () { vider(panneau3d); if (b.action) b.action(); });
      racine.appendChild(bt);
      y -= 0.32;
    });
    panneau3d.appendChild(racine);
  }

  /* ---------- Panneaux d'édition ---------- */
  function rafraichir() {
    rendreScenarios();
    rendreOutils();
    rendreGauche();
    rendreDroite();
    majHUD();
    afficherScene();
  }
  /* Colonne de gauche, comme dans SimFP VR : programme (DEP) puis les scénarios de ce programme. */
  function rendreScenarios() {
    var c = $('#scenarios');
    if (!c || LECTURE) return;
    vider(c);
    c.appendChild(h('h2', { text: 'Scénarios 360°' }));
    var programmes = PROGRAMMES.slice();
    mes.liste.forEach(function (e) { var p = programmeDe(e.sc); if (programmes.indexOf(p) < 0) programmes.splice(programmes.length - 1, 0, p); });
    var sel = h('select', { 'aria-label': 'Programme (DEP)', onchange: function (ev) {
      choisirFiltre(ev.target.value);
      var premier = mes.liste.filter(function (e) { return programmeDe(e.sc) === filtre; }).sort(function (a, b) { return b.modifie - a.modifie; })[0];
      if (premier) ouvrirScenario(premier.id); else rendreScenarios();
    } }, programmes.map(function (p) { return h('option', { value: p, text: p }); }));
    sel.value = filtre;
    c.appendChild(h('label', { text: 'Programme (DEP)' }));
    c.appendChild(sel);
    var ul = h('ul', { 'class': 'liste-scenes', style: 'margin-top:10px' });
    mes.liste.filter(function (e) { return programmeDe(e.sc) === filtre; }).sort(function (a, b) { return b.modifie - a.modifie; }).forEach(function (e) {
      ul.appendChild(h('li', {}, [h('button', { type: 'button', 'class': 'scenario' + (e.id === mes.courant ? ' courante' : ''), onclick: function () { ouvrirScenario(e.id); } }, [
        h('strong', { text: e.sc.titre || 'Sans titre' }),
        h('span', { 'class': 'doux', text: e.sc.scenes.length + (e.sc.scenes.length > 1 ? ' scènes' : ' scène') + ' · ' + dateCourte(e.modifie) })
      ])]));
    });
    c.appendChild(ul);
    if (!ul.firstChild) c.appendChild(h('p', { 'class': 'doux', text: 'Aucun scénario dans ce programme. Créez-en un, importez un fichier ou copiez-en un de la bibliothèque.' }));
    c.appendChild(h('div', { 'class': 'ligne', style: 'margin-top:10px; flex-wrap:wrap' }, [
      h('button', { type: 'button', 'class': 'principal', text: '+ Nouveau', onclick: nouveau }),
      h('button', { type: 'button', text: 'Importer', onclick: function () { $('#f-ouvrir').click(); } }),
      h('button', { type: 'button', text: '📚 Bibliothèque', onclick: afficherBibliotheque })
    ]));
    var e = entreeCourante();
    if (e) {
      var ps = h('select', { 'aria-label': 'Programme de ce scénario', onchange: function (ev) {
        e.sc.programme = ev.target.value === 'Autre programme' ? '' : ev.target.value;
        choisirFiltre(programmeDe(e.sc)); sauver(); rafraichir();
      } }, programmes.map(function (p) { return h('option', { value: p, text: p }); }));
      ps.value = programmeDe(e.sc);
      c.appendChild(h('div', { 'class': 'carte' }, [
        h('label', { text: 'Programme du scénario ouvert', style: 'margin-top:0' }), ps,
        h('div', { 'class': 'ligne', style: 'margin-top:8px; flex-wrap:wrap' }, [
          h('button', { type: 'button', text: 'Dupliquer', onclick: function () { dupliquer(e); fermerFenetre(); } }),
          h('button', { type: 'button', 'class': 'danger', text: 'Supprimer', onclick: function () { supprimer(e); fermerFenetre(); } })
        ])
      ]));
    }
    c.appendChild(h('p', { 'class': 'doux petit' }, ['💾 Les scénarios sont enregistrés dans ce navigateur seulement. Pour les partager avec vos collègues ou les garder en sécurité, utilisez ', h('strong', { text: 'Exporter' }), '. ',
      h('a', { href: '#', text: 'Tout gérer ou tout exporter…', onclick: function (ev) { ev.preventDefault(); afficherMes(); } })]));
  }

  /* Page élève : le scénario ouvert, dans un nouvel onglet, sans outils d'édition. */
  function ouvrirPageWeb() {
    var pbs = C.valider(etat.sc);
    if (pbs.some(function (x) { return x.niveau === 'erreur'; })) { afficherProblemes(pbs, true); return; }
    ecrireListe();
    window.open('./scenarios.html?jouer=' + encodeURIComponent(mes.courant), '_blank', 'noopener');
  }
  function lienEleves(fichier) { return location.href.split(/[?#]/)[0] + '?jouer=' + encodeURIComponent('biblio:' + fichier); }
  /* Lecture seule : l'archive est chargée en mémoire, rien n'est enregistré dans le navigateur. */
  function chargerEnMemoire(oct) {
    var entrees = C.zipLire(oct);
    var json = entrees.filter(function (e) { return e.nom === 'scenario.json'; })[0];
    if (!json) throw new Error('Ce fichier ne contient pas de scénario 360°.');
    var sc = C.normaliser(JSON.parse(C.versTexte(json.donnees)));
    sc.scenes.forEach(function (s) {
      if (!s.media) return;
      var e = entrees.filter(function (x) { return x.nom.indexOf('media/' + s.media.id + '.') === 0; })[0];
      if (e) { var b = new Blob([e.donnees], { type: s.media.mime || '' }); medias[s.media.id] = { blob: b, url: URL.createObjectURL(b) }; }
      else s.media = null;
    });
    return sc;
  }
  function lancerLecture(sc) {
    etat.sc = sc;
    document.title = sc.titre + ' · SimFP VR';
    $('#titre-lecture').textContent = sc.titre;
    var pbs = C.valider(sc).filter(function (x) { return x.niveau === 'erreur'; });
    if (pbs.length) { dialogue('Scénario incomplet', 'Ce scénario ne peut pas être joué :\n' + pbs.map(function (x) { return '• ' + x.message; }).join('\n'), [{ texte: 'Fermer' }]); return; }
    jouer();
  }
  function demarrerLecture() {
    var v = PARAMS.get('jouer') || '';
    var echec = function (msg) { dialogue('Impossible d’ouvrir le scénario', msg + '\n\nVous pouvez ouvrir un fichier de scénario (.zip) reçu de votre enseignant.', [{ texte: 'Ouvrir un fichier', action: function () { $('#f-ouvrir').click(); } }]); };
    if (v.indexOf('biblio:') === 0) {
      fetch('./bibliotheque-360/' + encodeURIComponent(v.slice(7))).then(function (r) { if (!r.ok) throw new Error('Ce scénario n’est plus dans la bibliothèque.'); return r.arrayBuffer(); })
        .then(function (buf) { lancerLecture(chargerEnMemoire(new Uint8Array(buf))); }).catch(function (err) { echec(err.message); });
    } else if (v) {
      chargerListe();
      var e = mes.liste.filter(function (x) { return x.id === v; })[0];
      if (!e) { echec('Ce scénario n’est pas enregistré dans ce navigateur.'); return; }
      bdTout().then(function (lignes) {
        (lignes || []).forEach(function (l) { medias[l.id] = { blob: l.blob, url: URL.createObjectURL(l.blob) }; });
        lancerLecture(e.sc);
      });
    } else echec('Aucun scénario indiqué.');
  }

  function rendreOutils() {
    var o = $('#outils'), a = $('#astuce');
    vider(o);
    if (etat.mode !== 'edit') { a.hidden = true; return; }
    a.hidden = false;
    Object.keys(NOMS_OUTILS).forEach(function (t) {
      o.appendChild(h('button', { type: 'button', 'class': etat.outil === t ? 'actif' : '', text: NOMS_OUTILS[t], onclick: function () { etat.outil = etat.outil === t ? null : t; rendreOutils(); } }));
    });
    if (etat.outil) a.textContent = etat.outil === 'deplacer' ? 'Cliquez dans l’image pour déplacer le point sélectionné.' : 'Cliquez dans l’image pour placer : ' + NOMS_OUTILS[etat.outil];
    else a.textContent = 'Glissez pour regarder autour. Choisissez un outil, puis cliquez dans l’image pour placer un point.';
  }
  function optionsScenes(selection, vide) {
    var opts = [h('option', { value: '', text: vide })];
    etat.sc.scenes.forEach(function (s) { opts.push(h('option', { value: s.id, text: s.nom, selected: s.id === selection })); });
    var sel = h('select', {}, opts);
    sel.value = selection || '';
    return sel;
  }
  function rendreGauche() {
    var g = $('#gauche');
    vider(g);
    g.appendChild(h('h2', { text: 'Scènes' }));
    var ul = h('ul', { 'class': 'liste-scenes' });
    etat.sc.scenes.forEach(function (s) {
      var etiq = [s.nom];
      var b = h('button', { type: 'button', 'class': s.id === etat.sceneId ? 'courante' : '', onclick: function () { etat.sceneId = s.id; etat.pointId = null; etat.outil = null; rafraichir(); } }, [
        etiq[0],
        s.id === etat.sc.depart ? h('span', { 'class': 'pastille', text: 'départ' }) : null,
        s.fin ? h('span', { 'class': 'pastille', text: 'fin' }) : null
      ]);
      ul.appendChild(h('li', {}, [b]));
    });
    g.appendChild(ul);
    g.appendChild(h('div', { 'class': 'ligne', style: 'margin-top:8px' }, [
      h('button', { type: 'button', 'class': 'principal', text: '+ Ajouter une scène', onclick: ajouterScene })
    ]));
    var s = sceneActive();
    if (s) {
      g.appendChild(h('div', { 'class': 'carte' }, [
        h('label', { text: 'Nom de la scène', style: 'margin-top:0' }),
        h('input', { type: 'text', value: s.nom, onchange: function (e) { s.nom = e.target.value || 'Scène'; sauver(); rafraichir(); } }),
        h('label', { text: 'Type de média' }),
        (function () {
          var sel = h('select', { onchange: function (e) { s.mediaType = e.target.value; sauver(); rafraichir(); } },
            Object.keys(C.TYPES_MEDIA).map(function (k) { return h('option', { value: k, text: C.TYPES_MEDIA[k].libelle }); }));
          sel.value = s.mediaType;
          return sel;
        })(),
        h('label', { text: s.media ? 'Média : ' + s.media.nom : 'Média (aucun)' }),
        h('input', { type: 'file', accept: 'image/*,video/*', onchange: function (e) { choisirMedia(s, e.target.files[0]); } }),
        h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: s.id === etat.sc.depart, onchange: function () { etat.sc.depart = s.id; sauver(); rafraichir(); } }), 'Scène de départ']),
        h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: s.fin, onchange: function (e) { s.fin = e.target.checked; sauver(); rafraichir(); } }), 'Scène de fin (affiche le résultat)']),
        h('button', { type: 'button', 'class': 'danger', text: 'Supprimer la scène', onclick: function () {
          if (!confirm('Supprimer la scène « ' + s.nom + ' » ?')) return;
          C.supprimerScene(etat.sc, s.id);
          mediasInutilises();
          etat.sceneId = etat.sc.scenes.length ? etat.sc.scenes[0].id : null;
          etat.pointId = null;
          sauver();
          rafraichir();
        } })
      ]));
    }
    var pbs = C.valider(etat.sc);
    var bloc = h('div', { 'class': 'carte' }, [h('h2', { text: 'Vérification' })]);
    if (!pbs.length) bloc.appendChild(h('div', { 'class': 'ok', text: '✔ Aucun problème détecté' }));
    pbs.forEach(function (x) {
      bloc.appendChild(h('div', { 'class': 'pb' + (x.niveau === 'avert' ? ' avert' : ''), text: (x.niveau === 'erreur' ? '✘ ' : '⚠ ') + x.message, onclick: function () { if (x.sceneId) { etat.sceneId = x.sceneId; etat.pointId = null; rafraichir(); } } }));
    });
    g.appendChild(bloc);
  }
  function rendreDroite() {
    var d = $('#droite');
    vider(d);
    var s = sceneActive(), p = pointActif();
    if (!s) { d.appendChild(h('p', { 'class': 'doux', text: 'Ajoutez une scène pour commencer.' })); return; }
    d.appendChild(h('h2', { text: 'Points de « ' + s.nom + ' »' }));
    if (!s.points.length) d.appendChild(h('p', { 'class': 'doux', text: 'Aucun point. Choisissez un outil au-dessus de l’image, puis cliquez dans l’image.' }));
    var ul = h('ul', { 'class': 'liste-scenes' });
    s.points.forEach(function (q) {
      ul.appendChild(h('li', {}, [h('button', { type: 'button', 'class': q.id === etat.pointId ? 'courante' : '', text: NOMS_OUTILS[q.type].split(' ')[0] + ' ' + (q.libelle || '(sans nom)'), onclick: function () { etat.pointId = q.id; etat.outil = null; rafraichir(); } })]));
    });
    d.appendChild(ul);
    if (!p) return;
    var carte = h('div', { 'class': 'carte' });
    carte.appendChild(h('div', { 'class': 'doux', text: C.TYPES_POINT[p.type] }));
    carte.appendChild(h('label', { text: 'Nom affiché' }));
    carte.appendChild(h('input', { type: 'text', value: p.libelle, onchange: function (e) { p.libelle = e.target.value; sauver(); rafraichir(); } }));
    if (p.type === 'navigation') {
      carte.appendChild(h('label', { text: 'Mène à la scène' }));
      var sel = optionsScenes(p.cible, '— choisir —');
      sel.addEventListener('change', function (e) { p.cible = e.target.value || null; sauver(); rafraichir(); });
      carte.appendChild(sel);
      carte.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: p.verrou, onchange: function (e) { p.verrou = e.target.checked; sauver(); } }), 'Verrouillé tant que les objets requis ne sont pas trouvés']));
    } else if (p.type === 'objet') {
      carte.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: p.requis, onchange: function (e) { p.requis = e.target.checked; sauver(); rafraichir(); } }), 'Objet requis (compté dans la scène)']));
      carte.appendChild(h('label', { text: 'Message quand l’élève le trouve' }));
      carte.appendChild(h('input', { type: 'text', value: p.texte, onchange: function (e) { p.texte = e.target.value; sauver(); } }));
    } else if (p.type === 'info') {
      carte.appendChild(h('label', { text: 'Texte affiché' }));
      carte.appendChild(h('textarea', { value: p.texte, onchange: function (e) { p.texte = e.target.value; sauver(); } }));
    } else if (p.type === 'question') {
      carte.appendChild(h('label', { text: 'Énoncé de la question' }));
      carte.appendChild(h('textarea', { value: p.texte, onchange: function (e) { p.texte = e.target.value; sauver(); rafraichir(); } }));
      p.choix.forEach(function (c, i) {
        var sc = optionsScenes(c.cible, 'Rester dans cette scène');
        sc.addEventListener('change', function (e) { c.cible = e.target.value || null; sauver(); rafraichir(); });
        carte.appendChild(h('div', { 'class': 'carte' }, [
          h('div', { 'class': 'ligne' }, [
            h('input', { type: 'text', value: c.texte, 'aria-label': 'Choix ' + (i + 1), onchange: function (e) { c.texte = e.target.value; sauver(); rafraichir(); } }),
            h('button', { type: 'button', 'class': 'danger', text: '✕', title: 'Supprimer ce choix', onclick: function () { p.choix.splice(i, 1); sauver(); rafraichir(); } })
          ]),
          h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: c.correct, onchange: function (e) { c.correct = e.target.checked; sauver(); rafraichir(); } }), 'Bonne réponse']),
          h('label', { text: 'Si l’élève choisit ceci, aller à…' }),
          sc,
          h('label', { text: 'Rétroaction' }),
          h('input', { type: 'text', value: c.retro, placeholder: 'Ex. : Exact, on se lave d’abord les mains.', onchange: function (e) { c.retro = e.target.value; sauver(); } })
        ]));
      });
      carte.appendChild(h('button', { type: 'button', text: '+ Ajouter un choix', onclick: function () { p.choix.push(C.nouveauChoix('Nouveau choix', false)); sauver(); rafraichir(); } }));
    }
    carte.appendChild(h('div', { 'class': 'ligne', style: 'margin-top:10px' }, [
      h('button', { type: 'button', 'class': etat.outil === 'deplacer' ? 'actif' : '', text: 'Déplacer', onclick: function () { etat.outil = etat.outil === 'deplacer' ? null : 'deplacer'; rendreOutils(); rendreDroite(); } }),
      h('button', { type: 'button', 'class': 'danger', text: 'Supprimer', onclick: function () { s.points = s.points.filter(function (q) { return q.id !== p.id; }); etat.pointId = null; sauver(); rafraichir(); } })
    ]));
    d.appendChild(carte);
  }
  function afficherProblemes(pbs, bloquant) {
    var z = $('#problemes');
    vider(z);
    z.appendChild(h('div', {}, [
      h('h2', { text: bloquant ? 'Impossible de jouer pour l’instant' : 'Vérification' }),
      h('p', { 'class': 'doux', text: 'Corrigez les erreurs (✘) pour lancer le scénario.' })
    ].concat(pbs.map(function (x) { return h('div', { 'class': 'pb' + (x.niveau === 'avert' ? ' avert' : ''), text: (x.niveau === 'erreur' ? '✘ ' : '⚠ ') + x.message }); }),
    [h('div', { 'class': 'ligne', style: 'margin-top:12px' }, [
      h('button', { type: 'button', text: 'Fermer', onclick: function () { z.hidden = true; } }),
      bloquant && !pbs.some(function (x) { return x.niveau === 'erreur'; }) ? h('button', { type: 'button', 'class': 'principal', text: 'Jouer quand même', onclick: function () { z.hidden = true; jouer(); } }) : null
    ])])));
    z.hidden = false;
  }

  /* ---------- Médias ---------- */
  function ajouterScene() {
    var s = C.nouvelleScene('Scène ' + (etat.sc.scenes.length + 1));
    etat.sc.scenes.push(s);
    if (!etat.sc.depart) etat.sc.depart = s.id;
    etat.sceneId = s.id;
    etat.pointId = null;
    sauver();
    rafraichir();
  }
  function choisirMedia(scene, fichier) {
    if (!fichier) return;
    var video_ = /^video\//.test(fichier.type), image = /^image\//.test(fichier.type);
    if (!video_ && !image) { message('Ce fichier n’est ni une image ni une vidéo.'); return; }
    var sphere = C.TYPES_MEDIA[scene.mediaType].sphere;
    scene.mediaType = video_ ? (sphere ? 'video360' : 'video') : (sphere ? 'photo360' : 'photo');
    var ancien = scene.media && scene.media.id;
    var id = 'm' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
    enregistrerMedia(id, fichier).then(function () {
      scene.media = { id: id, nom: fichier.name, mime: fichier.type };
      if (ancien) mediasInutilises();
      sauver();
      rafraichir();
    });
  }

  /* ---------- Exemple : panoramas générés (aucune image à fournir) ---------- */
  function panorama(titre, c1, c2) {
    return new Promise(function (ok) {
      var cv = document.createElement('canvas');
      cv.width = 2048; cv.height = 1024;
      var g = cv.getContext('2d');
      var gr = g.createLinearGradient(0, 0, 0, 1024);
      gr.addColorStop(0, c1); gr.addColorStop(1, c2);
      g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2;
      for (var x = 0; x <= 2048; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
      for (var y = 0; y <= 1024; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(2048, y); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.85)'; g.font = 'bold 110px sans-serif'; g.textAlign = 'center';
      // le regard initial (yaw 0) tombe à x = 1536 ; on répète le titre autour pour se repérer
      [0, 512, 1024, 1536, 2048].forEach(function (px, i) { g.font = 'bold 90px sans-serif'; g.fillText(titre, px, 520); g.font = '40px sans-serif'; g.fillText(['à droite', 'derrière', 'à gauche', 'devant', 'à droite'][i], px, 590); });
      cv.toBlob(ok, 'image/png');
    });
  }
  function chargerExemple() {
    Promise.all([
      panorama('ACCUEIL', '#2b5876', '#4e4376'),
      panorama('CHAMBRE', '#355c3a', '#1b2b1e'),
      panorama('REPRISE', '#7a4a1e', '#3a2410'),
      panorama('BRAVO', '#1e6a6a', '#0d2f3a')
    ]).then(function (imgs) {
      var A = C.nouvelleScene('Accueil'), B = C.nouvelleScene('Chambre du patient'), R = C.nouvelleScene('Reprise'), F = C.nouvelleScene('Fin');
      [[A, 0], [B, 1], [R, 2], [F, 3]].forEach(function (x) {
        var id = 'mex' + x[1] + Date.now().toString(36);
        enregistrerMedia(id, imgs[x[1]]);
        x[0].media = { id: id, nom: 'exemple-' + x[1] + '.png', mime: 'image/png' };
      });
      F.fin = true;
      var gants = C.nouveauPoint('objet', 40, -10); gants.libelle = 'Gants'; gants.texte = 'Tu as trouvé les gants.';
      var info = C.nouveauPoint('info', -35, 5); info.libelle = 'Consigne'; info.texte = 'Trouve les gants, puis entre dans la chambre.';
      var porte = C.nouveauPoint('navigation', 0, 0); porte.libelle = 'Chambre'; porte.cible = B.id; porte.verrou = true;
      A.points.push(gants, info, porte);
      var q = C.nouveauPoint('question', 0, 5); q.libelle = 'Le patient vous regarde';
      q.texte = 'Que faites-vous en premier en entrant dans la chambre ?';
      q.choix = [
        { texte: 'Je me présente et je me lave les mains', correct: true, cible: F.id, retro: 'Exact : présentation et hygiène des mains d’abord.' },
        { texte: 'Je prends tout de suite sa tension', correct: false, cible: R.id, retro: 'Pas encore : il faut d’abord se présenter et se laver les mains.' }
      ];
      B.points.push(q);
      var retour = C.nouveauPoint('navigation', 0, 0); retour.libelle = 'Retour à la chambre'; retour.cible = B.id;
      var rappel = C.nouveauPoint('info', 50, 0); rappel.libelle = 'Rappel'; rappel.texte = 'On se présente et on se lave les mains avant tout geste.';
      R.points.push(retour, rappel);
      ajouterEntree({ version: 1, titre: 'Exemple : entrer dans la chambre', programme: PROGRAMMES[0], depart: A.id, scenes: [A, B, R, F] });
      message('Exemple ajouté à « Mes scénarios ».');
    });
  }

  /* ---------- Export / import (.zip : scenario.json ou scenarios.json + media/) ---------- */
  function extension(m) {
    var ext = (m.nom.match(/\.([A-Za-z0-9]{1,5})$/) || [])[1];
    return ext ? ext.toLowerCase() : 'bin';
  }
  function nomFichier(texte) {
    return (texte || 'scenario').replace(/[^A-Za-z0-9À-ÿ _.-]/g, '').trim().replace(/\s+/g, '-') || 'scenario';
  }
  function telecharger(nom, blob) {
    var a = h('a', { href: URL.createObjectURL(blob), download: nom });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  /* Médias (sans doublon) de plusieurs scénarios, lus en octets pour le ZIP. */
  function fichiersMedias(scs) {
    var vus = {}, promesses = [], manquants = 0;
    scs.forEach(function (sc) {
      sc.scenes.forEach(function (s) {
        var m = s.media;
        if (!m || vus[m.id]) return;
        vus[m.id] = true;
        if (!medias[m.id]) { manquants++; return; }
        promesses.push(medias[m.id].blob.arrayBuffer().then(function (buf) {
          return { nom: 'media/' + m.id + '.' + extension(m), donnees: new Uint8Array(buf) };
        }));
      });
    });
    return Promise.all(promesses).then(function (f) { return { fichiers: f, manquants: manquants }; });
  }
  function zipDe(scs, plusieurs) {
    return fichiersMedias(scs).then(function (r) {
      var json = plusieurs ? { version: 1, scenarios: scs } : scs[0];
      r.fichiers.unshift({ nom: plusieurs ? 'scenarios.json' : 'scenario.json', donnees: C.versOctets(JSON.stringify(json, null, 2)) });
      if (r.manquants) message(r.manquants + ' média(s) introuvable(s) dans ce navigateur : ils ne sont pas dans le fichier.');
      return new Blob([C.zipCreer(r.fichiers)], { type: 'application/zip' });
    });
  }
  function exporterScenario(sc) {
    return zipDe([sc], false).then(function (blob) { telecharger(nomFichier(sc.titre) + '.zip', blob); return blob; });
  }
  function exporter() { exporterScenario(etat.sc); }
  function toutExporter() {
    if (!mes.liste.length) return;
    var jour = new Date().toISOString().slice(0, 10);
    zipDe(mes.liste.map(function (e) { return e.sc; }), true).then(function (blob) { telecharger('scenarios-360-' + jour + '.zip', blob); });
  }
  /* Ajoute à « Mes scénarios » les scénarios d'une archive ; renvoie le nombre ajouté. */
  function importerOctets(oct) {
    var entrees = C.zipLire(oct);
    var un = entrees.filter(function (e) { return e.nom === 'scenario.json'; })[0];
    var plusieurs = entrees.filter(function (e) { return e.nom === 'scenarios.json'; })[0];
    if (!un && !plusieurs) throw new Error('Cette archive ne contient pas de scénario 360°.');
    var bruts = un ? [JSON.parse(C.versTexte(un.donnees))] : (JSON.parse(C.versTexte(plusieurs.donnees)).scenarios || []);
    var scs = bruts.map(function (b) { return C.normaliser(b); });
    var attente = [];
    scs.forEach(function (sc) {
      sc.scenes.forEach(function (s) {
        if (!s.media) return;
        if (medias[s.media.id]) return; // déjà présent (même scénario copié deux fois)
        var e = entrees.filter(function (x) { return x.nom.indexOf('media/' + s.media.id + '.') === 0; })[0];
        if (e) attente.push(enregistrerMedia(s.media.id, new Blob([e.donnees], { type: s.media.mime || '' })));
        else s.media = null;
      });
    });
    return Promise.all(attente).then(function () {
      scs.forEach(function (sc, i) { ajouterEntree(sc, i < scs.length - 1); });
      return scs.length;
    });
  }
  function importer(fichier) {
    if (!fichier) return;
    fichier.arrayBuffer().then(function (buf) { return importerOctets(new Uint8Array(buf)); })
      .then(function (n) { fermerFenetre(); message(n > 1 ? n + ' scénarios ajoutés à « Mes scénarios ».' : 'Scénario ajouté à « Mes scénarios ».'); })
      .catch(function (err) { message(err.message); });
  }

  /* ---------- Mes scénarios ---------- */
  function ajouterEntree(sc, sansOuvrir) {
    var e = { id: genIdScenario(), modifie: Date.now(), sc: sc };
    mes.liste.push(e);
    if (!sansOuvrir) ouvrirScenario(e.id); else ecrireListe();
    return e;
  }
  function ouvrirScenario(id) {
    var e = mes.liste.filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    if (etat.mode === 'play') editer();
    mes.courant = e.id;
    etat.sc = e.sc;
    if (!LECTURE) choisirFiltre(programmeDe(e.sc));
    etat.sceneId = C.trouverScene(e.sc, e.sc.depart) ? e.sc.depart : (e.sc.scenes[0] ? e.sc.scenes[0].id : null);
    etat.pointId = null; etat.outil = null; etat.cleSupport = null;
    $('#titre').value = e.sc.titre;
    if (!e.sc.scenes.length) ajouterScene(); else { ecrireListe(); rafraichir(); }
    majBoutonMes();
  }
  function nouveau() {
    ajouterEntree(C.nouveauScenario(filtre === 'Autre programme' ? '' : filtre));
    fermerFenetre();
  }
  function dupliquer(e) {
    var copie = C.normaliser(JSON.parse(JSON.stringify(e.sc)));
    copie.titre = e.sc.titre + ' (copie)';
    ajouterEntree(copie, true);
    afficherMes();
  }
  function supprimer(e) {
    if (!confirm('Supprimer « ' + e.sc.titre + ' » de ce navigateur ? Exportez-le d’abord si vous voulez le garder.')) return;
    mes.liste = mes.liste.filter(function (x) { return x.id !== e.id; });
    mediasInutilises();
    if (mes.courant === e.id) {
      if (mes.liste.length) ouvrirScenario(plusRecente().id); else ajouterEntree(C.nouveauScenario(filtre === 'Autre programme' ? '' : filtre));
    } else ecrireListe();
    majBoutonMes();
    afficherMes();
  }
  function majBoutonMes() { rendreScenarios(); }
  function dateCourte(t) {
    try { return new Date(t).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; }
  }
  function fermerFenetre() { var f = $('#fenetre'); f.hidden = true; vider(f); }
  function fenetre(titre, contenu, pied) {
    var f = $('#fenetre');
    vider(f);
    f.appendChild(h('div', {}, [h('h2', { text: titre })].concat(contenu, [h('div', { 'class': 'ligne pied' }, pied)])));
    f.hidden = false;
  }
  function afficherMes() {
    var lignes = mes.liste.slice().sort(function (a, b) { return b.modifie - a.modifie; }).map(function (e) {
      var courant = e.id === mes.courant;
      return h('div', { 'class': 'carte rangee' + (courant ? ' courante' : '') }, [
        h('div', { 'class': 'infos' }, [
          h('strong', { text: e.sc.titre || 'Sans titre' }),
          h('div', { 'class': 'doux', text: e.sc.scenes.length + (e.sc.scenes.length > 1 ? ' scènes' : ' scène') + ' · modifié le ' + dateCourte(e.modifie) })
        ]),
        h('div', { 'class': 'ligne' }, [
          courant ? h('span', { 'class': 'pastille', text: 'ouvert' }) : h('button', { type: 'button', 'class': 'principal', text: 'Ouvrir', onclick: function () { ouvrirScenario(e.id); fermerFenetre(); } }),
          h('button', { type: 'button', text: 'Dupliquer', onclick: function () { dupliquer(e); } }),
          h('button', { type: 'button', text: 'Exporter', onclick: function () { exporterScenario(e.sc); } }),
          h('button', { type: 'button', 'class': 'danger', text: 'Supprimer', onclick: function () { supprimer(e); } })
        ])
      ]);
    });
    fenetre('Mes scénarios 360°', [
      h('p', { 'class': 'doux', text: 'Vos scénarios sont enregistrés dans ce navigateur, sur cet appareil. Pour les garder ou les donner à un collègue, exportez-les (.zip).' })
    ].concat(lignes), [
      h('button', { type: 'button', 'class': 'principal', text: '+ Nouveau scénario', onclick: nouveau }),
      h('button', { type: 'button', text: 'Ouvrir un fichier (.zip)', onclick: function () { $('#f-ouvrir').click(); } }),
      h('button', { type: 'button', text: 'Tout exporter', onclick: toutExporter }),
      h('button', { type: 'button', text: 'Ajouter l’exemple', onclick: function () { fermerFenetre(); chargerExemple(); } }),
      h('span', { 'class': 'espace' }),
      h('button', { type: 'button', text: 'Fermer', onclick: fermerFenetre })
    ]);
  }

  /* ---------- Bibliothèque partagée (bibliotheque-360/ publiée avec le site) ---------- */
  var COURRIEL_BIBLIO = 'jean-francois.meunier@recit.gouv.qc.ca';
  function taille(o) { return o > 1048576 ? (o / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(o / 1024)) + ' Ko'; }
  function afficherBibliotheque() {
    fenetre('Bibliothèque partagée', [h('p', { 'class': 'doux', text: 'Chargement…' })], [h('button', { type: 'button', text: 'Fermer', onclick: fermerFenetre })]);
    fetch('./bibliotheque-360/index.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (liste) {
      liste.sort(function (a, b) { return ((a.programme || 'Autre programme') === filtre ? 0 : 1) - ((b.programme || 'Autre programme') === filtre ? 0 : 1) || String(a.titre).localeCompare(b.titre, 'fr'); });
      var cartes = liste.map(function (x) {
        return h('div', { 'class': 'carte rangee' }, [
          h('div', { 'class': 'infos' }, [
            h('strong', { text: x.titre }),
            h('div', { 'class': 'doux', text: (x.programme || 'Autre programme') + ' · ' + x.scenes + (x.scenes > 1 ? ' scènes' : ' scène') + ' · ' + taille(x.taille) })
          ]),
          h('button', { type: 'button', text: '🔗 Lien pour les élèves', title: 'Copier l’adresse à donner aux élèves : le scénario s’ouvre directement en mode élève, sur n’importe quel appareil', onclick: function () {
            var url = lienEleves(x.fichier);
            (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { message('Lien copié : collez-le dans Teams, Moodle ou un courriel.'); })
              .catch(function () { window.prompt('Lien à donner aux élèves :', url); });
          } }),
          h('button', { type: 'button', 'class': 'principal', text: 'Copier dans mes scénarios', onclick: function (ev) {
            var b = ev.target; b.disabled = true; b.textContent = 'Téléchargement…';
            fetch('./bibliotheque-360/' + encodeURIComponent(x.fichier)).then(function (r) { if (!r.ok) throw new Error('Fichier introuvable dans la bibliothèque.'); return r.arrayBuffer(); })
              .then(function (buf) { return importerOctets(new Uint8Array(buf)); })
              .then(function () { fermerFenetre(); message('« ' + x.titre + ' » est copié dans « Mes scénarios ». Vous pouvez le modifier.'); })
              .catch(function (err) { b.disabled = false; b.textContent = 'Copier dans mes scénarios'; message(err.message); });
          } })
        ]);
      });
      fenetre('Bibliothèque partagée', [
        h('p', { 'class': 'doux', text: 'Scénarios 360° partagés entre les enseignants. Copiez-en un pour l’adapter : votre copie est à vous, l’original ne change pas. Le « Lien pour les élèves » ouvre le scénario en mode élève, sur n’importe quel appareil.' })
      ].concat(cartes.length ? cartes : [h('p', { text: 'La bibliothèque est vide pour l’instant. Proposez le premier scénario !' })]), [
        h('button', { type: 'button', text: '📤 Proposer le scénario ouvert', onclick: proposer }),
        h('span', { 'class': 'espace' }),
        h('button', { type: 'button', text: 'Fermer', onclick: fermerFenetre })
      ]);
    });
  }
  function proposer() {
    var pbs = C.valider(etat.sc);
    if (pbs.some(function (x) { return x.niveau === 'erreur'; })) { afficherProblemes(pbs, false); return; }
    var sc = etat.sc;
    exporterScenario(sc).then(function (blob) {
      var nom = nomFichier(sc.titre) + '.zip';
      var sujet = 'SimFP VR · Proposition pour la bibliothèque 360° : ' + sc.titre;
      var corps = 'Bonjour,\n\nJe propose le scénario 360° « ' + sc.titre + ' » pour la bibliothèque partagée de SimFP VR.\n\nLe fichier « ' + nom + ' » (' + taille(blob.size) + ') vient d’être téléchargé : il est joint à ce courriel.\n\nMerci !';
      if (blob.size > 20 * 1048576) message('Le fichier fait ' + taille(blob.size) + ' : trop lourd pour un courriel. Partagez-le par OneDrive ou Google Drive et mettez le lien dans le courriel.');
      else message('Fichier téléchargé et courriel préparé : joignez le fichier avant d’envoyer.');
      window.location.href = 'mailto:' + COURRIEL_BIBLIO + '?subject=' + encodeURIComponent(sujet) + '&body=' + encodeURIComponent(corps);
    });
  }

  /* ---------- Démarrage ---------- */
  function demarrer() {
    monde = $('#monde'); panneau3d = $('#panneau3d'); video = $('#video-cache');
    if (LECTURE) document.body.dataset.lecture = '1';
    var scene = $('a-scene');
    scene.addEventListener('enter-vr', function () { $('#gaze').setAttribute('visible', 'true'); });
    scene.addEventListener('exit-vr', function () { $('#gaze').setAttribute('visible', 'false'); vider(panneau3d); });
    // distingue un glissement (regarder autour) d'un vrai clic
    var dx = 0, dy = 0;
    window.addEventListener('pointerdown', function (e) { dx = e.clientX; dy = e.clientY; etat.glisse = false; }, true);
    window.addEventListener('pointerup', function (e) { etat.glisse = Math.abs(e.clientX - dx) + Math.abs(e.clientY - dy) > 6; }, true);
    $('#titre').addEventListener('change', function (e) { etat.sc.titre = e.target.value || 'Mon scénario'; sauver(); });
    $('#b-importer').addEventListener('click', function () { $('#f-ouvrir').click(); });
    $('#b-nouveau').addEventListener('click', nouveau);
    $('#b-jouer').addEventListener('click', jouer);
    $('#b-editer').addEventListener('click', editer);
    $('#b-export').addEventListener('click', exporter);
    $('#b-web').addEventListener('click', ouvrirPageWeb);
    $('#b-recommencer').addEventListener('click', function () { if (etat.session) { etat.session = C.creerSession(etat.sc); apresDeplacement(); } });
    $('#f-ouvrir').addEventListener('change', function (e) {
      var f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      if (LECTURE) f.arrayBuffer().then(function (buf) { fermerDialogue(); lancerLecture(chargerEnMemoire(new Uint8Array(buf))); }).catch(function (err) { message(err.message); });
      else importer(f);
    });
    $('#fenetre').addEventListener('click', function (e) { if (e.target.id === 'fenetre') fermerFenetre(); });

    if (LECTURE) { demarrerLecture(); return; }
    chargerListe();
    bdTout().then(function (lignes) {
      (lignes || []).forEach(function (l) { medias[l.id] = { blob: l.blob, url: URL.createObjectURL(l.blob) }; });
      var dansFiltre = mes.liste.filter(function (e) { return programmeDe(e.sc) === filtre; }).sort(function (a, b) { return b.modifie - a.modifie; })[0];
      var courant = entreeCourante();
      if (courant && programmeDe(courant.sc) === filtre) ouvrirScenario(courant.id);
      else if (dansFiltre) ouvrirScenario(dansFiltre.id);
      else if (courant) ouvrirScenario(courant.id);
      else ajouterEntree(C.nouveauScenario(filtre === 'Autre programme' ? '' : filtre));
      mediasInutilises();
    });
  }
  // API minimale pour les tests automatisés
  window.SimFPScenarios = { etat: etat, mes: mes, ouvrirScenario: ouvrirScenario, importerOctets: importerOctets, zipDe: zipDe, afficherBibliotheque: afficherBibliotheque, jouer: jouer, editer: editer, rafraichir: rafraichir, chargerExemple: chargerExemple, clicPointJeu: clicPointJeu, poserQuestion: poserQuestion };

  var sc = document.querySelector('a-scene');
  if (sc.hasLoaded) demarrer(); else sc.addEventListener('loaded', demarrer);
})();
