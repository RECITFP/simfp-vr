/* SimFP VR · Scénarios — logique pure (sans DOM), testable dans Node.
 * Modèle : un scénario = des scènes (photo/vidéo 360 ou plate) contenant des points
 * interactifs : passage, objet à trouver, information, question à embranchements. */
(function (racine, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else racine.ScenariosCore = fabrique();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TYPES_MEDIA = {
    photo360: { libelle: 'Photo 360°', video: false, sphere: true },
    video360: { libelle: 'Vidéo 360°', video: true, sphere: true },
    photo: { libelle: 'Photo (plate)', video: false, sphere: false },
    video: { libelle: 'Vidéo (plate)', video: true, sphere: false }
  };
  var TYPES_POINT = {
    navigation: 'Passage vers une autre scène',
    objet: 'Objet à trouver',
    info: 'Information',
    question: 'Question',
    personnage: 'Personnage (dialogue)'
  };

  function genId(prefixe) {
    return prefixe + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  }
  function arrondi(n) { return Math.round(n * 10) / 10; }

  /* ---------- Modèle ---------- */
  function nouveauScenario(programme) {
    return { version: 1, titre: 'Mon scénario', programme: programme || '', description: '', depart: null, scenes: [] };
  }
  function nouvelleScene(nom) {
    return { id: genId('s'), nom: nom || 'Nouvelle scène', mediaType: 'photo360', media: null, audio: null, audioBoucle: false, videoBoucle: true, apresVideo: null, fin: false, points: [] };
  }
  function nouveauChoix(texte, correct) {
    return { texte: texte, correct: !!correct, cible: null, retro: '' };
  }
  function nouveauPoint(type, yaw, pitch) {
    var p = { id: genId('p'), type: type, libelle: '', yaw: arrondi(yaw || 0), pitch: arrondi(pitch || 0) };
    if (type === 'navigation') { p.libelle = 'Aller à…'; p.cible = null; p.verrou = false; }
    else if (type === 'objet') { p.libelle = 'Objet'; p.requis = true; p.texte = ''; }
    else if (type === 'info') { p.libelle = 'Information'; p.texte = ''; }
    else if (type === 'question') {
      p.libelle = 'Question'; p.texte = '';
      p.choix = [nouveauChoix('Réponse A', true), nouveauChoix('Réponse B', false)];
    } else if (type === 'personnage') {
      p.libelle = 'Personnage'; p.nom = ''; p.voix = true; p.micro = false;
      var r1 = nouvelleReplique('Bonjour… je ne sais pas trop par où commencer.'), r2 = nouvelleReplique('Merci, c’est gentil de prendre le temps.');
      r1.reponses = [nouvelleReponse('Prenez votre temps. Qu’est-ce qui vous amène aujourd’hui?', true, r2.id), nouvelleReponse('Je suis pressé, allez droit au but.', false, '=')];
      r1.reponses[1].retro = 'Commence par mettre la personne à l’aise et pose une question ouverte.';
      r2.reponses = [nouvelleReponse('Je vous écoute.', true, null)];
      p.repliques = [r1, r2];
    } else throw new Error('Type de point inconnu : ' + type);
    return p;
  }
  /* Personnage : des répliques ; chaque réponse de l'élève mène à une autre réplique (suite = id),
   * fait réessayer la même réplique (suite = '=') ou termine la conversation (suite = null, puis cible facultative). */
  function nouvelleReplique(texte) { return { id: genId('r'), texte: texte || '', audio: null, reponses: [] }; }
  function nouvelleReponse(texte, correct, suite) { return { texte: texte || '', correct: !!correct, retro: '', suite: suite === undefined ? null : suite, cible: null }; }
  function trouverReplique(p, id) {
    var l = (p && p.repliques) || [];
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }
  function trouverScene(sc, id) {
    for (var i = 0; i < sc.scenes.length; i++) if (sc.scenes[i].id === id) return sc.scenes[i];
    return null;
  }
  function trouverPoint(scene, id) {
    for (var i = 0; i < scene.points.length; i++) if (scene.points[i].id === id) return scene.points[i];
    return null;
  }
  /* Retire une scène et nettoie toutes les références qui y menaient. */
  function supprimerScene(sc, id) {
    sc.scenes = sc.scenes.filter(function (s) { return s.id !== id; });
    if (sc.depart === id) sc.depart = sc.scenes.length ? sc.scenes[0].id : null;
    sc.scenes.forEach(function (s) {
      s.points.forEach(function (p) {
        if (p.cible === id) p.cible = null;
        (p.choix || []).forEach(function (c) { if (c.cible === id) c.cible = null; });
        (p.repliques || []).forEach(function (r) { r.reponses.forEach(function (c) { if (c.cible === id) c.cible = null; }); });
      });
    });
  }
  /* Rend sûr un scénario lu depuis un fichier ou le stockage local. */
  function refMedia(m) { return m && m.id ? { id: String(m.id), nom: String(m.nom || ''), mime: String(m.mime || '') } : null; }
  /* Tous les endroits qui pointent vers un fichier (image, vidéo, son) : [objet, clé]. */
  function porteursMedias(sc) {
    var r = [];
    sc.scenes.forEach(function (s) {
      r.push([s, 'media'], [s, 'audio']);
      s.points.forEach(function (p) { r.push([p, 'audio']); (p.repliques || []).forEach(function (q) { r.push([q, 'audio']); }); });
    });
    return r.filter(function (x) { return x[0][x[1]]; });
  }
  /* Temps en secondes (nombre ≥ 0) ou null. Accepte aussi « 1:23 ». */
  function temps(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'string' && v.indexOf(':') >= 0) {
      var parts = v.split(':').map(Number);
      if (parts.some(isNaN)) return null;
      v = parts.reduce(function (t, x) { return t * 60 + x; }, 0);
    }
    v = Number(v);
    return isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : null;
  }
  function texteTemps(t) {
    if (t == null) return '';
    var m = Math.floor(t / 60), sec = t - m * 60;
    return m + ':' + (sec < 10 ? '0' : '') + (Math.round(sec * 10) / 10);
  }
  /* Un point minuté n’est visible qu’entre son début et sa fin (temps de la vidéo). */
  function visibleA(p, t) {
    if (p.debut == null && p.fin == null) return true;
    if (t == null) return true;
    return t >= (p.debut || 0) && (p.fin == null || t < p.fin);
  }
  /* ---------- Langues : le français est l'original, l'enseignant ajoute des traductions ---------- */
  var LANGUES = { fr: 'Français', en: 'English', es: 'Español' };
  var CHAMPS_TRADUITS = { scenario: ['titre', 'description'], scene: ['nom'], point: ['libelle', 'texte', 'nom'], choix: ['texte', 'retro'], replique: ['texte'] };
  function i18nPropre(brut, champs) {
    if (!brut || typeof brut !== 'object') return null;
    var r = {};
    Object.keys(LANGUES).forEach(function (lg) {
      if (lg === 'fr' || !brut[lg] || typeof brut[lg] !== 'object') return;
      champs.forEach(function (c) { var v = brut[lg][c]; if (typeof v === 'string' && v.trim()) { r[lg] = r[lg] || {}; r[lg][c] = v; } });
    });
    return Object.keys(r).length ? r : null;
  }
  /* Le texte dans la langue demandée, ou l'original français s'il n'est pas traduit. */
  function tx(obj, champ, langue) {
    if (!obj) return '';
    var t = langue && langue !== 'fr' && obj.i18n && obj.i18n[langue] && obj.i18n[langue][champ];
    return t && String(t).trim() ? t : (obj[champ] == null ? '' : obj[champ]);
  }
  /* Chaque texte à traduire : [objet, champ]. */
  function textesATraduire(sc) {
    var l = [];
    function ajout(o, champs) { champs.forEach(function (c) { if (o[c] && String(o[c]).trim()) l.push([o, c]); }); }
    ajout(sc, CHAMPS_TRADUITS.scenario);
    sc.scenes.forEach(function (s) {
      ajout(s, CHAMPS_TRADUITS.scene);
      s.points.forEach(function (p) {
        ajout(p, p.type === 'navigation' ? ['libelle'] : CHAMPS_TRADUITS.point);
        (p.choix || []).forEach(function (c) { ajout(c, CHAMPS_TRADUITS.choix); });
        (p.repliques || []).forEach(function (r) { ajout(r, CHAMPS_TRADUITS.replique); r.reponses.forEach(function (c) { ajout(c, CHAMPS_TRADUITS.choix); }); });
      });
    });
    return l;
  }
  function traductionsManquantes(sc, langue) {
    return textesATraduire(sc).filter(function (x) { var o = x[0]; return !(o.i18n && o.i18n[langue] && o.i18n[langue][x[1]]); }).length;
  }
  function normaliser(brut) {
    if (!brut || typeof brut !== 'object' || !Array.isArray(brut.scenes)) throw new Error('Fichier de scénario invalide.');
    var sc = { version: 1, titre: String(brut.titre || 'Mon scénario'), programme: String(brut.programme || ''), description: String(brut.description || ''), depart: brut.depart || null, scenes: [] };
    var langues = (Array.isArray(brut.langues) ? brut.langues : []).filter(function (lg) { return LANGUES[lg] && lg !== 'fr'; });
    if (langues.length) sc.langues = langues.filter(function (lg, i) { return langues.indexOf(lg) === i; });
    var i18nSc = i18nPropre(brut.i18n, CHAMPS_TRADUITS.scenario); if (i18nSc) sc.i18n = i18nSc;
    var seuil = Number(brut.seuil); if (brut.seuil != null && brut.seuil !== '' && isFinite(seuil)) sc.seuil = Math.max(0, Math.min(100, Math.round(seuil)));
    var limite = Number(brut.tempsLimite); if (brut.tempsLimite && isFinite(limite) && limite > 0) sc.tempsLimite = Math.round(limite * 10) / 10;
    brut.scenes.forEach(function (s) {
      var n = nouvelleScene(String(s.nom || 'Scène'));
      n.id = String(s.id || n.id);
      n.mediaType = TYPES_MEDIA[s.mediaType] ? s.mediaType : 'photo360';
      n.media = refMedia(s.media);
      var i18nS = i18nPropre(s.i18n, CHAMPS_TRADUITS.scene); if (i18nS) n.i18n = i18nS;
      n.audio = refMedia(s.audio);
      n.audioBoucle = !!s.audioBoucle;
      n.videoBoucle = s.videoBoucle !== false;
      n.apresVideo = s.apresVideo || null;
      n.fin = !!s.fin;
      (Array.isArray(s.points) ? s.points : []).forEach(function (p) {
        if (!TYPES_POINT[p.type]) return;
        var q = nouveauPoint(p.type, Number(p.yaw) || 0, Number(p.pitch) || 0);
        q.id = String(p.id || q.id);
        q.libelle = String(p.libelle != null ? p.libelle : q.libelle);
        if (p.audio) q.audio = refMedia(p.audio);
        var i18nP = i18nPropre(p.i18n, CHAMPS_TRADUITS.point); if (i18nP) q.i18n = i18nP;
        var d = temps(p.debut), f = temps(p.fin);
        if (d != null) q.debut = d;
        if (f != null) q.fin = f;
        if (p.pause && d != null) q.pause = true;
        if (p.type === 'navigation') { q.cible = p.cible || null; q.verrou = !!p.verrou; }
        if (p.type === 'objet') { q.requis = p.requis !== false; q.texte = String(p.texte || ''); if (p.points != null && p.points !== '' && isFinite(Number(p.points))) q.points = Number(p.points); }
        if (p.type === 'info') q.texte = String(p.texte || '');
        if (p.type === 'question') {
          q.texte = String(p.texte || '');
          q.choix = (Array.isArray(p.choix) ? p.choix : []).map(function (c) {
            var ch = { texte: String(c.texte || ''), correct: !!c.correct, cible: c.cible || null, retro: String(c.retro || '') };
            if (c.points != null && c.points !== '' && isFinite(Number(c.points))) ch.points = Number(c.points);
            if (c.critique) ch.critique = true;
            var i18nC = i18nPropre(c.i18n, CHAMPS_TRADUITS.choix); if (i18nC) ch.i18n = i18nC;
            return ch;
          });
        }
        if (p.type === 'personnage') {
          q.nom = String(p.nom || ''); q.voix = p.voix !== false; q.micro = !!p.micro;
          q.repliques = (Array.isArray(p.repliques) ? p.repliques : []).map(function (r) {
            var n2 = nouvelleReplique(String(r.texte || ''));
            n2.id = String(r.id || n2.id);
            n2.audio = refMedia(r.audio);
            var i18nR = i18nPropre(r.i18n, CHAMPS_TRADUITS.replique); if (i18nR) n2.i18n = i18nR;
            n2.reponses = (Array.isArray(r.reponses) ? r.reponses : []).map(function (c) {
              var ch = nouvelleReponse(String(c.texte || ''), c.correct, c.suite ? String(c.suite) : null);
              ch.retro = String(c.retro || ''); ch.cible = c.cible || null;
              if (c.points != null && c.points !== '' && isFinite(Number(c.points))) ch.points = Number(c.points);
              if (c.critique) ch.critique = true;
              var i18nC = i18nPropre(c.i18n, CHAMPS_TRADUITS.choix); if (i18nC) ch.i18n = i18nC;
              return ch;
            });
            return n2;
          });
        }
        n.points.push(q);
      });
      sc.scenes.push(n);
    });
    if (!trouverScene(sc, sc.depart)) sc.depart = sc.scenes.length ? sc.scenes[0].id : null;
    return sc;
  }

  /* ---------- Validation ---------- */
  function accessibles(sc) {
    var vus = {}, file = [];
    if (sc.depart && trouverScene(sc, sc.depart)) { vus[sc.depart] = true; file.push(sc.depart); }
    while (file.length) {
      var s = trouverScene(sc, file.shift());
      if (s.apresVideo && !vus[s.apresVideo] && trouverScene(sc, s.apresVideo)) { vus[s.apresVideo] = true; file.push(s.apresVideo); }
      s.points.forEach(function (p) {
        var cibles = [];
        if (p.type === 'navigation' && p.cible) cibles.push(p.cible);
        (p.choix || []).forEach(function (c) { if (c.cible) cibles.push(c.cible); });
        (p.repliques || []).forEach(function (r) { r.reponses.forEach(function (c) { if (c.cible && !c.suite) cibles.push(c.cible); }); });
        cibles.forEach(function (id) { if (!vus[id] && trouverScene(sc, id)) { vus[id] = true; file.push(id); } });
      });
    }
    return vus;
  }
  /* Retourne [{niveau:'erreur'|'avert', message, sceneId}]. Les erreurs empêchent de jouer. */
  function valider(sc) {
    var l = [];
    function add(niveau, message, sceneId) { l.push({ niveau: niveau, message: message, sceneId: sceneId || null }); }
    if (!sc.scenes.length) { add('erreur', 'Le scénario ne contient aucune scène.'); return l; }
    if (!trouverScene(sc, sc.depart)) add('erreur', 'Aucune scène de départ.');
    var atteintes = accessibles(sc);
    var uneFin = false;
    sc.scenes.forEach(function (s) {
      var nom = '« ' + s.nom + ' »';
      if (!s.media) add('erreur', 'La scène ' + nom + ' n’a pas de média.', s.id);
      if (s.fin) uneFin = true;
      if (!atteintes[s.id]) add('avert', 'La scène ' + nom + ' ne peut pas être atteinte depuis le départ.', s.id);
      var video = TYPES_MEDIA[s.mediaType] && TYPES_MEDIA[s.mediaType].video;
      if (s.apresVideo && !trouverScene(sc, s.apresVideo)) add('erreur', 'La scène ' + nom + ' doit mener, à la fin de la vidéo, à une scène qui n’existe plus.', s.id);
      s.points.forEach(function (p) {
        var nomP = '« ' + (p.libelle || p.type) + ' » (' + nom + ')';
        if (p.debut != null && p.fin != null && p.fin <= p.debut) add('erreur', 'Le point ' + nomP + ' disparaît avant d’apparaître.', s.id);
        if (!video && (p.debut != null || p.fin != null)) add('avert', 'Le point ' + nomP + ' a un moment d’apparition, mais la scène n’est pas une vidéo : il sera toujours visible.', s.id);
        if (p.type === 'navigation' && !(p.cible && trouverScene(sc, p.cible))) add('erreur', 'Le passage ' + nomP + ' ne mène à aucune scène.', s.id);
        if (p.type === 'question') {
          if (!p.texte.trim()) add('erreur', 'La question ' + nomP + ' n’a pas d’énoncé.', s.id);
          if (p.choix.length < 2) add('erreur', 'La question ' + nomP + ' doit avoir au moins deux choix.', s.id);
          if (p.choix.some(function (c) { return !c.texte.trim(); })) add('erreur', 'Un choix de la question ' + nomP + ' est vide.', s.id);
          if (!p.choix.some(function (c) { return c.correct; })) add('avert', 'La question ' + nomP + ' n’a pas de bonne réponse.', s.id);
          if (p.choix.some(function (c) { return c.correct && c.critique; })) add('avert', 'La question ' + nomP + ' a un choix marqué à la fois « bonne réponse » et « erreur critique ».', s.id);
        }
        if (p.type === 'personnage') {
          if (!p.repliques.length) { add('erreur', 'Le personnage ' + nomP + ' n’a aucune réplique.', s.id); return; }
          var atteintesR = repliquesAtteintes(p);
          p.repliques.forEach(function (r, i) {
            var nomR = 'la réplique ' + (i + 1) + ' du personnage ' + nomP;
            if (!r.texte.trim()) add('erreur', 'La réplique ' + (i + 1) + ' du personnage ' + nomP + ' est vide.', s.id);
            if (!atteintesR[r.id]) add('avert', 'La réplique ' + (i + 1) + ' du personnage ' + nomP + ' n’est jamais atteinte.', s.id);
            r.reponses.forEach(function (c) {
              if (!c.texte.trim()) add('erreur', 'Une réponse de ' + nomR + ' est vide.', s.id);
              if (c.suite && c.suite !== '=' && !trouverReplique(p, c.suite)) add('erreur', 'Une réponse de ' + nomR + ' mène à une réplique qui n’existe plus.', s.id);
              if (!c.suite && c.cible && !trouverScene(sc, c.cible)) add('erreur', 'Une réponse de ' + nomR + ' mène à une scène qui n’existe plus.', s.id);
              if (c.correct && c.critique) add('avert', 'Une réponse de ' + nomR + ' est marquée à la fois « bonne réponse » et « erreur critique ».', s.id);
            });
            if (r.reponses.length && r.reponses.every(function (c) { return c.suite === '='; })) add('erreur', 'Dans ' + nomR + ', toutes les réponses font réessayer : la conversation ne peut pas continuer.', s.id);
          });
        }
      });
    });
    if (!uneFin) add('avert', 'Aucune scène n’est marquée comme fin : l’élève ne verra pas de résultat final.');
    (sc.langues || []).forEach(function (lg) {
      var m = traductionsManquantes(sc, lg);
      if (m) add('avert', m + ' texte' + (m > 1 ? 's' : '') + ' pas encore traduit' + (m > 1 ? 's' : '') + ' en ' + LANGUES[lg] + ' : l’élève les verra en français.');
    });
    return l;
  }

  /* ---------- Session de jeu ---------- */
  function creerSession(sc) {
    var dep = trouverScene(sc, sc.depart) || sc.scenes[0];
    if (!dep) return null;
    return { sceneId: dep.id, objets: [], reponses: [], visitees: [dep.id], termine: !!dep.fin, debut: Date.now() };
  }
  function sceneCourante(sc, session) { return trouverScene(sc, session.sceneId); }
  function objetsRequis(scene) {
    return scene.points.filter(function (p) { return p.type === 'objet' && p.requis !== false; });
  }
  function objetsManquants(scene, session) {
    return objetsRequis(scene).filter(function (p) { return session.objets.indexOf(p.id) < 0; });
  }
  function repliquesAtteintes(p) {
    var vus = {}, file = [];
    if (p.repliques[0]) { vus[p.repliques[0].id] = true; file.push(p.repliques[0]); }
    while (file.length) {
      file.shift().reponses.forEach(function (c) {
        var r = c.suite && c.suite !== '=' ? trouverReplique(p, c.suite) : null;
        if (r && !vus[r.id]) { vus[r.id] = true; file.push(r); }
      });
    }
    return vus;
  }
  /* Clé d'une réponse : la question, ou la réplique d'un personnage. */
  function cleReponse(x) { return x.pointId + (x.replique ? '/' + x.replique : ''); }
  /* Tout ce qu'il faut pour décrire une réponse enregistrée. */
  function detailReponse(sc, x) {
    var scene = trouverScene(sc, x.sceneId), p = scene && trouverPoint(scene, x.pointId), r = null, c = null;
    if (p && p.type === 'personnage') { r = trouverReplique(p, x.replique); c = r ? r.reponses[x.choix] || null : null; }
    else c = p && p.choix ? p.choix[x.choix] || null : null;
    var question = r ? ((p.nom || p.libelle || 'Personnage') + ' : ' + r.texte) : (p ? (p.texte || p.libelle || 'Question') : 'Question');
    return { scene: scene, point: p, replique: r, choix: c, question: question };
  }
  function dialogueFini(session, p) { return (session.dialoguesFinis || []).indexOf(p.id) >= 0; }
  /* La réplique où en est l'élève avec ce personnage (la conversation reprend où il l'a laissée). */
  function repliqueCourante(sc, session, pointId) {
    var p = trouverPoint(sceneCourante(sc, session), pointId);
    if (!p || p.type !== 'personnage' || dialogueFini(session, p)) return null;
    session.repliques = session.repliques || {};
    var r = trouverReplique(p, session.repliques[p.id]) || p.repliques[0];
    if (!r) return null;
    session.repliques[p.id] = r.id;
    session.vues = session.vues || [];
    var cle = p.id + '/' + r.id;
    if (session.vues.indexOf(cle) < 0) session.vues.push(cle);
    return r;
  }
  function finirDialogue(sc, session, pointId) {
    session.dialoguesFinis = session.dialoguesFinis || [];
    if (session.dialoguesFinis.indexOf(pointId) < 0) session.dialoguesFinis.push(pointId);
    if (session.repliques) delete session.repliques[pointId];
  }
  /* L'élève répond à la réplique courante. Retourne { correct, retro, suivante (réplique|null), fin, cible }. */
  function repondreReplique(sc, session, pointId, indexReponse) {
    var scene = sceneCourante(sc, session), p = trouverPoint(scene, pointId);
    var r = p && repliqueCourante(sc, session, pointId), c = r ? r.reponses[indexReponse] : null;
    if (!c) return null;
    session.reponses.push({ sceneId: scene.id, pointId: p.id, replique: r.id, choix: indexReponse, correct: !!c.correct });
    var res = { correct: !!c.correct, critique: !!c.critique, retro: c.retro || '', suivante: null, fin: false, cible: null };
    if (c.suite === '=') res.suivante = r;
    else if (c.suite && trouverReplique(p, c.suite)) { res.suivante = trouverReplique(p, c.suite); session.repliques[p.id] = res.suivante.id; }
    else { res.fin = true; finirDialogue(sc, session, p.id); res.cible = c.cible && trouverScene(sc, c.cible) ? c.cible : null; }
    return res;
  }
  function questionTerminee(session, p) {
    var reps = session.reponses.filter(function (r) { return r.pointId === p.id; });
    if (reps.some(function (r) { return r.correct; })) return true;
    return reps.length > 0 && !p.choix.some(function (c) { return c.correct; });
  }
  function estVerrouille(sc, session, p) {
    return p.type === 'navigation' && !!p.verrou && objetsManquants(sceneCourante(sc, session), session).length > 0;
  }
  function pointsAffiches(sc, session) {
    return sceneCourante(sc, session).points.filter(function (p) {
      if (p.type === 'objet') return session.objets.indexOf(p.id) < 0;
      if (p.type === 'question') return !questionTerminee(session, p);
      if (p.type === 'personnage') return !dialogueFini(session, p);
      return true;
    });
  }
  function aller(sc, session, sceneId) {
    var s = trouverScene(sc, sceneId);
    if (!s) return false;
    session.sceneId = s.id;
    if (session.visitees.indexOf(s.id) < 0) session.visitees.push(s.id);
    if (s.fin) session.termine = true;
    return true;
  }
  function ramasser(sc, session, pointId) {
    if (session.objets.indexOf(pointId) < 0) session.objets.push(pointId);
  }
  function naviguer(sc, session, pointId) {
    var p = trouverPoint(sceneCourante(sc, session), pointId);
    if (!p || p.type !== 'navigation') return { ok: false, code: 'introuvable', message: 'Passage introuvable.' };
    var manq = objetsManquants(sceneCourante(sc, session), session).length;
    if (p.verrou && manq > 0) return { ok: false, code: 'manque', n: manq, message: 'Il te manque encore ' + manq + (manq > 1 ? ' objets' : ' objet') + ' dans cette scène.' };
    if (!aller(sc, session, p.cible)) return { ok: false, code: 'nulle-part', message: 'Ce passage ne mène nulle part.' };
    return { ok: true };
  }
  /* Enregistre la réponse ; l’appelant décide quand suivre l’embranchement (cible). */
  function repondre(sc, session, pointId, indexChoix) {
    var scene = sceneCourante(sc, session);
    var p = trouverPoint(scene, pointId);
    var c = p && p.choix ? p.choix[indexChoix] : null;
    if (!c) return null;
    session.reponses.push({ sceneId: scene.id, pointId: p.id, choix: indexChoix, correct: !!c.correct });
    return { correct: !!c.correct, retro: c.retro || '', cible: c.cible && trouverScene(sc, c.cible) ? c.cible : null };
  }
  /* Répliques d'un personnage qui comptent dans la note : la première (comme une question de la scène), puis celles atteintes. */
  function repliquesComptees(session, p) {
    if (p.type !== 'personnage') return [];
    var vues = session.vues || [];
    return p.repliques.filter(function (r, i) { return r.reponses.length && (i === 0 || vues.indexOf(p.id + '/' + r.id) >= 0); });
  }
  function resultat(sc, session) {
    var questions = {}, objets = 0, objetsTotal = 0, bonnes = {};
    session.visitees.forEach(function (id) {
      var s = trouverScene(sc, id);
      if (!s) return;
      s.points.forEach(function (p) {
        if (p.type === 'question') questions[p.id] = true;
        if (p.type === 'objet') { objetsTotal++; if (session.objets.indexOf(p.id) >= 0) objets++; }
        repliquesComptees(session, p).forEach(function (r) { questions[p.id + '/' + r.id] = true; });
      });
    });
    session.reponses.forEach(function (r) { if (r.correct) bonnes[cleReponse(r)] = true; });
    return {
      questionsTotal: Object.keys(questions).length,
      questionsReussies: Object.keys(bonnes).length,
      tentatives: session.reponses.length,
      objetsTrouves: objets,
      objetsTotal: objetsTotal,
      parcours: session.visitees.map(function (id) { var s = trouverScene(sc, id); return s ? s.nom : id; })
    };
  }

  /* ---------- Géométrie : yaw/pitch (degrés) <-> position, caméra face à -Z ---------- */
  function angleVersPosition(yaw, pitch, r) {
    var y = yaw * Math.PI / 180, p = pitch * Math.PI / 180;
    return { x: -r * Math.sin(y) * Math.cos(p), y: r * Math.sin(p), z: -r * Math.cos(y) * Math.cos(p) };
  }
  function positionVersAngle(x, y, z) {
    var r = Math.sqrt(x * x + y * y + z * z) || 1;
    return { yaw: arrondi(Math.atan2(-x, -z) * 180 / Math.PI), pitch: arrondi(Math.asin(y / r) * 180 / Math.PI) };
  }

  /* ---------- ZIP minimal (sans compression) pour partager un scénario + ses médias ---------- */
  var TABLE_CRC = (function () {
    var t = [], c, n, k;
    for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(oct) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < oct.length; i++) c = TABLE_CRC[(c ^ oct[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function versOctets(texte) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(texte);
    return Uint8Array.from(Buffer.from(texte, 'utf8'));
  }
  function versTexte(oct) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(oct);
    return Buffer.from(oct).toString('utf8');
  }
  /* entrees : [{nom: 'a/b.txt', donnees: Uint8Array}] -> Uint8Array */
  function zipCreer(entrees) {
    var parts = [], central = [], decalage = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    entrees.forEach(function (e) {
      var nom = versOctets(e.nom), crc = crc32(e.donnees), t = e.donnees.length;
      var local = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x5821), u32(crc), u32(t), u32(t), u16(nom.length), u16(0));
      parts.push(Uint8Array.from(local), nom, e.donnees);
      central.push(Uint8Array.from([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x5821), u32(crc), u32(t), u32(t), u16(nom.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(decalage))), nom);
      decalage += local.length + nom.length + t;
    });
    var tailleCentral = 0;
    central.forEach(function (c) { tailleCentral += c.length; parts.push(c); });
    parts.push(Uint8Array.from([].concat(u32(0x06054b50), u16(0), u16(0), u16(entrees.length), u16(entrees.length), u32(tailleCentral), u32(decalage), u16(0))));
    var total = 0;
    parts.forEach(function (p) { total += p.length; });
    var sortie = new Uint8Array(total), pos = 0;
    parts.forEach(function (p) { sortie.set(p, pos); pos += p.length; });
    return sortie;
  }
  /* Uint8Array -> [{nom, donnees}] ; seules les entrées non compressées sont lues. */
  function zipLire(oct) {
    var dv = new DataView(oct.buffer, oct.byteOffset, oct.byteLength);
    var fin = -1, i;
    for (i = oct.length - 22; i >= Math.max(0, oct.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
    }
    if (fin < 0) throw new Error('Ce fichier n’est pas une archive ZIP valide.');
    var n = dv.getUint16(fin + 10, true), pos = dv.getUint32(fin + 16, true), sortie = [];
    for (i = 0; i < n; i++) {
      if (dv.getUint32(pos, true) !== 0x02014b50) throw new Error('Archive ZIP endommagée.');
      var methode = dv.getUint16(pos + 10, true), taille = dv.getUint32(pos + 24, true);
      var lNom = dv.getUint16(pos + 28, true), lExtra = dv.getUint16(pos + 30, true), lCom = dv.getUint16(pos + 32, true);
      var off = dv.getUint32(pos + 42, true);
      var nom = versTexte(oct.subarray(pos + 46, pos + 46 + lNom));
      if (methode !== 0) throw new Error('Archive compressée non prise en charge : exporte à nouveau depuis l’éditeur.');
      var debut = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      sortie.push({ nom: nom, donnees: oct.subarray(debut, debut + taille) });
      pos += 46 + lNom + lExtra + lCom;
    }
    return sortie;
  }

  /* ---------- SCORM 1.2 (Moodle) ---------- */
  var SITE_PUBLIC = 'https://simfp.recitfp.qc.ca/';
  /* Relais du casting (« Classe en direct ») : met en relation casques et enseignant par un code de 5 chiffres. */
  var RELAIS_PUBLIC = 'wss://simfp-relais.recitfp1.workers.dev';
  function adresseRelais(params, lieu) {
    var r = (params && params.get && params.get('relais')) || '';
    if (!r) try { r = localStorage.getItem('simfp.relais') || ''; } catch (e) { r = ''; }
    if (!r && lieu && /^(localhost|127\.0\.0\.1)$/.test(lieu.hostname)) r = 'ws://127.0.0.1:8787';
    return (r || RELAIS_PUBLIC).replace(/\/+$/, '');
  }
  function codeSalleValide(c) { return /^\d{5}$/.test(String(c || '').trim()); }
  function nouveauCodeSalle() { return String(10000 + Math.floor(Math.random() * 90000)); }
  var SEUIL_REUSSITE = 60;
  /* Note : questions réussies du premier coup + objets trouvés, sur ce que l’élève a rencontré. */
  /* Pointage fin : points par choix (défaut : 1 si bonne réponse, sinon 0), par objet (défaut 1). */
  function pointsChoix(c) { return c && c.points != null ? c.points : (c && c.correct ? 1 : 0); }
  function pointsObjet(p) { return p.points != null ? p.points : 1; }
  function seuilDe(sc) { return sc.seuil != null ? sc.seuil : SEUIL_REUSSITE; }
  /* Note : la première réponse à chaque question compte ; une erreur critique (même corrigée) fait échouer. */
  function noteScorm(sc, session) {
    var r = resultat(sc, session), premiers = {}, gagne = 0, maximum = 0, critiques = [], q1 = 0;
    session.reponses.forEach(function (x) {
      var d = detailReponse(sc, x), c = d.choix, k = cleReponse(x);
      if (!(k in premiers)) { premiers[k] = true; gagne += pointsChoix(c); if (x.correct) q1++; }
      if (c && c.critique) critiques.push({ scene: d.scene ? d.scene.nom : '', question: d.question, choix: c.texte });
    });
    var vus = {};
    session.visitees.forEach(function (id) {
      var s = trouverScene(sc, id);
      if (!s || vus[id]) return;
      vus[id] = true;
      s.points.forEach(function (p) {
        if (p.type === 'question') maximum += Math.max(0, Math.max.apply(null, p.choix.map(pointsChoix).concat([0])));
        if (p.type === 'objet') { maximum += Math.max(0, pointsObjet(p)); if (session.objets.indexOf(p.id) >= 0) gagne += pointsObjet(p); }
        repliquesComptees(session, p).forEach(function (q) { maximum += Math.max(0, Math.max.apply(null, q.reponses.map(pointsChoix).concat([0]))); });
      });
    });
    r.gagne = Math.max(0, Math.round(gagne * 10) / 10); r.maximum = Math.round(maximum * 10) / 10;
    r.pourcent = maximum > 0 ? Math.round(100 * Math.max(0, Math.min(1, gagne / maximum))) : 100;
    r.questionsPremierEssai = q1; r.critiques = critiques; r.tempsEcoule = !!session.tempsEcoule; r.seuil = seuilDe(sc);
    r.duree = session.debut ? Date.now() - session.debut : 0;
    r.reussi = r.pourcent >= r.seuil && !critiques.length && !r.tempsEcoule;
    return r;
  }
  /* ---------- Résultats des élèves ---------- */
  /* Une tentative terminée, autonome (lisible sans le scénario) : pour l'appareil et le fichier remis à l'enseignant. */
  function resultatEleve(sc, session, eleve, date) {
    var n = noteScorm(sc, session);
    date = date || new Date();
    return {
      simfpResultat360: 1,
      id: date.getTime().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
      eleve: String(eleve || '').trim() || '—', date: date.toISOString(),
      scenario: sc.titre, programme: sc.programme || '', langue: (session.langue || 'fr'),
      pourcent: n.pourcent, gagne: n.gagne, maximum: n.maximum, seuil: n.seuil, reussi: n.reussi,
      tempsEcoule: n.tempsEcoule, critiques: n.critiques.length, duree: n.duree,
      objetsTrouves: n.objetsTrouves, objetsTotal: n.objetsTotal, parcours: n.parcours,
      reponses: session.reponses.map(function (x) {
        var d = detailReponse(sc, x), scene = d.scene, c = d.choix;
        return { questionId: cleReponse(x), question: d.question, scene: scene ? scene.nom : '',
          choix: c ? c.texte : '?', points: pointsChoix(c), correct: !!x.correct, critique: !!(c && c.critique) };
      })
    };
  }
  /* Accepte un fichier de résultats (un résultat, une liste ou { resultats: [...] }) et garde les entrées valides. */
  function lireFichierResultats(texte) {
    var x = JSON.parse(texte);
    var l = Array.isArray(x) ? x : (x && Array.isArray(x.resultats) ? x.resultats : [x]);
    return l.filter(function (r) { return r && r.simfpResultat360 && r.id && r.scenario && Array.isArray(r.reponses); });
  }
  /* Synthèse d'une liste de tentatives : moyennes, et chaque question (première réponse de chaque tentative). */
  function statsResultats(liste) {
    var st = { tentatives: liste.length, eleves: 0, moyenne: 0, reussite: 0, critiques: 0, dureeMoyenne: 0, questions: [] };
    if (!liste.length) return st;
    var noms = {}, qs = {}, ordre = [];
    liste.forEach(function (r) {
      noms[String(r.eleve).toLowerCase()] = true;
      st.moyenne += r.pourcent; if (r.reussi) st.reussite++; if (r.critiques) st.critiques++; st.dureeMoyenne += r.duree || 0;
      var vus = {};
      r.reponses.forEach(function (x) {
        if (vus[x.questionId]) return;
        vus[x.questionId] = true;
        var q = qs[x.questionId];
        if (!q) { q = qs[x.questionId] = { id: x.questionId, question: x.question, scene: x.scene, n: 0, premierCoup: 0, choix: {} }; ordre.push(x.questionId); }
        q.n++; if (x.correct) q.premierCoup++;
        var k = x.choix; q.choix[k] = q.choix[k] || { texte: k, n: 0, correct: x.correct, critique: x.critique }; q.choix[k].n++;
      });
    });
    st.eleves = Object.keys(noms).length;
    st.moyenne = Math.round(st.moyenne / liste.length);
    st.reussite = Math.round(100 * st.reussite / liste.length);
    st.dureeMoyenne = Math.round(st.dureeMoyenne / liste.length);
    st.questions = ordre.map(function (id) {
      var q = qs[id];
      q.taux = Math.round(100 * q.premierCoup / q.n);
      q.choix = Object.keys(q.choix).map(function (k) { return q.choix[k]; }).sort(function (a, b) { return b.n - a.n; });
      q.erreurFrequente = q.choix.filter(function (c) { return !c.correct; })[0] || null;
      return q;
    }).sort(function (a, b) { return a.taux - b.taux; });
    return st;
  }
  function dureeScorm(ms) {
    var t = Math.max(0, Math.round(ms / 1000));
    function p(n, l) { n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; }
    return p(Math.floor(t / 3600), 4) + ':' + p(Math.floor(t / 60) % 60) + ':' + p(t % 60);
  }
  /* Valeurs envoyées au carnet de notes pour une tentative terminée. */
  function valeursScorm(sc, session, premiere, dureeMs) {
    var r = noteScorm(sc, session);
    var v = [['cmi.core.score.min', '0'], ['cmi.core.score.max', '100'], ['cmi.core.score.raw', String(r.pourcent)],
      ['cmi.core.lesson_status', r.reussi ? 'passed' : 'failed'], ['cmi.core.session_time', dureeScorm(dureeMs)]];
    var n = premiere;
    session.reponses.forEach(function (x) {
      var d = detailReponse(sc, x), scene = d.scene, c = d.choix;
      var k = 'cmi.interactions.' + (n++);
      var texte = (c && c.critique ? 'ERREUR CRITIQUE · ' : '') + (scene ? scene.nom + ' · ' : '') + d.question + ' → ' + (c ? c.texte : '?');
      v.push([k + '.id', 'question_' + (n - premiere)], [k + '.type', 'performance'], [k + '.student_response', texte.replace(/\s+/g, ' ').slice(0, 255)],
        [k + '.result', x.correct ? 'correct' : 'wrong'], [k + '.weighting', String(pointsChoix(c))]);
    });
    var k2 = 'cmi.interactions.' + n;
    v.push([k2 + '.id', 'parcours'], [k2 + '.type', 'performance'],
      [k2 + '.student_response', ((r.tempsEcoule ? 'TEMPS ÉCOULÉ · ' : '') + 'Objets trouvés ' + r.objetsTrouves + '/' + r.objetsTotal + ' · Parcours : ' + r.parcours.join(' → ')).slice(0, 255)], [k2 + '.result', 'neutral']);
    v.push(['cmi.suspend_data', JSON.stringify({ pourcent: r.pourcent, points: r.gagne + '/' + r.maximum, critiques: r.critiques.length, tempsEcoule: r.tempsEcoule, questions: r.questionsPremierEssai + '/' + r.questionsTotal, objets: r.objetsTrouves + '/' + r.objetsTotal }).slice(0, 4096)]);
    return v;
  }
  function echXml(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]; }); }
  function manifesteScorm(sc) {
    var titre = echXml(sc.titre || 'Scénario 360° SimFP VR');
    var id = (String(sc.titre || 'scenario').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 60)) || 'scenario';
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<manifest identifier="SIMFP360_' + id + '" version="1.0" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">\n' +
      '  <metadata><schema>ADL SCORM</schema><schemaversion>1.2</schemaversion></metadata>\n' +
      '  <organizations default="SIMFP_ORG"><organization identifier="SIMFP_ORG"><title>' + titre + '</title>\n' +
      '    <item identifier="SIMFP_ITEM" identifierref="SIMFP_RES" isvisible="true"><title>' + titre + '</title></item>\n' +
      '  </organization></organizations>\n' +
      '  <resources><resource identifier="SIMFP_RES" type="webcontent" adlcp:scormtype="sco" href="index.html"><file href="index.html"/><file href="scenario.zip"/></resource></resources>\n' +
      '</manifest>\n';
  }
  /* Page du paquet : elle charge le lecteur 360° du site public, qui lit scenario.zip à côté d’elle. */
  function pageScorm(sc, site) {
    site = site || SITE_PUBLIC;
    return '<!doctype html>\n<html lang="fr-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + echXml(sc.titre) + ' · SimFP VR</title></head>\n' +
      '<body style="margin:0;background:#0e1418;color:#e6edf3;font-family:-apple-system,\'Segoe UI\',system-ui,sans-serif">\n' +
      '<p id="simfp-message" style="padding:24px;font-size:18px">Chargement de SimFP VR…</p>\n<script>\n' +
      'window.SIMFP_PAQUET360 = { zip: new URL("scenario.zip", location.href).href };\n' +
      '(async function () {\n  var site = ' + JSON.stringify(site) + ';\n  try {\n' +
      '    var reponse = await fetch(site + "scenarios.html", { cache: "no-store" });\n    if (!reponse.ok) throw new Error(String(reponse.status));\n' +
      '    var html = (await reponse.text()).replace(/<head>/i, \'<head><base href="\' + site + \'">\');\n    document.open(); document.write(html); document.close();\n' +
      '  } catch (e) {\n    document.getElementById("simfp-message").textContent = "Impossible de charger le lecteur SimFP VR. Vérifiez la connexion Internet, puis rouvrez l’activité.";\n  }\n})();\n' +
      '</script>\n</body></html>\n';
  }
  function paquetScorm(sc, zipScenario, site) {
    return zipCreer([
      { nom: 'imsmanifest.xml', donnees: versOctets(manifesteScorm(sc)) },
      { nom: 'index.html', donnees: versOctets(pageScorm(sc, site)) },
      { nom: 'scenario.zip', donnees: zipScenario }
    ]);
  }
  function nomPaquetScorm(sc) {
    var b = String(sc.titre || 'scenario').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 60) || 'scenario';
    return b + '-360-scorm.zip';
  }

  /* ---------- Scénarios protégés par mot de passe (même format de clés que l'outil 3D) ----------
   * Le scénario est chiffré (AES-GCM 256) avec une clé aléatoire, gardée deux fois : sous le mot de passe du
   * scénario (PBKDF2-SHA-256, 310 000 itérations) et sous la clé publique des TI (RSA-OAEP), si le site en a une.
   * Restent lisibles : titre, programme, nombre de scènes et identifiants des médias (pour la liste et le ménage). */
  var ITERATIONS = 310000;
  function subtil() { var c = (typeof crypto !== 'undefined' && crypto) || (typeof globalThis !== 'undefined' && globalThis.crypto); if (!c || !c.subtle) throw new Error('Le chiffrement n’est pas disponible dans ce navigateur (il faut une page https).'); return c; }
  function b64(u) { u = u instanceof Uint8Array ? u : new Uint8Array(u); var t = ''; for (var i = 0; i < u.length; i += 0x8000) t += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return typeof btoa === 'function' ? btoa(t) : Buffer.from(t, 'binary').toString('base64'); }
  function deb64(t) { var bin = typeof atob === 'function' ? atob(t) : Buffer.from(t, 'base64').toString('binary'); var u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function aleatoire(n) { return subtil().getRandomValues(new Uint8Array(n)); }
  function MotDePasseRefuse() { var e = new Error('Mot de passe incorrect.'); e.code = 'mdp'; return e; }
  function cleDuMotDePasse(mdp, sel, iterations) {
    var cs = subtil().subtle;
    return cs.importKey('raw', versOctets(mdp), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return cs.deriveKey({ name: 'PBKDF2', salt: sel, iterations: iterations || ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function chiffrer(cle, donnees) {
    var iv = aleatoire(12), brut = typeof donnees === 'string' ? versOctets(donnees) : donnees;
    return subtil().subtle.encrypt({ name: 'AES-GCM', iv: iv }, cle, brut).then(function (c) { return { iv: b64(iv), contenu: b64(c) }; });
  }
  function dechiffrerOctets(cle, c) { return subtil().subtle.decrypt({ name: 'AES-GCM', iv: deb64(c.iv) }, cle, deb64(c.contenu)).then(function (b) { return new Uint8Array(b); }); }
  function nouvelleCle() { return subtil().subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']); }
  function importerCle(brut) { return subtil().subtle.importKey('raw', brut, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']); }
  function exporterCle(cle) { return subtil().subtle.exportKey('raw', cle).then(function (b) { return new Uint8Array(b); }); }
  function envelopperMotDePasse(cle, mdp) {
    var sel = aleatoire(16);
    return Promise.all([cleDuMotDePasse(mdp, sel), exporterCle(cle)]).then(function (x) { return chiffrer(x[0], x[1]); })
      .then(function (c) { return { sel: b64(sel), iterations: ITERATIONS, iv: c.iv, contenu: c.contenu }; });
  }
  function envelopperTI(cle, cleTI) {
    var cs = subtil().subtle;
    return Promise.all([cs.importKey('jwk', cleTI.publique, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']), exporterCle(cle)])
      .then(function (x) { return cs.encrypt({ name: 'RSA-OAEP' }, x[0], x[1]); }).then(b64);
  }
  function ouvrirAvecMotDePasse(coffre, mdp) {
    return cleDuMotDePasse(mdp, deb64(coffre.motDePasse.sel), coffre.motDePasse.iterations)
      .then(function (k) { return dechiffrerOctets(k, coffre.motDePasse); }).then(importerCle)
      .catch(function () { throw MotDePasseRefuse(); });
  }
  function clePriveeTI(cleTI, mdpTI) {
    return cleDuMotDePasse(mdpTI, deb64(cleTI.privee.sel), cleTI.privee.iterations)
      .then(function (k) { return dechiffrerOctets(k, cleTI.privee); })
      .catch(function () { throw MotDePasseRefuse(); });
  }
  function ouvrirAvecTI(coffre, mdpTI, cleTI) {
    if (!coffre.ti) return Promise.reject(new Error('Ce scénario a été protégé avant la configuration du mot de passe des TI.'));
    var cs = subtil().subtle;
    return clePriveeTI(cleTI, mdpTI).then(function (pkcs8) {
      return cs.importKey('pkcs8', pkcs8, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']).catch(function () { throw MotDePasseRefuse(); });
    }).then(function (privee) { return cs.decrypt({ name: 'RSA-OAEP' }, privee, deb64(coffre.ti)); })
      .then(function (b) { return importerCle(new Uint8Array(b)); });
  }
  /* La clé du scénario, avec son mot de passe ou celui des TI (les deux sont acceptés). */
  function cleAvec(coffre, mdp, cleTI) {
    return ouvrirAvecMotDePasse(coffre, mdp).catch(function (e) {
      if (e.code !== 'mdp' || !cleTI || !coffre.ti) throw e;
      return ouvrirAvecTI(coffre, mdp, cleTI);
    });
  }
  function creerCleTI(mdpTI) {
    var cs = subtil().subtle, paire, sel = aleatoire(16);
    return cs.generateKey({ name: 'RSA-OAEP', modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt'])
      .then(function (p) { paire = p; return Promise.all([cleDuMotDePasse(mdpTI, sel), cs.exportKey('pkcs8', p.privateKey), cs.exportKey('jwk', p.publicKey)]); })
      .then(function (x) { return chiffrer(x[0], new Uint8Array(x[1])).then(function (c) { return { publique: x[2], privee: { sel: b64(sel), iterations: ITERATIONS, iv: c.iv, contenu: c.contenu } }; }); });
  }
  function changerMotDePasseTI(cleTI, ancien, nouveau) {
    var sel = aleatoire(16);
    return clePriveeTI(cleTI, ancien).then(function (pkcs8) {
      return cleDuMotDePasse(nouveau, sel).then(function (k) { return chiffrer(k, pkcs8); });
    }).then(function (c) { return { publique: cleTI.publique, privee: { sel: b64(sel), iterations: ITERATIONS, iv: c.iv, contenu: c.contenu } }; });
  }
  function estCoffre360(x) { return !!x && typeof x === 'object' && x.simfp360Coffre === 1 && !!x.motDePasse && !!x.scenario; }
  function idsMedias(sc) { var v = {}; porteursMedias(sc).forEach(function (x) { v[x[0][x[1]].id] = true; }); return Object.keys(v); }
  /* Le coffre à jour pour ce scénario (mêmes enveloppes de clé). */
  function fermer360(sc, cle, enveloppes) {
    return chiffrer(cle, JSON.stringify(sc)).then(function (c) {
      return { simfp360Coffre: 1, titre: sc.titre, programme: sc.programme || '', scenes: sc.scenes.length, medias: idsMedias(sc),
        motDePasse: enveloppes.motDePasse, ti: enveloppes.ti || undefined, scenario: c };
    });
  }
  function ouvrir360(coffre, cle) { return dechiffrerOctets(cle, coffre.scenario).then(function (o) { return normaliser(JSON.parse(versTexte(o))); }); }
  function proteger360(sc, mdp, cleTI) {
    var cle;
    return nouvelleCle().then(function (k) { cle = k; return Promise.all([envelopperMotDePasse(k, mdp), cleTI ? envelopperTI(k, cleTI) : null]); })
      .then(function (x) { return fermer360(sc, cle, { motDePasse: x[0], ti: x[1] }); })
      .then(function (coffre) { return { cle: cle, coffre: coffre }; });
  }
  /* Nouveau mot de passe (même clé) ; l'enveloppe TI est ajoutée si elle manquait. */
  function changerMotDePasse360(coffre, cle, nouveau, cleTI) {
    return Promise.all([envelopperMotDePasse(cle, nouveau), coffre.ti ? coffre.ti : (cleTI ? envelopperTI(cle, cleTI) : null)]).then(function (x) {
      var c = JSON.parse(JSON.stringify(coffre)); c.motDePasse = x[0]; if (x[1]) c.ti = x[1]; return c;
    });
  }

  return {
    TYPES_MEDIA: TYPES_MEDIA, TYPES_POINT: TYPES_POINT,
    nouveauScenario: nouveauScenario, nouvelleScene: nouvelleScene, nouveauPoint: nouveauPoint, nouveauChoix: nouveauChoix,
    nouvelleReplique: nouvelleReplique, nouvelleReponse: nouvelleReponse, trouverReplique: trouverReplique, repliquesAtteintes: repliquesAtteintes,
    repliqueCourante: repliqueCourante, repondreReplique: repondreReplique, finirDialogue: finirDialogue, dialogueFini: dialogueFini,
    detailReponse: detailReponse, cleReponse: cleReponse,
    cleAvec: cleAvec, creerCleTI: creerCleTI, changerMotDePasseTI: changerMotDePasseTI, estCoffre360: estCoffre360,
    fermer360: fermer360, ouvrir360: ouvrir360, proteger360: proteger360, changerMotDePasse360: changerMotDePasse360, idsMedias: idsMedias,
    LANGUES: LANGUES, tx: tx, textesATraduire: textesATraduire, traductionsManquantes: traductionsManquantes,
    temps: temps, texteTemps: texteTemps, visibleA: visibleA,
    refMedia: refMedia, porteursMedias: porteursMedias,
    trouverScene: trouverScene, trouverPoint: trouverPoint, supprimerScene: supprimerScene, normaliser: normaliser,
    valider: valider, accessibles: accessibles,
    creerSession: creerSession, sceneCourante: sceneCourante, objetsManquants: objetsManquants, estVerrouille: estVerrouille,
    pointsAffiches: pointsAffiches, aller: aller, ramasser: ramasser, naviguer: naviguer, repondre: repondre, resultat: resultat,
    angleVersPosition: angleVersPosition, positionVersAngle: positionVersAngle,
    resultatEleve: resultatEleve, lireFichierResultats: lireFichierResultats, statsResultats: statsResultats,
    pointsChoix: pointsChoix, pointsObjet: pointsObjet, seuilDe: seuilDe,
    SITE_PUBLIC: SITE_PUBLIC, adresseRelais: adresseRelais, codeSalleValide: codeSalleValide, nouveauCodeSalle: nouveauCodeSalle, SEUIL_REUSSITE: SEUIL_REUSSITE, noteScorm: noteScorm, dureeScorm: dureeScorm, valeursScorm: valeursScorm,
    manifesteScorm: manifesteScorm, pageScorm: pageScorm, paquetScorm: paquetScorm, nomPaquetScorm: nomPaquetScorm,
    crc32: crc32, zipCreer: zipCreer, zipLire: zipLire, versOctets: versOctets, versTexte: versTexte
  };
});
