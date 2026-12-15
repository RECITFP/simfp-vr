/* SimFP VR · Scénarios — interface (éditeur + lecteur) */
(function () {
  'use strict';
  var C = window.ScenariosCore;
  var CAM_Y = 1.6;
  var COULEURS = { navigation: '#4aa3ff', objet: '#ffd166', info: '#ff9f6b', question: '#c792ea', personnage: '#4fd1a5' };
  var NOMS_OUTILS = { navigation: 'Passage', objet: 'Objet à trouver', info: 'Information', question: 'Question', personnage: 'Personnage' };
  /* Une seule icône par sorte de point : dans l'image, dans la barre d'ajout et dans le panneau (grille de 24). */
  var ICONES = {
    navigation: 'M5 12h13M12.5 6.5 18 12l-5.5 5.5',
    objet: 'M12 4.5l2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2L4.500 10l5.200-.7z',
    info: 'M12 11v6.500M12 6.800v.2',
    question: 'M8.800 9.200a3.200 3.200 0 1 1 4.700 2.800c-1 .6-1.500 1.200-1.500 2.400M12 18v.1',
    personnage: 'M19.500 11.500a7.500 6.500 0 0 1-10.700 5.900L5 19l1.200-3.600A6.500 6.500 0 0 1 4.500 11.500a7.500 6.500 0 0 1 15 0z'
  };
  var ENCRE = '#0b2b36';

  var TOUS = 'Tous les programmes';
  var PROGRAMMES = ['Santé, assistance et soins infirmiers (DEP 5325)', 'Assistance à la personne en établissement et à domicile (DEP 5358)', 'Vente-conseil (DEP 5321)', 'Assistance dentaire (DEP 5144)', 'Mécanique automobile (DEP 5298)', 'Autre programme'];
  var PARAMS = new URLSearchParams(location.search);
  var PAQUET = window.SIMFP_PAQUET360 || null; // ouvert depuis un paquet SCORM (Moodle)
  var LECTURE = PARAMS.has('jouer') || !!PAQUET; // page élève : aucun outil d'édition, rien n'est modifié
  /* Textes de l'interface élève (le contenu, lui, est traduit par l'enseignant dans le scénario). */
  var UI = {
    fr: { objetsHud: 'Objets : {a} / {b}', objets: 'Objets', ecouter: '🔊 Écouter', reecouter: '🔊 Réécouter', video: '⏯ Vidéo', attente: '⏸ Cliquez sur le point pour continuer', tempsRestant: 'Temps restant',
      manque1: 'Il te manque encore {n} objet dans cette scène.', manqueN: 'Il te manque encore {n} objets dans cette scène.', nullePart: 'Ce passage ne mène nulle part.',
      trouve: 'Trouvé : {x}', fermer: 'Fermer', question: 'Question', bonne: '✔ Bonne réponse', pasTout: '✘ Pas tout à fait', continuer: 'Continuer', reessayer: 'Réessayer',
      termine: 'Scénario terminé', tempsEcoule: '⏱ Temps écoulé : le scénario s’est arrêté.', resultat: 'Résultat : {p} % ({g} / {m} points)', moodle: ' · envoyé à Moodle',
      reussi: '✔ Réussi (seuil : {s} %)', nonReussi: '✘ Non réussi (seuil : {s} %)', critiques: '⚠ Erreurs critiques :', duree: 'Durée : {m} min {s} s',
      questions: 'Questions réussies : {a} / {b} ({c} réponses au total)', objetsTrouves: 'Objets trouvés : {a} / {b}', parcours: 'Parcours : {x}',
      envoyer: '📤 Envoyer mon résultat à l’enseignant', recommencer: 'Recommencer', retourEdition: 'Retour à l’édition',
      telecharge: 'Fichier téléchargé', telechargeTexte: 'Le fichier « {x} » est dans tes téléchargements.\n\nRemets-le à ton enseignant : dépôt Moodle ou Teams, ou courriel.', ok: 'OK',
      avant: 'Avant de commencer', tonNom: 'Écris ton nom : il paraîtra sur ton résultat.', nomPh: 'Prénom et nom', commencer: 'Commencer', langue: 'Langue',
      incomplet: 'Scénario incomplet', incompletTexte: 'Ce scénario ne peut pas être joué :', impossible: 'Impossible d’ouvrir le scénario', ouvrirFichierTexte: 'Vous pouvez ouvrir un fichier de scénario (.zip) reçu de votre enseignant.',
      ouvrirFichier: 'Ouvrir un fichier', recommencerHaut: '↺ Recommencer', ouvrirZip: 'Ouvrir un scénario (.zip)',
      classe: '📡 Rejoindre la classe', classeConnectee: '📡 Classe {c}', codeClasse: 'Code de la classe (si ton enseignant t’en a donné un)', codePh: '5 chiffres', codeInvalide: 'Le code a 5 chiffres.',
      rejoindre: 'Rejoindre', classeTitre: 'Classe en direct', classeTexte: 'Entre le code affiché par ton enseignant : il verra ce que tu fais dans ce scénario (scène, regard, réponses). Rien n’est enregistré.',
      connecte: '📡 Connecté à la classe {c}', profAbsent: 'En attente de l’enseignant…', deconnecte: 'Connexion à la classe perdue : nouvel essai…', quitter: 'Quitter la classe', messageProf: 'Message de l’enseignant', relaisAbsent: 'La classe en direct n’est pas encore configurée sur ce site.',
      personnage: 'Personnage', aVoixHaute: '🎤 Répondre à voix haute', ecoute: '🎤 Je t’écoute… parle maintenant.', entendu: 'J’ai entendu : « {x} »', rienEntendu: 'Je n’ai rien compris. Réessaie, ou choisis ta réponse.',
      reponseProche: 'Réponse la plus proche :', choisirMoi: 'Choisir moi-même', reessayerMicro: '🎤 Réessayer', reecouterPerso: '🔊 Réécouter', micIndispo: 'Le micro n’est pas accessible. Choisis ta réponse.', finConversation: 'Fin de la conversation' },
    en: { objetsHud: 'Items: {a} / {b}', objets: 'Items', ecouter: '🔊 Listen', reecouter: '🔊 Listen again', video: '⏯ Video', attente: '⏸ Click the point to continue', tempsRestant: 'Time left',
      manque1: 'You still need to find {n} item in this scene.', manqueN: 'You still need to find {n} items in this scene.', nullePart: 'This passage leads nowhere.',
      trouve: 'Found: {x}', fermer: 'Close', question: 'Question', bonne: '✔ Correct', pasTout: '✘ Not quite', continuer: 'Continue', reessayer: 'Try again',
      termine: 'Scenario complete', tempsEcoule: '⏱ Time is up: the scenario has ended.', resultat: 'Result: {p}% ({g} / {m} points)', moodle: ' · sent to Moodle',
      reussi: '✔ Passed (pass mark: {s}%)', nonReussi: '✘ Not passed (pass mark: {s}%)', critiques: '⚠ Critical errors:', duree: 'Time: {m} min {s} s',
      questions: 'Questions answered correctly: {a} / {b} ({c} answers in total)', objetsTrouves: 'Items found: {a} / {b}', parcours: 'Path: {x}',
      envoyer: '📤 Send my result to the teacher', recommencer: 'Start over', retourEdition: 'Back to editing',
      telecharge: 'File downloaded', telechargeTexte: 'The file “{x}” is in your downloads.\n\nGive it to your teacher: Moodle or Teams assignment, or email.', ok: 'OK',
      avant: 'Before you start', tonNom: 'Type your name: it will appear on your result.', nomPh: 'First and last name', commencer: 'Start', langue: 'Language',
      incomplet: 'Incomplete scenario', incompletTexte: 'This scenario cannot be played:', impossible: 'Cannot open the scenario', ouvrirFichierTexte: 'You can open a scenario file (.zip) from your teacher.',
      ouvrirFichier: 'Open a file', recommencerHaut: '↺ Start over', ouvrirZip: 'Open a scenario (.zip)',
      classe: '📡 Join the class', classeConnectee: '📡 Class {c}', codeClasse: 'Class code (if your teacher gave you one)', codePh: '5 digits', codeInvalide: 'The code has 5 digits.',
      rejoindre: 'Join', classeTitre: 'Live class', classeTexte: 'Enter the code shown by your teacher: they will see what you do in this scenario (scene, gaze, answers). Nothing is saved.',
      connecte: '📡 Connected to class {c}', profAbsent: 'Waiting for the teacher…', deconnecte: 'Connection to the class lost: retrying…', quitter: 'Leave the class', messageProf: 'Message from the teacher', relaisAbsent: 'Live class is not set up on this site yet.',
      personnage: 'Character', aVoixHaute: '🎤 Answer out loud', ecoute: '🎤 Listening… speak now.', entendu: 'I heard: “{x}”', rienEntendu: 'I didn’t understand. Try again, or choose your answer.',
      reponseProche: 'Closest answer:', choisirMoi: 'Choose myself', reessayerMicro: '🎤 Try again', reecouterPerso: '🔊 Listen again', micIndispo: 'The microphone is not available. Choose your answer.', finConversation: 'End of conversation' },
    es: { objetsHud: 'Objetos: {a} / {b}', objets: 'Objetos', ecouter: '🔊 Escuchar', reecouter: '🔊 Escuchar de nuevo', video: '⏯ Video', attente: '⏸ Haz clic en el punto para continuar', tempsRestant: 'Tiempo restante',
      manque1: 'Todavía te falta {n} objeto en esta escena.', manqueN: 'Todavía te faltan {n} objetos en esta escena.', nullePart: 'Este pasaje no lleva a ninguna parte.',
      trouve: 'Encontrado: {x}', fermer: 'Cerrar', question: 'Pregunta', bonne: '✔ Respuesta correcta', pasTout: '✘ No del todo', continuer: 'Continuar', reessayer: 'Intentar de nuevo',
      termine: 'Escenario terminado', tempsEcoule: '⏱ Se acabó el tiempo: el escenario se detuvo.', resultat: 'Resultado: {p} % ({g} / {m} puntos)', moodle: ' · enviado a Moodle',
      reussi: '✔ Aprobado (mínimo: {s} %)', nonReussi: '✘ No aprobado (mínimo: {s} %)', critiques: '⚠ Errores críticos:', duree: 'Duración: {m} min {s} s',
      questions: 'Preguntas acertadas: {a} / {b} ({c} respuestas en total)', objetsTrouves: 'Objetos encontrados: {a} / {b}', parcours: 'Recorrido: {x}',
      envoyer: '📤 Enviar mi resultado al docente', recommencer: 'Volver a empezar', retourEdition: 'Volver a la edición',
      telecharge: 'Archivo descargado', telechargeTexte: 'El archivo «{x}» está en tus descargas.\n\nEntrégaselo a tu docente: tarea en Moodle o Teams, o correo electrónico.', ok: 'OK',
      avant: 'Antes de empezar', tonNom: 'Escribe tu nombre: aparecerá en tu resultado.', nomPh: 'Nombre y apellido', commencer: 'Empezar', langue: 'Idioma',
      incomplet: 'Escenario incompleto', incompletTexte: 'Este escenario no se puede jugar:', impossible: 'No se puede abrir el escenario', ouvrirFichierTexte: 'Puedes abrir un archivo de escenario (.zip) de tu docente.',
      ouvrirFichier: 'Abrir un archivo', recommencerHaut: '↺ Volver a empezar', ouvrirZip: 'Abrir un escenario (.zip)',
      classe: '📡 Unirse a la clase', classeConnectee: '📡 Clase {c}', codeClasse: 'Código de la clase (si tu docente te dio uno)', codePh: '5 cifras', codeInvalide: 'El código tiene 5 cifras.',
      rejoindre: 'Unirse', classeTitre: 'Clase en directo', classeTexte: 'Escribe el código que muestra tu docente: verá lo que haces en este escenario (escena, mirada, respuestas). No se guarda nada.',
      connecte: '📡 Conectado a la clase {c}', profAbsent: 'Esperando al docente…', deconnecte: 'Se perdió la conexión con la clase: reintentando…', quitter: 'Salir de la clase', messageProf: 'Mensaje del docente', relaisAbsent: 'La clase en directo aún no está configurada en este sitio.',
      personnage: 'Personaje', aVoixHaute: '🎤 Responder en voz alta', ecoute: '🎤 Te escucho… habla ahora.', entendu: 'Escuché: «{x}»', rienEntendu: 'No entendí. Inténtalo de nuevo o elige tu respuesta.',
      reponseProche: 'Respuesta más cercana:', choisirMoi: 'Elegir yo', reessayerMicro: '🎤 Intentar de nuevo', reecouterPerso: '🔊 Escuchar de nuevo', micIndispo: 'El micrófono no está disponible. Elige tu respuesta.', finConversation: 'Fin de la conversación' }
  };
  var langueEleve = 'fr';
  /* Langue du jeu : celle de l'élève (page élève) ou la langue de saisie (prévisualisation de l'enseignant). */
  function L() { return LECTURE ? langueEleve : (etat.langueSaisie || 'fr'); }
  function t(cle, v) { var x = (UI[L()] || UI.fr)[cle] || UI.fr[cle] || cle; return x.replace(/\{(\w+)\}/g, function (m, k) { return v && v[k] != null ? v[k] : m; }); }
  function X(obj, champ) { return C.tx(obj, champ, L()); }
  /* SCORM 1.2 : dans Moodle, nom de l'élève et note envoyée au carnet. Hors Moodle, rien ne se passe. */
  var scorm = (function () {
    var api = null, ouvert = false, fini = false, debut = Date.now();
    function chercher(w) {
      for (var i = 0; w && i < 12; i++) {
        try { if (w.API && typeof w.API.LMSInitialize === 'function') return w.API; } catch (e) { /* autre origine */ }
        if (w.parent === w) break;
        w = w.parent;
      }
      return null;
    }
    function actif() { return ouvert && !fini; }
    function terminer() {
      if (!actif()) return;
      fini = true;
      try { api.LMSSetValue('cmi.core.session_time', C.dureeScorm(Date.now() - debut)); api.LMSSetValue('cmi.core.exit', ''); api.LMSFinish(''); } catch (e) { /* déjà fermé */ }
    }
    return {
      demarrer: function () {
        if (ouvert) return true;
        api = chercher(window) || (function () { try { return chercher(window.opener); } catch (e) { return null; } })();
        if (!api) return false;
        ouvert = api.LMSInitialize('') === 'true';
        if (!ouvert) { api = null; return false; }
        var st = api.LMSGetValue('cmi.core.lesson_status');
        if (st === '' || st === 'not attempted') api.LMSSetValue('cmi.core.lesson_status', 'incomplete');
        api.LMSCommit('');
        window.addEventListener('pagehide', terminer);
        window.addEventListener('beforeunload', terminer);
        return true;
      },
      actif: actif,
      nom: function () {
        if (!actif()) return '';
        var t = String(api.LMSGetValue('cmi.core.student_name') || '').trim(), m = /^([^,]+),\s*(.+)$/.exec(t);
        return (m ? m[2] + ' ' + m[1] : t).replace(/\s+/g, ' ').slice(0, 40);
      },
      rapporter: function (sc, session) {
        if (!actif()) return;
        var deja = Number(api.LMSGetValue('cmi.interactions._count')) || 0;
        C.valeursScorm(sc, session, deja, Date.now() - debut).forEach(function (v) { api.LMSSetValue(v[0], v[1]); });
        api.LMSCommit('');
      },
      terminer: terminer
    };
  })();
  function programmeDe(sc) { return sc.programme || 'Autre programme'; }
  var filtre = (function () { try { return localStorage.getItem('simfp.programme') || TOUS; } catch (e) { return TOUS; } })();
  function choisirFiltre(p) { filtre = p; try { localStorage.setItem('simfp.programme', p); } catch (e) { /* stockage indisponible */ } }
  var etat = { onglet: 'scenes', sc: C.nouveauScenario(), sceneId: null, pointId: null, outil: null, mode: 'edit', session: null, glisse: false, cleSupport: null };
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
  var mes = { courant: null, liste: [] }; // liste : [{ id, modifie, sc, coffre?, cle? }] ; etat.sc est toujours l'objet sc de l'entrée courante
  /* Scénario protégé : coffre (chiffré) toujours présent ; sc et cle seulement quand il est déverrouillé (en mémoire). */
  function verrouille(e) { return !!(e && e.coffre && !e.sc); }
  function titreE(e) { return e.sc ? e.sc.titre : (e.coffre.titre || 'Sans titre'); }
  function programmeE(e) { return e.sc ? programmeDe(e.sc) : (e.coffre.programme || 'Autre programme'); }
  function nbScenesE(e) { return e.sc ? e.sc.scenes.length : (e.coffre.scenes || 0); }
  function stockee(e) { return e.coffre ? { id: e.id, modifie: e.modifie, coffre: e.coffre } : { id: e.id, modifie: e.modifie, sc: e.sc }; }
  function entreeCourante() { return mes.liste.filter(function (e) { return e.id === mes.courant; })[0] || null; }
  var minuterie = null, avertiPlein = false;
  /* Les scénarios protégés modifiés sont d'abord rechiffrés : rien n'est jamais écrit en clair pour eux. */
  function ecrireListe() {
    if (LECTURE) return Promise.resolve();
    var aChiffrer = mes.liste.filter(function (e) { return e.coffre && e.cle && e.sc && e.sale; });
    return Promise.all(aChiffrer.map(function (e) {
      e.sale = false;
      return C.fermer360(e.sc, e.cle, e.coffre).then(function (c) { e.coffre = c; }, function () { e.sale = true; });
    })).then(function () {
      try { localStorage.setItem(CLE_LISTE, JSON.stringify({ courant: mes.courant, liste: mes.liste.map(stockee) })); avertiPlein = false; }
      catch (e) { if (!avertiPlein) { avertiPlein = true; message('Le stockage du navigateur est plein : exportez vos scénarios.'); } }
    });
  }
  function sauver() {
    var e = entreeCourante();
    if (e) { e.modifie = Date.now(); if (e.coffre) e.sale = true; }
    clearTimeout(minuterie);
    minuterie = setTimeout(ecrireListe, 250);
  }
  function chargerListe() {
    var brut = null;
    try { brut = JSON.parse(localStorage.getItem(CLE_LISTE) || 'null'); } catch (e) { brut = null; }
    if (brut && Array.isArray(brut.liste)) {
      brut.liste.forEach(function (e) {
        try {
          if (C.estCoffre360(e.coffre)) mes.liste.push({ id: String(e.id || genIdScenario()), modifie: Number(e.modifie) || Date.now(), sc: null, coffre: e.coffre });
          else mes.liste.push({ id: String(e.id || genIdScenario()), modifie: Number(e.modifie) || Date.now(), sc: C.normaliser(e.sc) });
        } catch (err) { /* entrée illisible ignorée */ }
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
    mes.liste.forEach(function (e) {
      if (e.sc) C.porteursMedias(e.sc).forEach(function (x) { utilises[x[0][x[1]].id] = true; });
      if (e.coffre) (e.coffre.medias || []).forEach(function (id) { utilises[id] = true; });
    });
    Object.keys(medias).forEach(function (id) { if (!utilises[id]) retirerMedia(id); });
  }


  /* ---------- Mots de passe : celui de chaque scénario, et celui des TI (le même que dans l'outil 3D) ---------- */
  var cleTI = null, sourceTI = null, promesseTI = null, MINIMUM_MDP = 8;
  function chargerCleTI() {
    if (promesseTI) return promesseTI;
    promesseTI = fetch('./cle-ti.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (k) {
      if (k && k.publique && k.privee) { cleTI = k; sourceTI = 'site'; return; }
      try { var l = JSON.parse(localStorage.getItem('simfp.cleTI') || 'null'); if (l && l.publique && l.privee) { cleTI = l; sourceTI = 'navigateur'; } } catch (e) { /* aucune */ }
    });
    return promesseTI;
  }
  function champMdp(ph, auto) { return h('input', { type: 'password', placeholder: ph || '', autocomplete: auto || 'current-password' }); }
  /* Demande le mot de passe d'un scénario protégé (ou celui des TI), puis le déverrouille et continue. */
  function demanderMotDePasse(e, suite, titre, texte, bouton) {
    var mdp = champMdp('Mot de passe'), erreur = h('p', { 'class': 'pb', hidden: true }), ok = h('button', { type: 'submit', 'class': 'primary', text: bouton || 'Ouvrir le scénario' });
    var form = h('form', { onsubmit: function (ev) {
      ev.preventDefault();
      if (!mdp.value) return;
      ok.disabled = true; ok.textContent = 'Vérification…'; erreur.hidden = true;
      chargerCleTI().then(function () { return C.cleAvec(e.coffre, mdp.value, cleTI); }).then(function (cle) {
        if (e.sc) return null;
        return C.ouvrir360(e.coffre, cle).then(function (sc) { e.sc = sc; e.cle = cle; e.sale = false; });
      }).then(function () { fermerFenetre(); suite(); }).catch(function (err) {
        ok.disabled = false; ok.textContent = bouton || 'Ouvrir le scénario';
        erreur.textContent = '✘ ' + (err && err.message ? err.message : 'Mot de passe incorrect.'); erreur.hidden = false; mdp.select();
      });
    } }, [
      h('p', { 'class': 'muted', text: texte || 'Ce scénario est protégé par un mot de passe. Entrez son mot de passe, ou celui des TI, pour l’ouvrir.' }),
      mdp, erreur,
      h('div', { 'class': 'ligne pied' }, [ok, h('span', { 'class': 'espace' }), h('button', { type: 'button', text: 'Annuler', onclick: fermerFenetre })])
    ]);
    fenetre(titre || '🔒 ' + titreE(e), [form], []);
    setTimeout(function () { mdp.focus(); }, 0);
  }
  /* Referme un scénario protégé : il est rechiffré, puis oublié en mémoire. */
  function verrouiller(e) {
    if (!e || !e.coffre || !e.sc) return Promise.resolve();
    return ecrireListe().then(function () {
      e.sc = null; e.cle = null; e.sale = false;
      if (mes.courant === e.id) {
        if (etat.mode === 'play') editer();
        fermerDialogue();
        montrerGalerie();
      } else rendreScenarios();
    });
  }
  function verrouillerTout() { return Promise.all(mes.liste.filter(function (x) { return x.coffre && x.sc; }).map(verrouiller)); }
  function carteProtection(e) {
    var carte = h('div', { 'class': 'card' }), info = h('p', { 'class': 'small', hidden: true });
    function dire(t, bon) { info.textContent = (bon ? '✓ ' : '✘ ') + t; info.className = 'small ' + (bon ? 'ok' : 'pb'); info.hidden = false; }
    carte.appendChild(h('h2', { text: '🔒 Mot de passe du scénario' }));
    if (!cleTI) carte.appendChild(h('p', { 'class': 'pb avert', text: 'Le mot de passe des TI n’est pas encore configuré (bouton 🔑 en bas de la colonne de gauche) : un mot de passe oublié ne pourra pas être récupéré.' }));
    var nouveau = champMdp('Nouveau mot de passe (8 caractères ou plus)', 'new-password'), conf = champMdp('Confirmer le nouveau mot de passe', 'new-password');
    function valide() {
      if (nouveau.value.length < MINIMUM_MDP) { dire('Le mot de passe doit avoir au moins 8 caractères.'); return false; }
      if (nouveau.value !== conf.value) { dire('La confirmation ne correspond pas.'); return false; }
      return true;
    }
    if (!e.coffre) {
      carte.appendChild(h('p', { 'class': 'muted small', text: 'Sans mot de passe, ce scénario s’ouvre librement dans ce navigateur. Protégé, son contenu (textes, questions, dialogues) est chiffré : il ne s’ouvre, ne se modifie et ne se supprime qu’avec son mot de passe ou celui des TI. Les photos, vidéos et sons ne sont pas chiffrés.' }));
      carte.appendChild(nouveau); carte.appendChild(conf);
      var bt = h('button', { type: 'button', 'class': 'primary', text: 'Protéger le scénario', onclick: function () {
        if (!valide()) return;
        bt.disabled = true; bt.textContent = 'Chiffrement…';
        C.proteger360(e.sc, nouveau.value, cleTI).then(function (o) {
          e.coffre = o.coffre; e.cle = o.cle; e.sale = false;
          return ecrireListe();
        }).then(function () { rafraichir(); message('Scénario protégé.'); }).catch(function (err) { bt.disabled = false; bt.textContent = 'Protéger le scénario'; dire(err.message); });
      } });
      carte.appendChild(h('div', { 'class': 'ligne', style: 'margin-top:8px' }, [bt]));
    } else {
      carte.appendChild(h('p', { 'class': 'muted small', text: '🔒 Ce scénario est protégé' + (e.coffre.ti ? ' (récupérable par les TI)' : ' (sans récupération par les TI)') + '. Il se verrouille quand vous quittez l’onglet. Pour changer ou retirer son mot de passe, entrez d’abord le mot de passe actuel, ou celui des TI.' }));
      var actuel = champMdp('Mot de passe actuel (ou des TI)');
      carte.appendChild(actuel); carte.appendChild(nouveau); carte.appendChild(conf);
      var verifier = function () { if (!actuel.value) return Promise.reject(new Error('Entrez le mot de passe actuel.')); return C.cleAvec(e.coffre, actuel.value, cleTI); };
      carte.appendChild(h('div', { 'class': 'ligne', style: 'margin-top:8px' }, [
        h('button', { type: 'button', 'class': 'primary', text: 'Changer le mot de passe', onclick: function () {
          if (!valide()) return;
          verifier().then(function () { return C.changerMotDePasse360(e.coffre, e.cle, nouveau.value, cleTI); })
            .then(function (c) { e.coffre = c; return ecrireListe(); }).then(function () { rafraichir(); message('Mot de passe changé.'); }).catch(function (err) { dire(err.message); });
        } }),
        h('button', { type: 'button', text: 'Retirer la protection', onclick: function () {
          verifier().then(function () { delete e.coffre; e.cle = null; e.sale = false; return ecrireListe(); })
            .then(function () { rafraichir(); message('Protection retirée.'); }).catch(function (err) { dire(err.message); });
        } }),
        h('button', { type: 'button', text: 'Verrouiller maintenant', onclick: function () { verrouiller(e); } })
      ]));
    }
    carte.appendChild(info);
    return carte;
  }
  /* Le mot de passe des TI : créé une fois, changé seulement avec l'actuel. Même clé que l'outil 3D. */
  function panneauTI() {
    chargerCleTI().then(function () {
      var info = h('p', { 'class': 'small', hidden: true }), ancien = champMdp('Mot de passe actuel des TI');
      var nouveau = champMdp('Nouveau mot de passe des TI (8 caractères ou plus)', 'new-password'), conf = champMdp('Confirmer', 'new-password');
      function dire(t, bon) { info.textContent = (bon ? '✓ ' : '✘ ') + t; info.className = 'small ' + (bon ? 'ok' : 'pb'); info.hidden = false; }
      function faire(action, ok, bt) {
        if (nouveau.value.length < MINIMUM_MDP) { dire('Le mot de passe doit avoir au moins 8 caractères.'); return; }
        if (nouveau.value !== conf.value) { dire('La confirmation ne correspond pas.'); return; }
        bt.disabled = true;
        action().then(function (k) {
          cleTI = k; sourceTI = sourceTI === 'site' ? 'site' : 'navigateur';
          try { localStorage.setItem('simfp.cleTI', JSON.stringify(k)); } catch (e) { /* stockage plein */ }
          telecharger('cle-ti.json', new Blob([JSON.stringify(k, null, 2)], { type: 'application/json' }));
          ancien.value = nouveau.value = conf.value = '';
          dire(ok + ' Il fonctionne déjà dans ce navigateur. Le fichier « cle-ti.json » vient d’être téléchargé : publié avec le site, il vaudra pour tous les postes et les deux outils.', true);
        }).catch(function (err) { dire(err.message || 'Mot de passe incorrect.'); }).then(function () { bt.disabled = false; });
      }
      var contenu = [h('p', { 'class': 'muted', text: 'Le mot de passe des TI ouvre tout scénario protégé après sa configuration, et permet de remettre un mot de passe oublié. C’est le même dans la Simulation 3D et dans les Scénarios 360°. Il ne se change qu’avec le mot de passe actuel des TI.' })];
      var bt;
      if (!cleTI) {
        bt = h('button', { type: 'button', 'class': 'primary', text: 'Créer le mot de passe des TI', onclick: function () { faire(function () { return C.creerCleTI(nouveau.value); }, 'Mot de passe des TI créé.', bt); } });
        contenu.push(nouveau, conf, h('div', { 'class': 'ligne' }, [bt]));
      } else {
        bt = h('button', { type: 'button', 'class': 'primary', text: 'Changer le mot de passe des TI', onclick: function () { faire(function () { return C.changerMotDePasseTI(cleTI, ancien.value, nouveau.value); }, 'Mot de passe des TI changé.', bt); } });
        contenu.push(h('p', { 'class': 'ok', text: '✓ Configuré ' + (sourceTI === 'site' ? 'pour tout le site' : 'dans ce navigateur seulement (publiez cle-ti.json avec le site pour qu’il vaille partout)') + '.' }), ancien, nouveau, conf, h('div', { 'class': 'ligne' }, [bt]));
      }
      contenu.push(info);
      fenetre('🔑 Mot de passe des TI', contenu, [h('span', { 'class': 'espace' }), h('button', { type: 'button', text: 'Fermer', onclick: fermerFenetre })]);
    });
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
      video.loop = scene.videoBoucle !== false;
      video.src = m.url;
      video.play().catch(function () {});
      support = h('a-videosphere', { src: '#video-cache' });
    } else {
      support = h('a-sky', { color: '#10181f' });
      var plan = h('a-plane', { position: '0 ' + CAM_Y + ' -3', width: '4', height: '2.25', material: 'shader: flat; side: double' });
      if (T.video) {
        video.muted = etat.mode === 'edit';
        video.loop = scene.videoBoucle !== false;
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
    var t = tempsVideo(s);
    var liste = etat.mode === 'play' ? C.pointsAffiches(etat.sc, etat.session).filter(function (p) { return C.visibleA(p, t); }) : s.points;
    etat.sigVisibles = signatureVisibles(s, t);
    liste.forEach(function (p) { conteneur.appendChild(creerPoint(p, s, !C.visibleA(p, t))); });
    monde.appendChild(conteneur);
  }
  /* ---------- Vidéo : points minutés ---------- */
  function estVideo(s) { return !!(s && C.TYPES_MEDIA[s.mediaType].video && s.media && medias[s.media.id]); }
  function tempsVideo(s) { return estVideo(s) && video.src ? video.currentTime : null; }
  function signatureVisibles(s, t) {
    var l = etat.mode === 'play' && etat.session ? C.pointsAffiches(etat.sc, etat.session) : s.points;
    return l.filter(function (p) { return C.visibleA(p, t); }).map(function (p) { return p.id; }).join(',');
  }
  function dialogueOuvert() { return !$('#dialogue').hidden || panneau3d.children.length > 0; }
  function ticVideo() {
    var s = sceneActive();
    majTemps(s);
    if (!estVideo(s) || !video.src) return;
    var t = video.currentTime;
    if (signatureVisibles(s, t) !== etat.sigVisibles) afficherScene();
    if (etat.mode !== 'play' || !etat.session || etat.session.termine) return;
    var se = etat.session;
    se.pauses = se.pauses || {}; se.cliques = se.cliques || {};
    var affiches = C.pointsAffiches(etat.sc, se);
    if (!etat.attente) {
      affiches.forEach(function (p) {
        if (etat.attente || !p.pause || se.pauses[p.id] || !C.visibleA(p, t)) return;
        se.pauses[p.id] = true;
        etat.attente = p.id;
        video.pause();
        majHUD();
      });
    } else {
      var p = C.trouverPoint(s, etat.attente);
      var traite = !p || (se.cliques[p.id] && affiches.indexOf(p) < 0) || (p && se.cliques[p.id] && p.type !== 'question' && p.type !== 'objet');
      if (traite && !dialogueOuvert()) { etat.attente = null; video.play().catch(function () {}); majHUD(); }
    }
  }
  function ticChrono() {
    var se = etat.session, lim = etat.sc && etat.sc.tempsLimite;
    if (etat.mode !== 'play' || !se || se.termine || !lim || !se.debut) return;
    var reste = lim * 60000 - (Date.now() - se.debut);
    var z = document.querySelector('#hud .chrono-jeu');
    if (z) { var sec = Math.max(0, Math.ceil(reste / 1000)); z.textContent = '⏱ ' + Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2); z.classList.toggle('presque', sec <= 30); }
    if (reste > 0) return;
    se.tempsEcoule = true; se.termine = true;
    etat.attente = null;
    video.pause(); arreterSons();
    fermerDialogue();
    afficherScene(); majHUD();
    montrerResultat();
  }
  function finVideo() {
    var s = sceneActive();
    if (etat.mode !== 'play' || !etat.session || etat.session.termine || !s || !s.apresVideo || video.loop) return;
    if (dialogueOuvert()) { setTimeout(finVideo, 500); return; }
    C.aller(etat.sc, etat.session, s.apresVideo);
    apresDeplacement();
  }
  /* Barre de temps (édition) : lecture, position, repères des points minutés. */
  function majTemps(s) {
    var z = $('#temps');
    var montrer = etat.mode === 'edit' && estVideo(s) && video.duration > 0;
    z.hidden = !montrer;
    if (!montrer) return;
    var d = video.duration, t = video.currentTime;
    var cle = s.id + '|' + d + '|' + s.points.map(function (p) { return p.id + ':' + p.debut + ':' + p.fin; }).join(',') + '|' + etat.pointId;
    if (z.dataset.cle !== cle) {
      z.dataset.cle = cle;
      vider(z);
      var piste = h('div', { 'class': 'piste' });
      s.points.forEach(function (p) {
        if (p.debut == null && p.fin == null) return;
        var a = Math.min(1, (p.debut || 0) / d), b = Math.min(1, (p.fin == null ? d : p.fin) / d);
        piste.appendChild(h('span', { 'class': 'plage' + (p.id === etat.pointId ? ' active' : ''), title: (p.libelle || p.type) + ' : ' + C.texteTemps(p.debut || 0) + ' → ' + (p.fin == null ? 'fin' : C.texteTemps(p.fin)), style: 'left:' + (a * 100) + '%; width:' + Math.max(0.6, (b - a) * 100) + '%; background:' + COULEURS[p.type], onclick: function () { etat.pointId = p.id; video.currentTime = p.debut || 0; rafraichir(); } }));
      });
      var curseur = h('input', { type: 'range', min: '0', max: String(d), step: '0.1', value: String(t), 'aria-label': 'Position dans la vidéo', oninput: function (e) { video.currentTime = Number(e.target.value); } });
      piste.appendChild(curseur);
      z.appendChild(h('button', { type: 'button', 'class': 'lecture', text: '⏯', title: 'Lecture / pause', onclick: function () { if (video.paused) video.play().catch(function () {}); else video.pause(); } }));
      z.appendChild(piste);
      z.appendChild(h('span', { 'class': 'chrono' }));
    }
    var r = z.querySelector('input[type=range]');
    if (r && document.activeElement !== r) r.value = String(t);
    z.querySelector('.chrono').textContent = C.texteTemps(t).replace(/\.\d$/, '') + ' / ' + C.texteTemps(d).replace(/\.\d$/, '');
  }
  /* Texte dans la scène 3D : dessiné dans une image avec la police de l'appareil (accents, aucun téléchargement).
   * Remplace a-text, dont la police vient d'un autre site (souvent bloqué dans les écoles) et n'a pas d'accents.
   * Retourne un plan centré ; .hauteur donne sa hauteur en mètres. */
  var PX_M = 420;
  function lignesTexte(g, texte, largeurPx) {
    var lignes = [];
    String(texte || '').split('\n').forEach(function (par) {
      var ligne = '';
      par.split(/\s+/).filter(Boolean).forEach(function (mot) {
        var essai = ligne ? ligne + ' ' + mot : mot;
        if (ligne && g.measureText(essai).width > largeurPx) { lignes.push(ligne); ligne = mot; } else ligne = essai;
      });
      lignes.push(ligne);
    });
    return lignes;
  }
  function texte3D(texte, o) {
    o = o || {};
    var largeur = o.largeur || 2, taille = o.taille || 0.075, pad = o.fond ? taille * 0.5 : taille * 0.15;
    var c = document.createElement('canvas'), g = c.getContext('2d');
    var police = (o.gras ? '700 ' : '400 ') + Math.round(taille * PX_M) + 'px -apple-system, "Segoe UI", Roboto, system-ui, sans-serif';
    g.font = police;
    var lignes = lignesTexte(g, texte, (largeur - pad * 2) * PX_M);
    if (o.maxLignes && lignes.length > o.maxLignes) { lignes = lignes.slice(0, o.maxLignes); lignes[lignes.length - 1] += '…'; }
    var interligne = taille * 1.3, hauteur = o.hauteur || (lignes.length * interligne + pad * 2);
    if (o.ajuster) { var plusLarge = 0; lignes.forEach(function (l) { plusLarge = Math.max(plusLarge, g.measureText(l).width); }); largeur = Math.min(largeur, plusLarge / PX_M + pad * 2 + taille * 0.2); }
    c.width = Math.max(4, Math.round(largeur * PX_M)); c.height = Math.max(4, Math.round(hauteur * PX_M));
    var plan = h('a-plane', { width: String(largeur), height: String(hauteur), material: 'shader: flat; transparent: true; side: double; color: #ffffff', position: o.position || '0 0 0.01' });
    if (o.classe) plan.setAttribute('class', o.classe);
    function dessiner(fond) {
      g.clearRect(0, 0, c.width, c.height);
      if (fond) { g.fillStyle = fond; var r = Math.min(c.height / 2, taille * PX_M * 0.5); g.beginPath(); g.moveTo(r, 0); g.arcTo(c.width, 0, c.width, c.height, r); g.arcTo(c.width, c.height, 0, c.height, r); g.arcTo(0, c.height, 0, 0, r); g.arcTo(0, 0, c.width, 0, r); g.closePath(); g.fill(); }
      g.font = police; g.fillStyle = o.couleur || '#ffffff'; g.textBaseline = 'middle';
      g.textAlign = o.align === 'left' ? 'left' : 'center';
      var x = o.align === 'left' ? pad * PX_M : c.width / 2, y0 = (c.height - lignes.length * interligne * PX_M) / 2 + interligne * PX_M / 2;
      if (o.contour) { g.lineWidth = Math.max(3, taille * PX_M * 0.16); g.strokeStyle = o.contour; g.lineJoin = 'round'; lignes.forEach(function (l, i) { g.strokeText(l, x, y0 + i * interligne * PX_M); }); }
      lignes.forEach(function (l, i) { g.fillText(l, x, y0 + i * interligne * PX_M); });
    }
    dessiner(o.fond);
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (o.srgb && 'colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    function poser() {
      var mesh = plan.getObject3D('mesh');
      if (!mesh) { plan.addEventListener('object3dset', poser, { once: true }); return; }
      mesh.material.map = tex; mesh.material.transparent = true; mesh.material.needsUpdate = true;
    }
    if (plan.hasLoaded) poser(); else plan.addEventListener('loaded', poser, { once: true });
    plan.hauteur = hauteur;
    plan.redessiner = function (fond) { dessiner(fond); tex.needsUpdate = true; };
    return plan;
  }

  /* Pastille ronde d'un point, pour la page (panneau, barre d'ajout). */
  function jeton(type) {
    var e = h('span', { 'class': 'jeton', 'aria-hidden': 'true', style: 'background:' + COULEURS[type] });
    e.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICONES[type] + '"/></svg>';
    return e;
  }
  /* La même pastille, dessinée pour la scène 3D (gardée : une texture par couleur et par sorte). */
  var pastilles = {};
  function pastille3D(type, couleur, choisi) {
    var cle = type + couleur + choisi;
    if (pastilles[cle]) return pastilles[cle];
    var c = document.createElement('canvas'), g = c.getContext('2d'), N = 256;
    c.width = c.height = N;
    g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 2, 0, Math.PI * 2); g.fillStyle = choisi ? ENCRE : '#ffffff'; g.fill();
    if (choisi) { g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 14, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); }
    g.beginPath(); g.arc(N / 2, N / 2, N / 2 - (choisi ? 28 : 18), 0, Math.PI * 2); g.fillStyle = couleur; g.fill();
    g.translate(N * 0.2, N * 0.2); g.scale(N * 0.6 / 24, N * 0.6 / 24);
    g.strokeStyle = ENCRE; g.lineWidth = 2.4; g.lineCap = g.lineJoin = 'round';
    g.stroke(new Path2D(ICONES[type]));
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    return (pastilles[cle] = tex);
  }
  function creerPoint(p, scene, horsTemps) {
    var jeu = etat.mode === 'play';
    var cache = p.type === 'objet' && jeu; // un objet à trouver reste discret pour l'élève
    var verrou = jeu && C.estVerrouille(etat.sc, etat.session, p);
    var couleur = verrou ? '#6b7680' : COULEURS[p.type];
    var e = h('a-entity', { 'class': 'clickable pt', position: positionPoint(p, scene), 'face-camera': '' });
    e.setAttribute('geometry', cache ? 'primitive: octahedron; radius: 0.13' : 'primitive: circle; radius: 0.25; segments: 48');
    e.setAttribute('material', 'color: ' + (cache ? couleur : '#ffffff') + '; shader: flat; side: double; transparent: true; opacity: ' + (horsTemps ? '0.3' : (cache ? '0.8' : '1')));
    // Même grandeur apparente partout : une photo ordinaire est bien plus proche de l'œil que la sphère 360° (8 m).
    var k = cache || C.TYPES_MEDIA[scene.mediaType].sphere ? 1 : rayonPlat(p) / 8;
    if (!cache && window.simfpTaille) k *= window.simfpTaille();
    var k2 = k * 1.08;
    e.setAttribute('scale', k + ' ' + k + ' ' + k);
    e.setAttribute('animation', 'property: scale; dir: alternate; dur: 900; loop: true; from: ' + [k, k, k].join(' ') + '; to: ' + [k2, k2, k2].join(' ') + '; easing: easeInOutSine');
    if (!cache) {
      var poserPastille = function () {
        var m = e.getObject3D('mesh');
        if (!m) { e.addEventListener('object3dset', poserPastille, { once: true }); return; }
        m.material.map = pastille3D(p.type, couleur, !jeu && p.id === etat.pointId); m.material.needsUpdate = true;
      };
      if (e.hasLoaded) poserPastille(); else e.addEventListener('loaded', poserPastille, { once: true });
    }
    var montrerLibelle = p.libelle && (p.type !== 'objet' || !jeu);
    if (montrerLibelle) { var lib = texte3D(X(p, 'libelle'), { largeur: 1.8, taille: 0.115, gras: true, couleur: '#ffffff', fond: 'rgba(11,43,54,.9)', srgb: true, ajuster: true, maxLignes: 3 }); lib.setAttribute('position', '0 ' + (-0.31 - lib.hauteur / 2) + ' 0'); e.appendChild(lib); }
    e.addEventListener('click', function (evt) { if (!regardHorsVR(evt)) clicPoint(p.id); });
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
  /* Le pointeur du regard (fixer 1,5 s) ne sert que dans le casque : à l'écran, il cliquerait tout seul. */
  function regardHorsVR(evt) { var c = evt && evt.detail && evt.detail.cursorEl; return !!(c && c.id === 'gaze' && !estVR()); }
  function clicSupport(evt) {
    if (regardHorsVR(evt)) return;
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
  /* ---------- Son : narration de scène et son des points ---------- */
  var sonScene = new Audio(), sonPoint = new Audio();
  sonScene.preload = sonPoint.preload = 'auto';
  function arreterSons() { [sonScene, sonPoint].forEach(function (a) { a.pause(); a.removeAttribute('src'); a.load(); }); taireVoix(); }
  function jouerSon(a, ref, boucle) {
    var m = ref && medias[ref.id];
    if (!m) return Promise.resolve(false);
    a.pause(); a.src = m.url; a.loop = !!boucle; a.currentTime = 0;
    return a.play().then(function () { return true; }, function () { return false; });
  }
  function sonDeScene() {
    var s = sceneActive();
    sonPoint.pause();
    if (!s || !s.audio) { sonScene.pause(); return; }
    jouerSon(sonScene, s.audio, s.audioBoucle).then(function () { majHUD(); });
  }
  function sonDePoint(p) {
    if (!p.audio) return;
    if (!sonScene.loop) sonScene.pause(); // une narration s'interrompt, une ambiance continue
    jouerSon(sonPoint, p.audio, false);
  }
  function jouer() {
    var pbs = C.valider(etat.sc);
    var erreurs = pbs.filter(function (x) { return x.niveau === 'erreur'; });
    if (erreurs.length) { afficherProblemes(pbs, true); return; }
    noterEssai();
    etat.mode = 'play';
    etat.session = C.creerSession(etat.sc);
    etat.sceneId = etat.session.sceneId;
    etat.pointId = null;
    etat.outil = null;
    etat.cleSupport = null;
    document.body.dataset.mode = 'play';
    rafraichir();
    sonDeScene();
  }
  function editer() {
    fermerDialogue();
    arreterSons();
    etat.mode = 'edit';
    etat.session = null;
    etat.cleSupport = null;
    document.body.dataset.mode = 'edit';
    var s = sceneActive();
    if (!s && etat.sc.scenes.length) etat.sceneId = etat.sc.scenes[0].id;
    rafraichir();
  }
  function apresDeplacement() {
    etat.attente = null;
    setTimeout(signalerClasse, 0);
    var change = etat.sceneId !== etat.session.sceneId || etat.session.visitees.length <= 1;
    etat.sceneId = etat.session.sceneId;
    etat.cleSupport = null;
    afficherScene();
    majHUD();
    if (change || etat.session.recommence) { etat.session.recommence = false; sonDeScene(); }
    if (etat.session.termine) montrerResultat();
  }
  function clicPointJeu(id) {
    var s = sceneActive(), p = s && C.trouverPoint(s, id);
    if (!p || !etat.session || etat.session.termine) return;
    if (!C.estVerrouille(etat.sc, etat.session, p)) sonDePoint(p);
    (etat.session.cliques = etat.session.cliques || {})[p.id] = true;
    if (p.type === 'navigation') {
      var r = C.naviguer(etat.sc, etat.session, p.id);
      if (!r.ok) message(r.code === 'manque' ? t(r.n > 1 ? 'manqueN' : 'manque1', { n: r.n }) : t('nullePart')); else apresDeplacement();
    } else if (p.type === 'objet') {
      C.ramasser(etat.sc, etat.session, p.id);
      evenementClasse('★ Objet trouvé : ' + p.libelle, 'bon');
      afficherScene();
      majHUD();
      message(X(p, 'texte') || t('trouve', { x: X(p, 'libelle') }));
    } else if (p.type === 'info') {
      dialogue(X(p, 'libelle'), X(p, 'texte'), [{ texte: t('fermer') }]);
      evenementClasse('ℹ Information lue : ' + p.libelle);
    } else if (p.type === 'question') {
      poserQuestion(p);
    } else if (p.type === 'personnage') {
      parler(p);
    }
  }
  /* ---------- Personnage : dialogue écrit d'avance (voix enregistrée ou de synthèse, réponse au clic ou à voix haute) ---------- */
  var LOCALES = { fr: 'fr-CA', en: 'en-CA', es: 'es-ES' };
  function taireVoix() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* rien */ } arreterEcoute(); }
  function direReplique(p, r) {
    taireVoix();
    if (r.audio && medias[r.audio.id]) { if (!sonScene.loop) sonScene.pause(); jouerSon(sonPoint, r.audio, false); return; }
    if (!p.voix || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    var u = new SpeechSynthesisUtterance(X(r, 'texte'));
    u.lang = LOCALES[L()] || 'fr-CA';
    var voix = speechSynthesis.getVoices().filter(function (v) { return v.lang && v.lang.replace('_', '-').toLowerCase().indexOf(u.lang.slice(0, 2).toLowerCase()) === 0; });
    var exacte = voix.filter(function (v) { return v.lang.replace('_', '-').toLowerCase() === u.lang.toLowerCase(); })[0];
    if (exacte || voix[0]) u.voice = exacte || voix[0];
    try { speechSynthesis.speak(u); } catch (e) { /* voix indisponible */ }
  }
  function nomPerso(p) { return X(p, 'nom') || X(p, 'libelle') || t('personnage'); }
  function parler(p) {
    var r = C.repliqueCourante(etat.sc, etat.session, p.id);
    if (!r) return;
    direReplique(p, r);
    var boutons = r.reponses.map(function (c, i) { return { texte: X(c, 'texte'), action: function () { repondrePerso(p, i); } }; });
    if (!boutons.length) boutons.push({ texte: t('continuer'), action: function () { taireVoix(); C.finirDialogue(etat.sc, etat.session, p.id); afficherScene(); majHUD(); verifierFin(); } });
    else if (p.micro && reconnaissance()) boutons.push({ texte: t('aVoixHaute'), action: function () { ecouter(p, r); } });
    if ((r.audio && medias[r.audio.id]) || (p.voix && window.speechSynthesis)) boutons.push({ texte: t('reecouterPerso'), action: function () { parler(p); } });
    dialogue(nomPerso(p), X(r, 'texte'), boutons);
  }
  function verifierFin() { if (etat.session && etat.session.termine) montrerResultat(); }
  function repondrePerso(p, i) {
    taireVoix();
    var r = C.repondreReplique(etat.sc, etat.session, p.id, i);
    if (!r) return;
    var dPerso = C.detailReponse(etat.sc, etat.session.reponses[etat.session.reponses.length - 1]) || {}, c = dPerso.choix;
    evenementClasse('🗣 ' + (p.nom || p.libelle) + ' · ' + (c ? c.texte : '?') + (c && c.critique ? ' (ERREUR CRITIQUE)' : ''), r.correct ? 'bon' : 'mauvais');
    var retro = c ? X(c, 'retro') : '';
    function suite() {
      if (r.suivante) { parler(p); return; }
      if (r.cible) { C.aller(etat.sc, etat.session, r.cible); apresDeplacement(); return; }
      afficherScene(); majHUD();
    }
    if (retro) dialogue(r.correct ? t('bonne') : t('pasTout'), retro, [{ texte: r.fin ? t('finConversation') : (c && c.suite === '=' ? t('reessayer') : t('continuer')), action: suite }]);
    else suite();
  }
  /* Réponse à voix haute : la reconnaissance du navigateur (Chrome l'envoie aux serveurs de Google), puis la réponse écrite la plus proche. */
  var ecouteEnCours = null;
  function reconnaissance() { return window.SpeechRecognition || window.webkitSpeechRecognition || null; }
  function arreterEcoute() { if (ecouteEnCours) { try { ecouteEnCours.abort(); } catch (e) { /* rien */ } ecouteEnCours = null; } }
  function motsDe(texte) {
    return String(texte || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').split(/\s+/).filter(function (m) { return m.length > 2; });
  }
  function reponseLaPlusProche(r, entendu) {
    var e = motsDe(entendu), meilleur = -1, score = 0;
    if (!e.length) return { index: -1, score: 0 };
    r.reponses.forEach(function (c, i) {
      var m = motsDe(X(c, 'texte'));
      if (!m.length) return;
      var communs = m.filter(function (x) { return e.some(function (y) { return y === x || (x.length > 4 && y.length > 4 && x.slice(0, 5) === y.slice(0, 5)); }); }).length;
      var sc = communs / Math.max(m.length, Math.min(e.length, 12));
      if (sc > score) { score = sc; meilleur = i; }
    });
    return { index: meilleur, score: score };
  }
  function ecouter(p, r) {
    var SR = reconnaissance();
    if (!SR) { parler(p); return; }
    taireVoix();
    var rec = new SR(), fini = false;
    rec.lang = LOCALES[L()] || 'fr-CA';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    ecouteEnCours = rec;
    dialogue(nomPerso(p), t('ecoute'), [{ texte: t('choisirMoi'), action: function () { arreterEcoute(); parler(p); } }]);
    rec.onresult = function (ev) {
      fini = true; ecouteEnCours = null;
      var texte = ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
      var m = reponseLaPlusProche(r, texte);
      var boutons = [];
      if (m.index >= 0 && m.score >= 0.25) boutons.push({ texte: '✔ ' + X(r.reponses[m.index], 'texte'), action: function () { repondrePerso(p, m.index); } });
      boutons.push({ texte: t('reessayerMicro'), action: function () { ecouter(p, r); } });
      boutons.push({ texte: t('choisirMoi'), action: function () { parler(p); } });
      dialogue(nomPerso(p), t('entendu', { x: texte }) + (boutons.length > 2 ? '\n\n' + t('reponseProche') : '\n\n' + t('rienEntendu')), boutons);
    };
    rec.onerror = function (ev) {
      if (fini || ev.error === 'aborted') return;
      fini = true; ecouteEnCours = null;
      dialogue(nomPerso(p), ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? t('micIndispo') : t('rienEntendu'), [
        { texte: t('reessayerMicro'), action: function () { ecouter(p, r); } }, { texte: t('choisirMoi'), action: function () { parler(p); } }]);
    };
    rec.onend = function () {
      if (fini) return;
      fini = true; ecouteEnCours = null;
      dialogue(nomPerso(p), t('rienEntendu'), [{ texte: t('reessayerMicro'), action: function () { ecouter(p, r); } }, { texte: t('choisirMoi'), action: function () { parler(p); } }]);
    };
    try { rec.start(); } catch (e) { fini = true; ecouteEnCours = null; parler(p); }
  }
  function poserQuestion(p) {
    dialogue(X(p, 'libelle') || t('question'), X(p, 'texte'), p.choix.map(function (c, i) {
      return { texte: X(c, 'texte'), action: function () { var r = C.repondre(etat.sc, etat.session, p.id, i); if (r) r.retroTraduit = X(c, 'retro'); retourQuestion(r); } };
    }));
  }
  function retourQuestion(r) {
    if (!r) return;
    var der = etat.session.reponses[etat.session.reponses.length - 1], dq = der && C.detailReponse(etat.sc, der);
    if (dq) evenementClasse((r.correct ? '✔ ' : '✘ ') + dq.question + ' → ' + (dq.choix ? dq.choix.texte : '?') + (dq.choix && dq.choix.critique ? ' (ERREUR CRITIQUE)' : ''), r.correct ? 'bon' : 'mauvais');
    var suite = r.cible ? t('continuer') : (r.correct ? t('continuer') : t('reessayer'));
    dialogue(r.correct ? t('bonne') : t('pasTout'), r.retroTraduit != null ? r.retroTraduit : r.retro, [{ texte: suite, action: function () {
      if (r.cible) { C.aller(etat.sc, etat.session, r.cible); apresDeplacement(); } else { afficherScene(); majHUD(); }
    } }]);
  }
  /* ---------- Classe en direct : le casque envoie à l'enseignant ce que l'élève voit et fait ---------- */
  var classe = { ws: null, code: '', prof: false, essais: 0, regard: null, minuterie: null, source: '' };
  function regardActuel() {
    var cam = $('#camera'), o = cam && cam.getObject3D('camera');
    if (!o || !window.THREE) return null;
    var v = new THREE.Vector3(); o.getWorldDirection(v);
    return C.positionVersAngle(v.x, v.y, v.z);
  }
  function envoyerClasse(d) { if (classe.ws && classe.ws.readyState === 1) try { classe.ws.send(JSON.stringify(d)); } catch (e) { /* rien */ } }
  function etatClasse() {
    if (!etat.sc || !etat.session) return null;
    var s = sceneActive(), n = C.noteScorm(etat.sc, etat.session), g = regardActuel() || { yaw: 0, pitch: 0 };
    var req = s ? s.points.filter(function (p) { return p.type === 'objet' && p.requis !== false; }) : [];
    return { type: 'etat', nom: $('#titre-lecture').dataset.eleve || nomEleve() || '—', langue: L(),
      scenario: { titre: etat.sc.titre, source: classe.source, scenes: etat.sc.scenes.length },
      sceneId: s ? s.id : null, scene: s ? s.nom : '', yaw: g.yaw, pitch: g.pitch,
      objets: req.length ? (req.length - C.objetsManquants(s, etat.session).length) + ' / ' + req.length : '',
      pourcent: n.pourcent, gagne: n.gagne, maximum: n.maximum, reponses: etat.session.reponses.length, termine: !!etat.session.termine, reussi: n.reussi, visitees: etat.session.visitees.length };
  }
  function signalerClasse() { var e = etatClasse(); if (e) envoyerClasse(e); }
  function evenementClasse(texte, ton) { envoyerClasse({ type: 'evt', texte: String(texte || '').slice(0, 300), ton: ton || '' }); signalerClasse(); }
  function ticRegard() {
    var g = regardActuel();
    if (!g) return;
    if (classe.regard && Math.abs(g.yaw - classe.regard.yaw) < 0.8 && Math.abs(g.pitch - classe.regard.pitch) < 0.8) return;
    classe.regard = g;
    envoyerClasse({ type: 'regard', yaw: g.yaw, pitch: g.pitch, sceneId: etat.sceneId });
  }
  function rejoindreClasse(code) {
    var base = C.adresseRelais(PARAMS, location);
    if (!base) { message(t('relaisAbsent')); return; }
    quitterClasse(true);
    classe.code = code;
    var ws;
    try { ws = new WebSocket(base + '/salle/' + code + '?role=eleve'); } catch (e) { message(t('deconnecte')); return; }
    classe.ws = ws;
    ws.onopen = function () { classe.essais = 0; signalerClasse(); majHUD(); };
    ws.onmessage = function (ev) {
      var d; try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (d.type === 'bienvenue') { classe.prof = d.profs > 0; majHUD(); }
      else if (d.type === 'prof') { classe.prof = !!d.present; if (d.present) signalerClasse(); majHUD(); }
      else if (d.type === 'etat?') signalerClasse();
      else if (d.type === 'message' && d.texte) {
        var texte = String(d.texte).slice(0, 500);
        if (estVR()) panneau3D(t('messageProf'), texte, [{ texte: t('ok') }]); else dialogue('📡 ' + t('messageProf'), texte, [{ texte: t('ok') }]);
      }
    };
    ws.onclose = function () {
      if (classe.ws !== ws) return;
      classe.ws = null; classe.prof = false; majHUD();
      if (!classe.code || classe.essais > 20) return;
      classe.essais++;
      if (classe.essais === 2) message(t('deconnecte'));
      setTimeout(function () { if (classe.code === code && !classe.ws) rejoindreClasse(code); }, Math.min(15000, 1500 * classe.essais));
    };
    clearInterval(classe.minuterie);
    classe.minuterie = setInterval(ticRegard, 200);
    try { sessionStorage.setItem('simfp.salle', code); } catch (e) { /* rien */ }
  }
  function quitterClasse(garder) {
    clearInterval(classe.minuterie);
    var ws = classe.ws; classe.ws = null; classe.prof = false;
    if (!garder) { classe.code = ''; try { sessionStorage.removeItem('simfp.salle'); } catch (e) { /* rien */ } }
    if (ws) try { ws.close(); } catch (e) { /* rien */ }
    majHUD();
  }
  function fenetreClasse() {
    var champ = h('input', { type: 'text', inputmode: 'numeric', maxlength: '5', placeholder: t('codePh'), value: classe.code || PARAMS.get('salle') || '', style: 'font-size:22px; padding:10px; width:8em; letter-spacing:.25em' });
    var partir = function () { var c = champ.value.trim(); if (!C.codeSalleValide(c)) { message(t('codeInvalide')); champ.focus(); return; } fermerDialogue(); rejoindreClasse(c); };
    champ.addEventListener('keydown', function (e) { if (e.key === 'Enter') partir(); });
    fermerDialogue();
    var d = $('#dialogue');
    vider(d);
    d.appendChild(h('div', {}, [
      h('h2', { text: '📡 ' + t('classeTitre') }),
      h('p', { text: t('classeTexte') }),
      champ,
      h('div', { 'class': 'choix-dialogue', style: 'margin-top:12px' }, [
        h('button', { type: 'button', 'class': 'primary', text: t('rejoindre'), onclick: partir }),
        classe.code ? h('button', { type: 'button', text: t('quitter'), onclick: function () { fermerDialogue(); quitterClasse(); } }) : null,
        h('button', { type: 'button', text: t('fermer'), onclick: fermerDialogue })
      ].filter(Boolean))
    ]));
    d.hidden = false;
    setTimeout(function () { champ.focus(); }, 30);
  }
  function montrerResultat() {
    var r = C.noteScorm(etat.sc, etat.session);
    if (!etat.session.annonce) { etat.session.annonce = true; evenementClasse('🏁 Terminé : ' + r.pourcent + ' % · ' + (r.reussi ? 'réussi' : 'non réussi'), r.reussi ? 'bon' : 'mauvais'); }
    if (!etat.session.rapporte) { etat.session.rapporte = true; scorm.rapporter(etat.sc, etat.session); }
    var lignes = [];
    var nb = function (x) { return L() === 'en' ? String(x) : String(x).replace('.', ','); };
    if (r.tempsEcoule) lignes.push(t('tempsEcoule'));
    if (r.questionsTotal || r.objetsTotal) {
      lignes.push(t('resultat', { p: r.pourcent, g: nb(r.gagne), m: nb(r.maximum) }) + (scorm.actif() ? t('moodle') : ''));
      lignes.push(t(r.reussi ? 'reussi' : 'nonReussi', { s: r.seuil }));
    }
    var critiquesTr = [];
    etat.session.reponses.forEach(function (x) { var d_ = C.detailReponse(etat.sc, x), sc_ = d_.scene, c = d_.choix; if (c && c.critique) critiquesTr.push('• ' + X(c, 'texte') + ' (' + X(sc_, 'nom') + ')'); });
    if (critiquesTr.length) lignes.push(t('critiques') + '\n' + critiquesTr.join('\n'));
    if (r.duree) lignes.push(t('duree', { m: Math.floor(r.duree / 60000), s: Math.round((r.duree % 60000) / 1000) }));
    if (r.questionsTotal) lignes.push(t('questions', { a: r.questionsReussies, b: r.questionsTotal, c: r.tentatives }));
    if (r.objetsTotal) lignes.push(t('objetsTrouves', { a: r.objetsTrouves, b: r.objetsTotal }));
    lignes.push(t('parcours', { x: etat.session.visitees.map(function (id) { var sc_ = C.trouverScene(etat.sc, id); return sc_ ? X(sc_, 'nom') : id; }).join(' → ') }));
    etat.session.langue = L();
    var resEleve = null;
    if (LECTURE) {
      if (!etat.session.resultat) { etat.session.resultat = C.resultatEleve(etat.sc, etat.session, scorm.nom() || nomEleve()); ajouterResultats([etat.session.resultat]); }
      resEleve = etat.session.resultat;
    }
    dialogue(t('termine'), lignes.join('\n'), [
      resEleve ? { texte: t('envoyer'), action: function () { envoyerResultat(resEleve); } } : null,
      { texte: t('recommencer'), action: function () { etat.session = C.creerSession(etat.sc); apresDeplacement(); } },
      LECTURE ? null : { texte: t('retourEdition'), action: function () { changerOnglet('scenes'); } }
    ].filter(Boolean));
  }
  function majHUD() {
    var hud = $('#hud');
    vider(hud);
    if (etat.mode !== 'play' || !etat.session) return;
    var s = sceneActive();
    hud.appendChild(h('strong', { text: X(s, 'nom') }));
    var req = s.points.filter(function (p) { return p.type === 'objet' && p.requis !== false; });
    if (req.length) hud.appendChild(h('span', { text: t('objetsHud', { a: req.length - C.objetsManquants(s, etat.session).length, b: req.length }) }));
    if (s.audio && medias[s.audio.id]) {
      hud.appendChild(h('button', { type: 'button', text: sonScene.paused ? t('ecouter') : t('reecouter'), title: s.audioBoucle ? 'Son d’ambiance' : 'Narration de la scène', onclick: function () { jouerSon(sonScene, s.audio, s.audioBoucle).then(function () { majHUD(); }); } }));
    }
    if (etat.sc.tempsLimite && !etat.session.termine) { hud.appendChild(h('span', { 'class': 'chrono-jeu', title: t('tempsRestant') })); setTimeout(ticChrono, 0); }
    if (etat.attente) hud.appendChild(h('span', { 'class': 'attente', text: t('attente') }));
    if (LECTURE && C.adresseRelais(PARAMS, location)) hud.appendChild(h('button', { type: 'button', 'class': classe.ws ? 'actif' : '', title: classe.ws && !classe.prof ? t('profAbsent') : '', text: classe.code ? t('classeConnectee', { c: classe.code }) + (classe.ws ? (classe.prof ? ' ✓' : ' …') : ' ✕') : t('classe'), onclick: fenetreClasse }));
    if (C.TYPES_MEDIA[s.mediaType].video) {
      hud.appendChild(h('button', { type: 'button', text: t('video'), onclick: function () {
        video.muted = false;
        if (video.paused) video.play().catch(function () {}); else video.pause();
      } }));
    }
  }

  /* ---------- Dialogues (DOM hors VR, panneau 3D en VR) ---------- */
  var toastMin = null;
  function message(texte) {
    if (estVR()) { panneau3D('', texte, [{ texte: t('ok') }]); return; }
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
      h('div', { 'class': 'choix-dialogue' }, boutons.map(function (b, i) {
        return h('button', { type: 'button', 'class': i === 0 && boutons.length === 1 ? 'primary' : '', text: b.texte, onclick: function () { fermerDialogue(); if (b.action) b.action(); } });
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
    var titre3D = titre ? texte3D(titre, { largeur: 2.2, taille: 0.095, gras: true }) : null;
    var corps3D = texte3D(texte || '', { largeur: 2.2, taille: 0.075, couleur: '#dfe7ee' });
    var boutons3D = boutons.map(function (b) { return texte3D(b.texte, { largeur: 2.2, taille: 0.07, fond: '#2c3842', classe: 'clickable', maxLignes: 3 }); });
    var hauteur = 0.24 + (titre3D ? titre3D.hauteur + 0.06 : 0) + (texte ? corps3D.hauteur + 0.08 : 0) + boutons3D.reduce(function (t, b) { return t + b.hauteur + 0.06; }, 0);
    var racine = h('a-entity', { position: (pos.x + dir.x * 2.2) + ' ' + pos.y + ' ' + (pos.z + dir.z * 2.2), 'face-camera': '' });
    racine.appendChild(h('a-plane', { width: '2.4', height: String(hauteur), color: '#1a2229', material: 'shader: flat; opacity: .96' }));
    var y = hauteur / 2 - 0.12;
    function poser(el, z) { el.setAttribute('position', '0 ' + (y - el.hauteur / 2) + ' ' + z); racine.appendChild(el); y -= el.hauteur; }
    if (titre3D) { poser(titre3D, 0.01); y -= 0.06; }
    if (texte) { poser(corps3D, 0.01); y -= 0.08; }
    boutons3D.forEach(function (bt, i) {
      var b = boutons[i];
      bt.addEventListener('mouseenter', function () { bt.redessiner('#4aa3ff'); });
      bt.addEventListener('mouseleave', function () { bt.redessiner('#2c3842'); });
      bt.addEventListener('click', function () { vider(panneau3d); if (b.action) b.action(); });
      poser(bt, 0.02); y -= 0.06;
    });
    panneau3d.appendChild(racine);
  }

  /* ---------- Interface (modèle de l'éditeur SimFP VR : liste à gauche, onglets à droite) ---------- */
  var ONGLETS = [['scenario', 'Scénario'], ['scenes', 'Scènes et points'], ['verification', 'Vérification'], ['apercu', '▶ Prévisualisation'], ['resultats', '📊 Résultats']];
  function rafraichir() {
    if (LECTURE) { majHUD(); afficherScene(); return; }
    if (document.body.dataset.vue === 'galerie') { rendreScenarios(); return; }
    rendreStatut();
    rendreOnglets();
    var o = etat.onglet;
    $('#onglet-scenario').hidden = o !== 'scenario';
    $('#onglet-verification').hidden = o !== 'verification';
    $('#onglet-resultats').hidden = o !== 'resultats';
    if (o === 'resultats') rendreResultats();
    $('#onglet-scenes').hidden = o !== 'scenes' && o !== 'apercu';
    $('#barre-apercu').hidden = o !== 'apercu';
    if (o === 'scenario') rendreOngletScenario();
    if (o === 'verification') rendreVerification();
    if (o === 'scenes' || o === 'apercu') {
      rendreBande();
      rendreOutils();
      rendreProprietes();
      rendreVide();
      majHUD();
      afficherScene();
    }
  }
  function changerOnglet(o) {
    if (o === etat.onglet) return;
    if (o === 'apercu') {
      var pbs = C.valider(etat.sc);
      if (pbs.some(function (x) { return x.niveau === 'erreur'; })) { etat.onglet = 'verification'; rafraichir(); message('Corrigez les erreurs avant de prévisualiser.'); return; }
      etat.onglet = o; jouer(); redimensionner(); return;
    }
    if (etat.mode === 'play') { etat.onglet = o; editer(); } else { etat.onglet = o; rafraichir(); }
    if (o === 'scenes') redimensionner();
  }
  /* A-Frame calcule la taille de son canevas : il faut le prévenir quand l'onglet redevient visible. */
  function redimensionner() { setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 30); }
  function compterPbs() {
    var pbs = C.valider(etat.sc);
    return { pbs: pbs, erreurs: pbs.filter(function (x) { return x.niveau === 'erreur'; }).length, avert: pbs.filter(function (x) { return x.niveau === 'avert'; }).length };
  }
  function rendreStatut() {
    var st = $('#statut'), n = compterPbs(), nb = etat.sc.scenes.length;
    vider(st);
    st.appendChild(h('span', { text: etat.sc.titre || 'Sans titre' }));
    st.appendChild(h('span', { 'class': 'badge neutre nb-scenes', text: nb + (nb > 1 ? ' scènes' : ' scène') }));
    st.appendChild(h('span', { 'class': 'badge ok', text: '✓ Enregistré dans ce navigateur' }));
    if (n.erreurs) st.appendChild(h('span', { 'class': 'badge error', style: 'cursor:pointer', text: n.erreurs + (n.erreurs > 1 ? ' erreurs' : ' erreur'), onclick: function () { changerOnglet('verification'); } }));
    else st.appendChild(h('span', { 'class': 'badge ok', text: 'Aucune erreur' }));
    if (n.avert) st.appendChild(h('span', { 'class': 'badge warn', style: 'cursor:pointer', text: n.avert + (n.avert > 1 ? ' avertissements' : ' avertissement'), onclick: function () { changerOnglet('verification'); } }));
  }
  function rendreOnglets() {
    var t = $('#onglets');
    vider(t);
    ONGLETS.forEach(function (x) {
      t.appendChild(h('button', { type: 'button', role: 'tab', 'aria-selected': String(etat.onglet === x[0]), 'class': etat.onglet === x[0] ? 'active' : '', text: x[1], onclick: function () { changerOnglet(x[0]); } }));
    });
  }
  function programmesOfferts() {
    var programmes = PROGRAMMES.slice();
    mes.liste.forEach(function (e) { var p = programmeE(e); if (programmes.indexOf(p) < 0) programmes.splice(programmes.length - 1, 0, p); });
    return programmes;
  }
  function selectProgrammes(valeur, surChange) {
    var programmes = programmesOfferts();
    var sel = h('select', { onchange: function (ev) { surChange(ev.target.value); } }, programmes.map(function (p) { return h('option', { value: p, text: p }); }));
    sel.value = valeur;
    return sel;
  }
  /* Page d'accueil : une tuile par scénario; un clic ouvre l'éditeur (comme dans la Simulation 3D). */
  function tuile(o) {
    var image = h('div', { 'class': 'tuile-image' + (o.sphere ? ' sphere' : '') }, o.image ? [] : [h('span', { 'aria-hidden': 'true', text: o.icone || '📷' })]);
    if (o.image) image.style.backgroundImage = 'url("' + o.image + '")';
    return h('article', { 'class': 'tuile-scenario' + (o.biblio ? ' biblio' : '') }, [image, h('div', { 'class': 'tuile-corps' }, [
      h('p', { 'class': 'tuile-rubrique', text: String(o.programme || 'Autre programme').replace(/\s*\(DEP.*\)$/, '') }),
      h('h3', {}, [h('button', { type: 'button', text: o.titre || 'Sans titre', onclick: o.ouvrir })]),
      h('p', { 'class': 'tuile-resume', text: o.resume }),
      h('p', { 'class': 'tuile-pied', text: o.pied })
    ].concat(o.liens ? [h('div', { 'class': 'tuile-liens' }, o.liens)] : [], o.modifier ? [h('div', { 'class': 'tuile-actions' }, [h('button', { type: 'button', 'class': 'primary', text: '✏️ Modifier', onclick: o.modifier })])] : []))]);
  }
  /* Teacher area: the tile opens the editor; « ▶ Essayer » launches the scenario as the student will see it. */
  function jouerScenario(e) {
    if (!e.sc) { ouvrirScenario(e.id); return; } // protected: its password first, in the editor
    // Incomplete (no scene, broken link…): say why here, with a way to fix it or delete it, instead of a dead end in the student page
    var pbs = C.valider(e.sc).filter(function (x) { return x.niveau === 'erreur'; });
    if (pbs.length) {
      fenetre('Scénario incomplet', [h('p', { text: '« ' + (titreE(e) || 'Sans titre') + ' » ne peut pas encore être joué :' }), h('ul', {}, pbs.map(function (x) { return h('li', { text: x.message }); }))], [
        h('button', { type: 'button', 'class': 'primary', text: 'Ouvrir dans l’éditeur', onclick: function () { fermerFenetre(); ouvrirScenario(e.id); } }),
        h('button', { type: 'button', 'class': 'danger', text: 'Supprimer ce scénario', onclick: function () { fermerFenetre(); supprimer(e); } }),
        h('button', { type: 'button', text: 'Fermer', onclick: fermerFenetre })
      ]);
      return;
    }
    try { ecrireListe(); } catch (err) { /* rien */ }
    window.open('./scenarios.html?jouer=' + encodeURIComponent(e.id), '_blank', 'noopener');
  }
  function tuileScenario(e) {
    var s = e.sc && (C.trouverScene(e.sc, e.sc.depart) || e.sc.scenes[0]), m = s && s.media && medias[s.media.id], n = nbScenesE(e), T = s && C.TYPES_MEDIA[s.mediaType];
    return tuile({
      titre: (e.coffre ? (verrouille(e) ? '🔒 ' : '🔓 ') : '') + (titreE(e) || 'Sans titre'), programme: programmeE(e),
      image: m && !T.video ? m.url : '', sphere: !!(T && T.sphere), icone: e.sc ? (T && T.video ? '🎬' : '📷') : '🔒',
      resume: !e.sc ? 'Scénario protégé par un mot de passe.' : (e.sc.description || 'Aucune description. Ajoutez-en une dans l’onglet « Scénario ».'),
      pied: n + (n > 1 ? ' scènes' : ' scène') + ' · modifié le ' + dateCourte(e.modifie),
      ouvrir: function () { ouvrirScenario(e.id); },
      liens: [h('button', { type: 'button', 'class': 'lien', text: '✏️ Modifier', onclick: function () { ouvrirScenario(e.id); } }), h('button', { type: 'button', 'class': 'lien', text: '▶ Essayer', title: 'Lancer le scénario comme l’élève le verra', onclick: function () { jouerScenario(e); } }), h('button', { type: 'button', 'class': 'lien', text: '🗑️ Supprimer', title: 'Supprimer ce scénario de ce navigateur', onclick: function () { supprimer(e); } })]
    });
  }
  var rendu = 0;
  /* A section of the home page with an arrow to fold it (remembered in this browser, same keys as the 3D tool). */
  function sectionRepliable(cle, titre, nombre, aide, contenu) {
    var ferme = false; try { ferme = localStorage.getItem('simfp.section.' + cle) === '0'; } catch (e) { /* rien */ }
    var sec = h('section', { 'class': 'section-tuiles' + (ferme ? ' fermee' : '') });
    var bouton = h('button', { type: 'button', 'class': 'replier', 'aria-expanded': ferme ? 'false' : 'true', title: ferme ? 'Afficher la section' : 'Réduire la section',
      onclick: function () { try { localStorage.setItem('simfp.section.' + cle, ferme ? '1' : '0'); } catch (e) { /* rien */ } rendreScenarios(); } },
      [h('span', { 'aria-hidden': 'true', text: ferme ? '▸' : '▾' }), h('h2', { text: titre }), h('span', { 'class': 'muted', text: '(' + nombre + ')' })]);
    sec.appendChild(h('div', { 'class': 'galerie-titre' }, [bouton, aide && !ferme ? h('span', { 'class': 'muted small', text: aide }) : null]));
    if (!ferme) sec.appendChild(contenu());
    return sec;
  }
  function rendreScenarios() {
    if (LECTURE || document.body.dataset.vue !== 'galerie') return;
    var c = $('#galerie'), tour = ++rendu;
    if (filtre !== TOUS && programmesOfferts().indexOf(filtre) < 0) filtre = TOUS; // valeur inconnue (venue de l'autre page)
    var dedans = function (p) { return filtre === TOUS || (p || 'Autre programme') === filtre; };
    var choix = h('select', { onchange: function (ev) { choisirFiltre(ev.target.value); rendreScenarios(); } }, [TOUS].concat(programmesOfferts()).map(function (p) { return h('option', { value: p, text: p }); }));
    choix.value = filtre;
    var liste = mes.liste.filter(function (e) { return dedans(programmeE(e)); }).sort(function (a, b) { return b.modifie - a.modifie; });
    var zoneBiblio = h('div', {});
    vider(c);
    c.appendChild(h('header', { 'class': 'galerie-tete' }, [
      h('div', {}, [h('h1', { text: 'Scénarios 360°' }), h('p', { text: 'Cliquez sur une tuile pour modifier le scénario; « ▶ Essayer » le lance comme l’élève le verra.' })]),
      h('div', { 'class': 'gestes' }, [
        h('label', { 'class': 'filter' }, ['Programme (DEP)', choix]),
        h('button', { type: 'button', text: 'Importer', title: 'Ajouter un scénario reçu d’un collègue (.zip)', onclick: function () { $('#f-ouvrir').click(); } }),
        h('button', { id: 'b-nouveau', type: 'button', 'class': 'primary', text: '＋ Nouveau', onclick: assistant })
      ])
    ]));
    c.appendChild(sectionRepliable('miens', 'Mes scénarios', liste.length, '', function () {
      return liste.length ? h('div', { 'class': 'grille-tuiles' }, liste.map(tuileScenario))
        : h('p', { 'class': 'muted', text: (filtre === TOUS ? 'Aucun scénario pour l’instant.' : 'Aucun scénario dans ce programme.') + ' Cliquez sur « ＋ Nouveau », en haut à droite, pour en créer un.' });
    }));
    c.appendChild(zoneBiblio);
    c.appendChild(h('footer', { 'class': 'galerie-pied' }, [
      h('p', { 'class': 'muted small', text: '💾 Les scénarios sont enregistrés dans ce navigateur seulement. Exportez-les pour les garder en sécurité ou les donner à un collègue.' }),
      h('button', { type: 'button', text: 'Ajouter l’exemple', onclick: chargerExemple }),
      h('button', { type: 'button', text: 'Tout exporter', onclick: toutExporter }),
      h('button', { type: 'button', title: 'Mot de passe des TI', text: '🔑 Mot de passe TI', onclick: panneauTI })
    ]));
    chargerIndexBiblio().then(function (tous) {
      if (tour !== rendu) return;
      // L’original reste toujours dans la bibliothèque : un clic en fait une copie dans « Mes scénarios ».
      var du = tous.filter(function (x) { return dedans(x.programme); });
      if (!du.length) return;
      zoneBiblio.appendChild(sectionRepliable('partages360', 'Bibliothèque partagée', du.length, 'Un clic copie le scénario chez vous, prêt à modifier.', function () { return h('div', { 'class': 'grille-tuiles' }, du.map(function (x) {
        var el = tuile({ biblio: true, titre: x.titre, programme: x.programme, image: x.vignette ? './bibliotheque-360/' + x.vignette : '', resume: x.description || 'Scénario prêt à utiliser.',
          pied: x.scenes + (x.scenes > 1 ? ' scènes' : ' scène') + ' · ' + taille(x.taille),
          ouvrir: function () {
            el.classList.add('charge'); message('Téléchargement de « ' + x.titre + ' »…');
            copierDeBiblio(x).catch(function (err) { el.classList.remove('charge'); message(err.message); });
          },
          liens: [h('a', { href: lienEleves(x.fichier), text: '▶ Jouer', title: 'Ouvrir en mode élève' }), h('a', { href: '#', text: '🔗 Lien élèves', onclick: function (ev) { ev.preventDefault(); copierLienEleves(x.fichier); } })] });
        return el;
      })); }));
    });
  }
  function idHistorique() { return (history.state && history.state.simfp360) || null; }
  function montrerGalerie() {
    if (etat.mode === 'play') { etat.onglet = 'scenes'; editer(); }
    fermerDialogue(); arreterEnregistrement(); arreterSons(); video.pause();
    clearTimeout(minuterie); ecrireListe();
    mes.courant = null; etat.pointId = null; etat.outil = null;
    document.body.dataset.vue = 'galerie';
    if (idHistorique()) history.replaceState(null, '');
    rendreScenarios();
    $('#galerie').scrollTop = 0;
  }
  /* ---------- Traductions (saisie par l'enseignant) ---------- */
  function langueSaisie() { var lg = etat.langueSaisie || 'fr'; return lg !== 'fr' && (etat.sc.langues || []).indexOf(lg) >= 0 ? lg : 'fr'; }
  /* Champ de texte qui modifie l'original (français) ou la traduction de la langue de saisie. */
  function champTraduit(obj, cle, tag, attrs, apres, defaut) {
    var lg = langueSaisie(), trad = lg !== 'fr';
    var a = {};
    Object.keys(attrs || {}).forEach(function (k) { a[k] = attrs[k]; });
    a.value = trad ? ((obj.i18n && obj.i18n[lg] && obj.i18n[lg][cle]) || '') : (obj[cle] || '');
    if (trad) { a.placeholder = obj[cle] || ''; a.title = 'Français : ' + (obj[cle] || '(vide)'); a['class'] = ((a['class'] || '') + ' traduit').trim(); a.lang = lg; }
    a.onchange = function (e) {
      var v = e.target.value;
      if (trad) {
        obj.i18n = obj.i18n || {};
        if (v.trim()) { obj.i18n[lg] = obj.i18n[lg] || {}; obj.i18n[lg][cle] = v; }
        else if (obj.i18n[lg]) { delete obj.i18n[lg][cle]; if (!Object.keys(obj.i18n[lg]).length) delete obj.i18n[lg]; }
        if (!Object.keys(obj.i18n).length) delete obj.i18n;
      } else obj[cle] = v || defaut || '';
      sauver();
      if (apres) apres();
    };
    return h(tag, a);
  }
  function barreLangues() {
    var autres = etat.sc.langues || [];
    if (!autres.length) return null;
    var lg = langueSaisie();
    var boutons = ['fr'].concat(autres).map(function (x) {
      var manq = x === 'fr' ? 0 : C.traductionsManquantes(etat.sc, x);
      return h('button', { type: 'button', 'class': x === lg ? 'primary petit' : 'petit', title: x === 'fr' ? 'Texte original' : (manq ? manq + ' texte(s) à traduire' : 'Tout est traduit'), text: C.LANGUES[x] + (x === 'fr' ? '' : manq ? ' (' + manq + ')' : ' ✔'), onclick: function () { etat.langueSaisie = x; rafraichir(); } });
    });
    var barre = h('div', { 'class': 'barre-langues' }, [h('span', { 'class': 'small', text: '🌐 Saisie :' })].concat(boutons));
    if (lg !== 'fr' && window.Translator && C.traductionsManquantes(etat.sc, lg)) {
      barre.appendChild(h('button', { type: 'button', 'class': 'petit', text: '✨ Traduire automatiquement les textes vides', title: 'Traduction du navigateur, sur l’ordinateur : relisez ensuite chaque texte', onclick: function (ev) { traduireAuto(lg, ev.target); } }));
    }
    return barre;
  }
  /* Traduction automatique avec l'outil intégré au navigateur (Chrome récent), sans envoyer le texte ailleurs. */
  function traduireAuto(lg, bouton) {
    bouton.disabled = true; bouton.textContent = 'Préparation de la traduction…';
    window.Translator.create({ sourceLanguage: 'fr', targetLanguage: lg }).then(function (tr) {
      var aFaire = C.textesATraduire(etat.sc).filter(function (x) { var o = x[0]; return !(o.i18n && o.i18n[lg] && o.i18n[lg][x[1]]); });
      var n = 0;
      return aFaire.reduce(function (p, x) {
        return p.then(function () { return tr.translate(String(x[0][x[1]])).then(function (v) {
          var o = x[0]; o.i18n = o.i18n || {}; o.i18n[lg] = o.i18n[lg] || {}; o.i18n[lg][x[1]] = v; n++;
          bouton.textContent = 'Traduction… ' + n + ' / ' + aFaire.length;
        }); });
      }, Promise.resolve()).then(function () { sauver(); rafraichir(); message(n + ' texte(s) traduit(s) en ' + C.LANGUES[lg] + '. Relisez-les avant de donner le scénario aux élèves.'); });
    }).catch(function () { bouton.disabled = false; bouton.textContent = '✨ Traduire automatiquement les textes vides'; message('La traduction automatique n’est pas disponible dans ce navigateur.'); });
  }
  function rendreOngletScenario() {
    var o = $('#onglet-scenario'), sc = etat.sc, e = entreeCourante();
    vider(o);
    o.appendChild(h('label', { text: 'Titre', style: 'margin-top:0' }));
    var bl = barreLangues(); if (bl) o.insertBefore(bl, o.firstChild);
    o.appendChild(champTraduit(sc, 'titre', 'input', { type: 'text' }, rafraichir, 'Mon scénario'));
    o.appendChild(h('label', { text: 'Programme de formation (DEP)' }));
    o.appendChild(selectProgrammes(programmeDe(sc), function (v) { sc.programme = v === 'Autre programme' ? '' : v; if (filtre !== TOUS) choisirFiltre(programmeDe(sc)); sauver(); rafraichir(); }));
    o.appendChild(h('label', { text: 'Description (pour les collègues et la bibliothèque)' }));
    o.appendChild(champTraduit(sc, 'description', 'textarea', { placeholder: 'Ex. : L’élève entre dans la chambre, repère le matériel et choisit la bonne première action.' }));
    var av = repli('scenario', 'Réglages avancés', 'note de passage, temps limite, langues');
    o.appendChild(av);
    av.appendChild(h('div', { 'class': 'ligne', style: 'margin-top:12px; align-items:flex-end' }, [
      h('div', {}, [h('label', { text: 'Seuil de réussite (%)', style: 'margin-top:0' }),
        h('input', { type: 'number', min: '0', max: '100', step: '5', value: sc.seuil != null ? String(sc.seuil) : '', placeholder: String(C.SEUIL_REUSSITE), style: 'width:8em', onchange: function (ev) { var v = ev.target.value.trim(); if (v === '' || !isFinite(Number(v))) delete sc.seuil; else sc.seuil = Math.max(0, Math.min(100, Math.round(Number(v)))); sauver(); } })]),
      h('div', {}, [h('label', { text: 'Temps limite (minutes)', style: 'margin-top:0' }),
        h('input', { type: 'number', min: '0', step: '0.5', value: sc.tempsLimite != null ? String(sc.tempsLimite) : '', placeholder: 'aucun', style: 'width:8em', onchange: function (ev) { var v = Number(ev.target.value); if (!ev.target.value.trim() || !isFinite(v) || v <= 0) delete sc.tempsLimite; else sc.tempsLimite = Math.round(v * 10) / 10; sauver(); } })])
    ]));
    av.appendChild(h('label', { text: 'Langues offertes à l’élève' }));
    av.appendChild(h('div', { 'class': 'ligne' }, [h('label', { 'class': 'case', style: 'margin:0' }, [h('input', { type: 'checkbox', checked: true, disabled: true }), 'Français (original)'])].concat(['en', 'es'].map(function (lg) {
      return h('label', { 'class': 'case', style: 'margin:0' }, [h('input', { type: 'checkbox', checked: (sc.langues || []).indexOf(lg) >= 0, onchange: function (e) {
        var l = (sc.langues || []).filter(function (x) { return x !== lg; });
        if (e.target.checked) l.push(lg);
        if (l.length) sc.langues = l; else delete sc.langues;
        if (e.target.checked) etat.langueSaisie = lg;
        sauver(); rafraichir();
      } }), C.LANGUES[lg]]);
    }))));
    av.appendChild(h('p', { 'class': 'muted small', text: 'Cochez une langue, puis choisissez-la dans « 🌐 Saisie » (ici ou dans « Scènes et points ») : les champs de texte servent alors à écrire la traduction, avec le français en indice. L’élève choisit sa langue au départ ; un texte non traduit reste en français. Les sons ne sont pas traduits.' }));
    av.appendChild(h('p', { 'class': 'muted small', text: 'Les points se règlent sur chaque choix de réponse et chaque objet à trouver (onglet « Scènes et points »). Par défaut : 1 point par bonne réponse du premier coup et 1 point par objet. Une erreur critique fait échouer, peu importe la note.' }));
    var nb = { navigation: 0, objet: 0, info: 0, question: 0 };
    sc.scenes.forEach(function (s) { s.points.forEach(function (p) { nb[p.type]++; }); });
    o.appendChild(h('div', { 'class': 'card' }, [
      h('h2', { text: 'Contenu' }),
      h('div', { 'class': 'muted', text: sc.scenes.length + ' scène(s) · ' + nb.navigation + ' passage(s) · ' + nb.objet + ' objet(s) à trouver · ' + nb.info + ' information(s) · ' + nb.question + ' question(s)' }),
      h('div', { 'class': 'ligne', style: 'margin-top:12px' }, [
        h('button', { type: 'button', 'class': 'primary', text: 'Modifier les scènes et les points →', onclick: function () { changerOnglet('scenes'); } }),
        h('button', { type: 'button', text: '▶ Prévisualiser', onclick: function () { changerOnglet('apercu'); } })
      ])
    ]));
    if (e) o.appendChild(h('div', { 'class': 'card' }, [
      h('h2', { text: 'Gérer ce scénario' }),
      h('div', { 'class': 'ligne' }, [
        h('button', { type: 'button', text: 'Dupliquer', onclick: function () { dupliquer(e); fermerFenetre(); } }),
        h('button', { type: 'button', text: 'Exporter (.zip)', onclick: exporter }),
        h('button', { type: 'button', 'class': 'danger', text: 'Supprimer ce scénario', onclick: function () { supprimer(e); } })
      ])
    ]));
    if (e) o.appendChild(carteProtection(e));
  }
  var resultatsTous = false;
  function rendreResultats() {
    var o = $('#onglet-resultats');
    vider(o);
    var tous = lireResultats();
    var liste = resultatsTous ? tous : tous.filter(function (r) { return r.scenario === etat.sc.titre; });
    var st = C.statsResultats(liste);
    o.appendChild(h('div', { 'class': 'ligne', style: 'justify-content:space-between' }, [
      h('div', { 'class': 'ligne' }, [
        h('label', { 'class': 'case', style: 'margin:0' }, [h('input', { type: 'radio', name: 'portee', checked: !resultatsTous, onchange: function () { resultatsTous = false; rendreResultats(); } }), 'Ce scénario']),
        h('label', { 'class': 'case', style: 'margin:0' }, [h('input', { type: 'radio', name: 'portee', checked: resultatsTous, onchange: function () { resultatsTous = true; rendreResultats(); } }), 'Tous les scénarios (' + tous.length + ')'])
      ]),
      h('div', { 'class': 'ligne' }, [
        h('button', { type: 'button', 'class': 'primary', text: '📥 Importer des résultats', title: 'Les fichiers .json que les élèves vous ont remis (vous pouvez en choisir plusieurs à la fois)', onclick: function () { $('#f-resultats').click(); } }),
        h('button', { type: 'button', text: '📊 Exporter pour Excel', disabled: !liste.length, onclick: function () { exporterCsv(liste); } }),
        h('button', { type: 'button', 'class': 'danger', text: 'Effacer', disabled: !liste.length, onclick: function () {
          if (!confirm('Effacer ' + liste.length + ' résultat(s) de ce navigateur ? Exportez-les d’abord pour les garder.')) return;
          var ids = {}; liste.forEach(function (r) { ids[r.id] = true; });
          ecrireResultats(tous.filter(function (r) { return !ids[r.id]; })); rendreResultats();
        } })
      ])
    ]));
    if (!liste.length) {
      o.appendChild(h('div', { 'class': 'card' }, [
        h('h2', { text: 'Aucun résultat pour l’instant' }),
        h('p', { text: 'Comment rassembler les résultats de vos élèves :' }),
        h('ol', {}, [
          h('li', { text: 'Donnez le « Lien élèves » (bibliothèque) ou utilisez « Essayer ». L’élève écrit son nom au départ.' }),
          h('li', { text: 'À la fin, l’élève clique sur « 📤 Envoyer mon résultat à l’enseignant » et vous remet le petit fichier (Moodle, Teams, courriel).' }),
          h('li', { text: 'Ici, « 📥 Importer des résultats » : choisissez tous les fichiers d’un coup. Les doublons sont ignorés.' })
        ]),
        h('p', { 'class': 'muted small', text: 'Les tentatives faites sur cet ordinateur ou ce casque s’ajoutent toutes seules. Avec le paquet Moodle (SCORM), les notes vont aussi dans le carnet de notes de Moodle.' })
      ]));
      return;
    }
    function tuile(valeur, libelle) { return h('div', { 'class': 'tuile' }, [h('strong', { text: valeur }), h('span', { text: libelle })]); }
    o.appendChild(h('div', { 'class': 'tuiles' }, [
      tuile(String(st.tentatives), st.tentatives > 1 ? 'tentatives' : 'tentative'),
      tuile(String(st.eleves), st.eleves > 1 ? 'élèves' : 'élève'),
      tuile(st.moyenne + ' %', 'note moyenne'),
      tuile(st.reussite + ' %', 'de réussite'),
      tuile(String(st.critiques), 'avec erreur critique'),
      tuile(duree(st.dureeMoyenne), 'durée moyenne')
    ]));
    if (!resultatsTous && st.questions.length) {
      o.appendChild(h('h2', { text: 'Questions, de la plus difficile à la plus facile' }));
      o.appendChild(h('p', { 'class': 'muted small', text: 'Réussite du premier coup, sur la première réponse de chaque tentative.' }));
      o.appendChild(h('table', { 'class': 'tableau' }, [h('tr', {}, [h('th', { text: 'Question' }), h('th', { text: 'Réussie du premier coup' }), h('th', { text: 'Erreur la plus fréquente' })])].concat(st.questions.map(function (q) {
        return h('tr', {}, [
          h('td', {}, [h('div', { text: q.question }), h('div', { 'class': 'muted small', text: q.scene })]),
          h('td', {}, [h('div', { 'class': 'barre' }, [h('span', { style: 'width:' + q.taux + '%; background:' + (q.taux >= 70 ? 'var(--ok)' : q.taux >= 40 ? 'var(--warn)' : 'var(--error)') })]), h('div', { 'class': 'small', text: q.taux + ' % (' + q.premierCoup + ' / ' + q.n + ')' })]),
          h('td', { 'class': 'small', text: q.erreurFrequente ? (q.erreurFrequente.critique ? '⚠ ' : '') + q.erreurFrequente.texte + ' (' + q.erreurFrequente.n + ')' : '—' })
        ]);
      }))));
    }
    o.appendChild(h('h2', { text: 'Tentatives' }));
    o.appendChild(h('table', { 'class': 'tableau' }, [h('tr', {}, [h('th', { text: 'Élève' }), h('th', { text: 'Date' })].concat(resultatsTous ? [h('th', { text: 'Scénario' })] : [], [h('th', { text: 'Note' }), h('th', { text: 'Résultat' }), h('th', { text: 'Durée' }), h('th', { text: '' })]))].concat(liste.map(function (r) {
      return h('tr', {}, [h('td', { text: r.eleve }), h('td', { 'class': 'small', text: dateCourte(r.date) })].concat(resultatsTous ? [h('td', { 'class': 'small', text: r.scenario })] : [], [
        h('td', { text: r.pourcent + ' %', title: r.gagne + ' / ' + r.maximum + ' points' }),
        h('td', {}, [h('span', { 'class': 'badge ' + (r.reussi ? 'ok' : 'error'), text: r.reussi ? 'Réussi' : (r.critiques ? 'Erreur critique' : r.tempsEcoule ? 'Temps écoulé' : 'À revoir') })]),
        h('td', { 'class': 'small', text: duree(r.duree) }),
        h('td', {}, [h('button', { type: 'button', 'class': 'petit', text: 'Détail', onclick: function () { detailResultat(r); } })])
      ]));
    }))));
  }
  function duree(ms) { if (!ms) return '—'; var s = Math.round(ms / 1000); return Math.floor(s / 60) + ' min ' + ('0' + s % 60).slice(-2) + ' s'; }
  function detailResultat(r) {
    fenetre(r.eleve + ' · ' + r.scenario, [
      h('p', {}, [h('span', { 'class': 'badge ' + (r.reussi ? 'ok' : 'error'), text: r.reussi ? 'Réussi' : 'À revoir' }), ' ' + r.pourcent + ' % · ' + r.gagne + ' / ' + r.maximum + ' points · seuil ' + r.seuil + ' % · ' + duree(r.duree) + ' · ' + dateCourte(r.date)]),
      r.tempsEcoule ? h('p', { text: '⏱ Temps écoulé : le scénario s’est arrêté.' }) : null,
      h('table', { 'class': 'tableau' }, [h('tr', {}, [h('th', { text: 'Question' }), h('th', { text: 'Réponse' }), h('th', { text: 'Points' })])].concat(r.reponses.map(function (x) {
        return h('tr', {}, [h('td', {}, [h('div', { text: x.question }), h('div', { 'class': 'muted small', text: x.scene })]), h('td', { text: (x.critique ? '⚠ Erreur critique · ' : '') + x.choix + (x.correct ? ' ✔' : '') }), h('td', { text: (x.points > 0 ? '+' : '') + x.points })]);
      }))),
      h('p', { 'class': 'muted small', text: 'Objets trouvés : ' + r.objetsTrouves + ' / ' + r.objetsTotal + ' · Parcours : ' + (r.parcours || []).join(' → ') })
    ].filter(Boolean), [h('span', { 'class': 'espace' }), h('button', { type: 'button', text: 'Fermer', onclick: fermerFenetre })]);
  }
  function exporterCsv(liste) {
    function champ(v) { var t = String(v == null ? '' : v); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }
    var tete = ['Date', 'Élève', 'Programme', 'Scénario', 'Note (%)', 'Points', 'Maximum', 'Seuil (%)', 'Résultat', 'Erreurs critiques', 'Temps écoulé', 'Durée (s)', 'Objets trouvés', 'Réponses (première de chaque question)'];
    var lignes = liste.map(function (r) {
      var vus = {}, premieres = r.reponses.filter(function (x) { if (vus[x.questionId]) return false; vus[x.questionId] = true; return true; });
      return [dateCourte(r.date), r.eleve, r.programme, r.scenario, r.pourcent, r.gagne, r.maximum, r.seuil, r.reussi ? 'Réussi' : 'À revoir', r.critiques, r.tempsEcoule ? 'oui' : '', Math.round((r.duree || 0) / 1000), r.objetsTrouves + '/' + r.objetsTotal,
        premieres.map(function (x) { return x.question + ' → ' + x.choix + ' (' + x.points + ')'; }).join(' | ')].map(champ).join(';');
    });
    telecharger('resultats-360-' + new Date().toISOString().slice(0, 10) + '.csv', new Blob(['\ufeff' + [tete.join(';')].concat(lignes).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  }
  function importerResultats(fichiers) {
    var n = 0, invalides = 0;
    Promise.all(Array.prototype.map.call(fichiers, function (f) {
      return f.text().then(function (t) { try { var l = C.lireFichierResultats(t); if (!l.length) invalides++; n += ajouterResultats(l); } catch (e) { invalides++; } });
    })).then(function () {
      message(n + ' résultat(s) ajouté(s)' + (invalides ? ' · ' + invalides + ' fichier(s) ignoré(s) : ce ne sont pas des résultats 360°' : '') + '.');
      rafraichir();
    });
  }
  function rendreVerification() {
    var o = $('#onglet-verification'), n = compterPbs();
    vider(o);
    if (!n.pbs.length) { o.appendChild(h('p', { 'class': 'ok', text: '✔ Aucun problème détecté. Le scénario est prêt à être joué.' })); return; }
    o.appendChild(h('p', { 'class': 'muted', text: 'Les erreurs (✘) empêchent de jouer le scénario. Cliquez sur une ligne pour aller à la scène.' }));
    n.pbs.forEach(function (x) {
      o.appendChild(h('div', { 'class': 'pb' + (x.niveau === 'avert' ? ' avert' : ''), text: (x.niveau === 'erreur' ? '✘ ' : '⚠ ') + x.message, onclick: function () { if (x.sceneId) { etat.sceneId = x.sceneId; etat.pointId = null; } changerOnglet('scenes'); } }));
    });
  }
  function rendreBande() {
    var b = $('#bande'), haut = b.scrollTop, gauche = b.scrollLeft;
    vider(b);
    etat.sc.scenes.forEach(function (s) {
      var m = s.media && medias[s.media.id], T = C.TYPES_MEDIA[s.mediaType];
      var image = h('div', { 'class': 'image', text: !m ? 'Aucun média' : (T.video ? '🎬 Vidéo' : '') });
      if (m && !T.video) image.style.backgroundImage = 'url("' + m.url + '")';
      b.appendChild(h('button', { type: 'button', 'class': 'vignette' + (s.id === etat.sceneId ? ' active' : ''), onclick: function () { etat.sceneId = s.id; etat.pointId = null; etat.outil = null; rafraichir(); } }, [
        image,
        h('div', { 'class': 'nom' }, [s.nom, s.id === etat.sc.depart ? h('span', { 'class': 'pastille', text: 'départ' }) : null, s.fin ? h('span', { 'class': 'pastille', text: 'fin' }) : null]),
        h('div', { 'class': 'meta', text: T.libelle + ' · ' + s.points.length + (s.points.length > 1 ? ' points' : ' point') })
      ]));
    });
    b.appendChild(h('button', { type: 'button', 'class': 'vignette ajout', onclick: ajouterScene }, [h('span', { style: 'font-size:26px', text: '+' }), 'Ajouter une scène']));
    b.scrollTop = haut; b.scrollLeft = gauche;
    var sa = sceneActive(), n = $('#nom-scene');
    vider(n);
    if (sa) { n.appendChild(h('strong', { text: sa.nom })); n.appendChild(h('span', { text: C.TYPES_MEDIA[sa.mediaType].libelle })); }
  }
  function rendreVide() {
    var v = $('#vide'), s = sceneActive();
    var montrer = etat.mode === 'edit' && s && !(s.media && medias[s.media.id]);
    v.hidden = !montrer;
    $('#outils').style.display = montrer ? 'none' : '';
    $('#astuce').hidden = !!montrer || etat.mode !== 'edit';
    if (!montrer) return;
    vider(v);
    v.appendChild(h('div', { 'class': 'zone' }, [
      h('div', { 'class': 'grand', text: '📷' }),
      h('h2', { text: 'Ajoutez une photo ou une vidéo à « ' + s.nom + ' »', style: 'font-size:1.2em' }),
      h('p', { text: 'Glissez un fichier ici, ou choisissez-le. Une photo 360° (format 2:1, prise avec une caméra 360° ou un téléphone en mode panorama 360°) est reconnue automatiquement. Une photo ou une vidéo ordinaire s’affiche comme un écran devant l’élève.' }),
      h('button', { type: 'button', 'class': 'primary', text: 'Choisir une photo ou une vidéo…', onclick: function () { $('#f-media').click(); } })
    ]));
  }
  function rendreOutils() {
    var o = $('#outils'), a = $('#astuce');
    vider(o);
    if (etat.mode !== 'edit') return;
    Object.keys(NOMS_OUTILS).forEach(function (t) {
      o.appendChild(h('button', { type: 'button', 'class': etat.outil === t ? 'actif' : '', 'aria-pressed': String(etat.outil === t), title: 'Ajouter : ' + NOMS_OUTILS[t], onclick: function () { etat.outil = etat.outil === t ? null : t; rendreOutils(); } }, [jeton(t), NOMS_OUTILS[t]]));
    });
    if (etat.outil) a.textContent = etat.outil === 'deplacer' ? 'Cliquez dans l’image pour déplacer le point sélectionné.' : 'Cliquez dans l’image à l’endroit voulu pour placer : ' + NOMS_OUTILS[etat.outil];
    else a.textContent = 'Glissez pour regarder autour. Pour ajouter un point, choisissez-le en bas, puis cliquez dans l’image.';
  }
  function optionsScenes(selection, vide) {
    var opts = [h('option', { value: '', text: vide })];
    etat.sc.scenes.forEach(function (s) { opts.push(h('option', { value: s.id, text: s.nom })); });
    var sel = h('select', {}, opts);
    sel.value = selection || '';
    return sel;
  }
  /* Choisir, enregistrer au micro, écouter ou retirer un son. */
  var enreg = null; // enregistrement au micro en cours
  function arreterEnregistrement() { if (enreg && enreg.rec.state !== 'inactive') enreg.rec.stop(); }
  function poserSon(obj, cle, blob, nom) {
    var ancien = obj[cle], id = 'a' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
    return enregistrerMedia(id, blob).then(function () {
      obj[cle] = { id: id, nom: nom, mime: blob.type || '' };
      if (ancien) mediasInutilises();
      sauver(); rafraichir();
    });
  }
  function widgetSon(obj, cle, libelle) {
    var m = obj[cle], dispo = m && medias[m.id];
    var enCours = enreg && enreg.obj === obj && enreg.cle === cle;
    var boite = h('div', { 'class': 'son' });
    boite.appendChild(h('label', { text: libelle }));
    boite.appendChild(h('div', { 'class': 'muted small nom-son', text: enCours ? '● Enregistrement en cours… parlez maintenant' : (m ? '🔊 ' + m.nom + (dispo ? '' : ' (fichier manquant)') : 'Aucun son') }));
    var boutons = [];
    if (enCours) boutons.push(h('button', { type: 'button', 'class': 'primary', text: '⏹ Arrêter', onclick: arreterEnregistrement }));
    else {
      boutons.push(h('button', { type: 'button', text: m ? 'Remplacer…' : 'Fichier…', title: 'Choisir un fichier audio (MP3, M4A, WAV…)', onclick: function () { cibleSon = { obj: obj, cle: cle }; $('#f-audio').click(); } }));
      if (window.MediaRecorder && navigator.mediaDevices) boutons.push(h('button', { type: 'button', text: '🎙 Enregistrer', title: 'Enregistrer votre voix avec le micro', onclick: function () { enregistrerMicro(obj, cle); } }));
      if (dispo) boutons.push(h('button', { type: 'button', text: '▶', title: 'Écouter', onclick: function () { jouerSon(sonPoint, m, false); } }));
      if (m) boutons.push(h('button', { type: 'button', 'class': 'danger', text: '✕', title: 'Retirer le son', onclick: function () { obj[cle] = null; mediasInutilises(); sauver(); rafraichir(); } }));
    }
    boite.appendChild(h('div', { 'class': 'ligne' }, boutons));
    return boite;
  }
  var cibleSon = null;
  function enregistrerMicro(obj, cle) {
    arreterEnregistrement();
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (flux) {
      var types = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
      var type = types.filter(function (t) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0];
      var rec = new MediaRecorder(flux, type ? { mimeType: type } : undefined), morceaux = [];
      enreg = { rec: rec, obj: obj, cle: cle };
      rec.ondataavailable = function (e) { if (e.data && e.data.size) morceaux.push(e.data); };
      rec.onstop = function () {
        flux.getTracks().forEach(function (t) { t.stop(); });
        enreg = null;
        var mime = (rec.mimeType || type || 'audio/webm').split(';')[0];
        var blob = new Blob(morceaux, { type: mime });
        if (!blob.size) { rafraichir(); return; }
        poserSon(obj, cle, blob, 'enregistrement.' + (mime.indexOf('mp4') >= 0 ? 'm4a' : 'webm')).then(function () { message('Son enregistré.'); });
      };
      rec.start();
      rafraichir();
    }).catch(function () { message('Le micro n’est pas accessible. Autorisez-le dans le navigateur, ou choisissez un fichier audio.'); });
  }
  function rendreProprietes() {
    var d = $('#proprietes');
    vider(d);
    var s = sceneActive(), p = pointActif();
    if (!s) { d.appendChild(h('p', { 'class': 'muted', text: 'Ajoutez une scène pour commencer.' })); return; }
    var blP = barreLangues(); if (blP) d.appendChild(blP);
    if (p) { d.appendChild(carteProprietesPoint(s, p)); return; }
    var g = carteGuide(); if (g) d.appendChild(g);
    d.appendChild(h('h2', { text: 'Scène « ' + s.nom + ' »' }));
    d.appendChild(h('label', { text: 'Nom de la scène', style: 'margin-top:0' }));
    d.appendChild(champTraduit(s, 'nom', 'input', { type: 'text' }, rafraichir, 'Scène'));
    d.appendChild(h('label', { text: 'Média' }));
    d.appendChild(h('div', { 'class': 'ligne' }, [
      h('span', { 'class': 'muted small', style: 'flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap', text: s.media ? s.media.nom : 'aucun' }),
      h('button', { type: 'button', text: s.media ? 'Remplacer…' : 'Choisir…', onclick: function () { $('#f-media').click(); } })
    ]));
    d.appendChild(h('h2', { text: 'Points de la scène', style: 'margin-top:16px' }));
    if (!s.points.length) d.appendChild(h('p', { 'class': 'muted small', text: 'Aucun point. Choisissez une pastille au bas de l’image, puis cliquez dans l’image.' }));
    s.points.forEach(function (q) {
      d.appendChild(h('button', { type: 'button', 'class': 'point', onclick: function () { etat.pointId = q.id; etat.outil = null; rafraichir(); } }, [
        jeton(q.type), (q.libelle || '(sans nom)'), h('span', { 'class': 'muted small', style: 'margin-left:auto', text: C.TYPES_POINT[q.type].split(' ')[0] })
      ]));
    });
    var plus = repli('scene', 'Réglages de la scène', 'départ, fin, son, affichage');
    d.appendChild(plus);
    plus.appendChild(h('label', { text: 'Affichage' }));
    var sel = h('select', { onchange: function (e) { s.mediaType = e.target.value; sauver(); rafraichir(); } },
      Object.keys(C.TYPES_MEDIA).map(function (k) { return h('option', { value: k, text: C.TYPES_MEDIA[k].libelle }); }));
    sel.value = s.mediaType;
    plus.appendChild(sel);
    plus.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: s.id === etat.sc.depart, onchange: function () { etat.sc.depart = s.id; sauver(); rafraichir(); } }), 'Scène de départ']));
    plus.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: s.fin, onchange: function (e) { s.fin = e.target.checked; sauver(); rafraichir(); } }), 'Scène de fin (affiche le résultat)']));
    if (C.TYPES_MEDIA[s.mediaType].video) {
      plus.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: s.videoBoucle !== false, onchange: function (e) { s.videoBoucle = e.target.checked; if (s.videoBoucle) s.apresVideo = null; etat.cleSupport = null; sauver(); rafraichir(); } }), 'Vidéo en boucle']));
      if (s.videoBoucle === false) {
        plus.appendChild(h('label', { text: 'À la fin de la vidéo, aller à…' }));
        var apres = optionsScenes(s.apresVideo, 'Rester sur la dernière image');
        apres.addEventListener('change', function (e) { s.apresVideo = e.target.value || null; sauver(); rafraichir(); });
        plus.appendChild(apres);
      }
    }
    plus.appendChild(widgetSon(s, 'audio', 'Son à l’arrivée dans la scène'));
    if (s.audio) plus.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: s.audioBoucle, onchange: function (e) { s.audioBoucle = e.target.checked; sauver(); } }), 'Jouer en boucle (son d’ambiance)']));
    plus.appendChild(h('div', { 'class': 'ligne', style: 'margin-top:14px' }, [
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
    if (!g) d.appendChild(h('button', { type: 'button', 'class': 'petit', style: 'margin-top:14px', text: '❔ Afficher le guide', onclick: function () { montrerGuide(true); } }));
  }
  function blocMinutage(p) {
    var boite = h('div', { 'class': 'son' });
    boite.appendChild(h('label', { text: 'Moment dans la vidéo' }));
    function champ(cle, libelle) {
      var entree = h('input', { type: 'text', value: C.texteTemps(p[cle]), placeholder: cle === 'debut' ? 'début' : 'fin', inputmode: 'decimal', 'aria-label': libelle, style: 'width:6em', onchange: function (e) {
        var v = C.temps(e.target.value);
        if (v == null) delete p[cle]; else p[cle] = v;
        if (p.debut == null) delete p.pause;
        sauver(); rafraichir();
      } });
      return h('div', { 'class': 'ligne', style: 'flex-wrap:nowrap; margin:4px 0' }, [
        h('span', { 'class': 'small', style: 'width:6.5em', text: libelle }), entree,
        h('button', { type: 'button', text: '⏱ Maintenant', title: 'Prendre le moment actuel de la vidéo', onclick: function () { p[cle] = Math.round(video.currentTime * 10) / 10; sauver(); rafraichir(); } })
      ]);
    }
    boite.appendChild(champ('debut', 'Apparaît à'));
    boite.appendChild(champ('fin', 'Disparaît à'));
    boite.appendChild(h('p', { 'class': 'muted small', style: 'margin:4px 0', text: 'Format 1:23 ou en secondes. Vide : visible pendant toute la vidéo.' }));
    if (p.debut != null) boite.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: !!p.pause, onchange: function (e) { if (e.target.checked) p.pause = true; else delete p.pause; sauver(); } }), 'Mettre la vidéo en pause jusqu’à ce que l’élève clique']));
    return boite;
  }
  function carteProprietesPoint(s, p) {
    var carte = h('div', {});
    carte.appendChild(h('button', { type: 'button', text: '← Scène « ' + s.nom + ' »', style: 'margin-bottom:10px', onclick: function () { etat.pointId = null; etat.outil = null; rafraichir(); } }));
    carte.appendChild(h('h2', { 'class': 'titre-point' }, [jeton(p.type), C.TYPES_POINT[p.type]]));
    carte.appendChild(h('label', { text: 'Nom affiché', style: 'margin-top:0' }));
    carte.appendChild(champTraduit(p, 'libelle', 'input', { type: 'text' }, rafraichir));
    if (p.type === 'navigation') {
      carte.appendChild(h('label', { text: 'Mène à la scène' }));
      var sel = optionsScenes(p.cible, '— choisir —');
      sel.addEventListener('change', function (e) { p.cible = e.target.value || null; sauver(); rafraichir(); });
      carte.appendChild(sel);
      if (!p.cible) carte.appendChild(h('button', { type: 'button', style: 'margin-top:8px', text: '＋ Créer la scène d’arrivée', onclick: function () {
        var n = C.nouvelleScene('Scène ' + (etat.sc.scenes.length + 1));
        etat.sc.scenes.push(n); p.cible = n.id;
        etat.sceneId = n.id; etat.pointId = null;
        sauver(); rafraichir();
        message('Scène créée et reliée. Ajoutez sa photo.');
      } }));
      carte.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: p.verrou, onchange: function (e) { p.verrou = e.target.checked; sauver(); } }), 'Verrouillé tant que les objets requis ne sont pas trouvés']));
    } else if (p.type === 'objet') {
      carte.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: p.requis, onchange: function (e) { p.requis = e.target.checked; sauver(); rafraichir(); } }), 'Objet requis (compté dans la scène)']));
      carte.appendChild(h('div', { 'class': 'ligne', style: 'flex-wrap:nowrap; margin-top:8px' }, [
        h('span', { 'class': 'small', text: 'Points s’il est trouvé' }),
        h('input', { type: 'number', step: '0.5', value: p.points != null ? String(p.points) : '', placeholder: '1', style: 'width:5.5em', onchange: function (e) { var v = e.target.value.trim(); if (v === '' || !isFinite(Number(v))) delete p.points; else p.points = Number(v); sauver(); } })
      ]));
      carte.appendChild(h('label', { text: 'Message quand l’élève le trouve' }));
      carte.appendChild(champTraduit(p, 'texte', 'input', { type: 'text' }));
    } else if (p.type === 'info') {
      carte.appendChild(h('label', { text: 'Texte affiché' }));
      carte.appendChild(champTraduit(p, 'texte', 'textarea', {}));
    } else if (p.type === 'question') {
      carte.appendChild(h('label', { text: 'Énoncé de la question' }));
      carte.appendChild(champTraduit(p, 'texte', 'textarea', {}, rafraichir));
      p.choix.forEach(function (c, i) {
        var sc = optionsScenes(c.cible, 'Rester dans cette scène');
        sc.addEventListener('change', function (e) { c.cible = e.target.value || null; sauver(); rafraichir(); });
        carte.appendChild(h('div', { 'class': 'choix' }, [
          h('div', { 'class': 'ligne', style: 'flex-wrap:nowrap' }, [
            champTraduit(c, 'texte', 'input', { type: 'text', 'aria-label': 'Choix ' + (i + 1) }, rafraichir),
            h('button', { type: 'button', 'class': 'danger', text: '✕', title: 'Supprimer ce choix', onclick: function () { p.choix.splice(i, 1); sauver(); rafraichir(); } })
          ]),
          h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: c.correct, onchange: function (e) { c.correct = e.target.checked; sauver(); rafraichir(); } }), 'Bonne réponse']),
          h('div', { 'class': 'ligne', style: 'flex-wrap:nowrap' }, [
            h('span', { 'class': 'small', text: 'Points' }),
            h('input', { type: 'number', step: '0.5', value: c.points != null ? String(c.points) : '', placeholder: String(C.pointsChoix(c)), style: 'width:5.5em', title: 'Vide : 1 point pour une bonne réponse, 0 sinon. Mettez un nombre négatif pour un choix dangereux.', onchange: function (e) { var v = e.target.value.trim(); if (v === '' || !isFinite(Number(v))) delete c.points; else c.points = Number(v); sauver(); } }),
            h('label', { 'class': 'case', style: 'margin:0 0 0 6px; white-space:nowrap', title: 'Choisir ceci fait échouer le scénario, peu importe la note' }, [h('input', { type: 'checkbox', checked: !!c.critique, onchange: function (e) { if (e.target.checked) c.critique = true; else delete c.critique; sauver(); rafraichir(); } }), 'Erreur critique'])
          ]),
          h('label', { text: 'Si l’élève choisit ceci, aller à…' }),
          sc,
          h('label', { text: 'Rétroaction' }),
          champTraduit(c, 'retro', 'input', { type: 'text', placeholder: 'Ex. : Exact, on se lave d’abord les mains.' })
        ]));
      });
      carte.appendChild(h('button', { type: 'button', text: '+ Ajouter un choix', onclick: function () { p.choix.push(C.nouveauChoix('Nouveau choix', false)); sauver(); rafraichir(); } }));    } else if (p.type === 'personnage') {
      carte.appendChild(blocPersonnage(s, p));
    }
    if (C.TYPES_MEDIA[s.mediaType].video) carte.appendChild(blocMinutage(p));
    carte.appendChild(widgetSon(p, 'audio', 'Son quand l’élève clique sur ce point'));
    carte.appendChild(h('div', { 'class': 'ligne', style: 'margin-top:14px' }, [
      h('button', { type: 'button', 'class': etat.outil === 'deplacer' ? 'actif' : '', text: 'Déplacer dans l’image', onclick: function () { etat.outil = etat.outil === 'deplacer' ? null : 'deplacer'; rendreOutils(); rendreProprietes(); } }),
      h('button', { type: 'button', 'class': 'danger', text: 'Supprimer le point', onclick: function () { s.points = s.points.filter(function (q) { return q.id !== p.id; }); etat.pointId = null; sauver(); rafraichir(); } })
    ]));
    return carte;
  }
  function champPoints(c) {
    return h('div', { 'class': 'ligne', style: 'flex-wrap:nowrap' }, [
      h('span', { 'class': 'small', text: 'Points' }),
      h('input', { type: 'number', step: '0.5', value: c.points != null ? String(c.points) : '', placeholder: String(C.pointsChoix(c)), style: 'width:5.5em', title: 'Vide : 1 point pour une bonne réponse, 0 sinon. Mettez un nombre négatif pour une réponse dangereuse.', onchange: function (e) { var v = e.target.value.trim(); if (v === '' || !isFinite(Number(v))) delete c.points; else c.points = Number(v); sauver(); } }),
      h('label', { 'class': 'case', style: 'margin:0 0 0 6px; white-space:nowrap', title: 'Choisir ceci fait échouer le scénario, peu importe la note' }, [h('input', { type: 'checkbox', checked: !!c.critique, onchange: function (e) { if (e.target.checked) c.critique = true; else delete c.critique; sauver(); rafraichir(); } }), 'Erreur critique'])
    ]);
  }
  function extrait(texte, n) { texte = String(texte || '').replace(/\s+/g, ' ').trim(); return texte.length > n ? texte.slice(0, n - 1) + '…' : (texte || '(vide)'); }
  /* Fiche du personnage : ses répliques, et pour chacune les réponses offertes à l'élève. */
  function blocPersonnage(s, p) {
    var boite = h('div', {});
    boite.appendChild(h('label', { text: 'Nom du personnage (titre du dialogue)' }));
    boite.appendChild(champTraduit(p, 'nom', 'input', { type: 'text', placeholder: 'Ex. : M. Tremblay, client' }));
    boite.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: p.voix !== false, onchange: function (e) { p.voix = e.target.checked; sauver(); } }), 'Voix de synthèse pour les répliques sans voix enregistrée']));
    boite.appendChild(h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: !!p.micro, onchange: function (e) { p.micro = e.target.checked; sauver(); rafraichir(); } }), 'Permettre à l’élève de répondre à voix haute']));
    if (p.micro) boite.appendChild(h('p', { 'class': 'muted small', style: 'margin:2px 0 6px', text: 'La reconnaissance vocale du navigateur peut envoyer la voix de l’élève à Google (Chrome, Edge) ou à Apple (Safari). L’élève peut toujours cliquer sa réponse.' }));
    boite.appendChild(h('p', { 'class': 'muted small', text: 'Le personnage dit une réplique; l’élève choisit une réponse. Chaque réponse mène à une autre réplique, fait réessayer ou termine la conversation. Une réplique sans réponse termine la conversation.' }));
    var atteintes = C.repliquesAtteintes(p);
    p.repliques.forEach(function (r, i) {
      var carteR = h('div', { 'class': 'choix replique' + (atteintes[r.id] ? '' : ' hors-chemin') });
      carteR.appendChild(h('div', { 'class': 'ligne', style: 'flex-wrap:nowrap; justify-content:space-between' }, [
        h('strong', { text: 'Réplique ' + (i + 1) + (i === 0 ? ' (début)' : '') + (atteintes[r.id] ? '' : ' · jamais atteinte') }),
        h('span', { 'class': 'ligne', style: 'flex-wrap:nowrap; margin:0' }, [
          window.speechSynthesis ? h('button', { type: 'button', 'class': 'petit', text: '▶', title: 'Écouter avec la voix de synthèse', onclick: function () { direReplique({ voix: true }, { texte: r.texte, i18n: r.i18n }); } }) : null,
          p.repliques.length > 1 ? h('button', { type: 'button', 'class': 'danger petit', text: '✕', title: 'Supprimer cette réplique', onclick: function () {
            if (!confirm('Supprimer la réplique ' + (i + 1) + ' ?')) return;
            p.repliques.splice(i, 1);
            p.repliques.forEach(function (q) { q.reponses.forEach(function (c) { if (c.suite === r.id) c.suite = null; }); });
            mediasInutilises(); sauver(); rafraichir();
          } }) : null
        ])
      ]));
      carteR.appendChild(h('label', { text: 'Le personnage dit', style: 'margin-top:4px' }));
      carteR.appendChild(champTraduit(r, 'texte', 'textarea', { rows: '2', placeholder: 'Ex. : Bonjour, mon auto fait un drôle de bruit quand je freine.' }, rafraichir));
      carteR.appendChild(widgetSon(r, 'audio', 'Voix enregistrée (facultatif)'));
      if (!r.reponses.length) carteR.appendChild(h('p', { 'class': 'muted small', text: 'Aucune réponse : la conversation se termine après cette réplique.' }));
      r.reponses.forEach(function (c, j) {
        var ensuite = h('select', { onchange: function (e) { c.suite = e.target.value || null; if (c.suite) c.cible = null; sauver(); rafraichir(); } },
          [h('option', { value: '', text: 'Fin de la conversation' }), h('option', { value: '=', text: 'Réessayer (rester sur cette réplique)' })].concat(
            p.repliques.map(function (q, k) { return h('option', { value: q.id, text: '→ Réplique ' + (k + 1) + ' : ' + extrait(q.texte, 34) }); })));
        ensuite.value = c.suite || '';
        var bloc = h('div', { 'class': 'reponse' }, [
          h('div', { 'class': 'ligne', style: 'flex-wrap:nowrap' }, [
            champTraduit(c, 'texte', 'input', { type: 'text', 'aria-label': 'Réponse ' + (j + 1), placeholder: 'Ce que l’élève peut répondre' }, rafraichir),
            h('button', { type: 'button', 'class': 'danger', text: '✕', title: 'Supprimer cette réponse', onclick: function () { r.reponses.splice(j, 1); sauver(); rafraichir(); } })
          ]),
          h('label', { 'class': 'case' }, [h('input', { type: 'checkbox', checked: c.correct, onchange: function (e) { c.correct = e.target.checked; sauver(); rafraichir(); } }), 'Bonne réponse']),
          champPoints(c),
          h('label', { text: 'Ensuite' }),
          ensuite
        ]);
        if (!c.suite) {
          var sc = optionsScenes(c.cible, 'Rester dans cette scène');
          sc.addEventListener('change', function (e) { c.cible = e.target.value || null; sauver(); rafraichir(); });
          bloc.appendChild(h('label', { text: 'Puis aller à…' }));
          bloc.appendChild(sc);
        }
        bloc.appendChild(h('label', { text: 'Rétroaction (facultative)' }));
        bloc.appendChild(champTraduit(c, 'retro', 'input', { type: 'text', placeholder: 'Ex. : Bien, une question ouverte met le client en confiance.' }));
        carteR.appendChild(bloc);
      });
      carteR.appendChild(h('button', { type: 'button', text: '+ Ajouter une réponse', onclick: function () { r.reponses.push(C.nouvelleReponse('Nouvelle réponse', false, null)); sauver(); rafraichir(); } }));
      boite.appendChild(carteR);
    });
    boite.appendChild(h('button', { type: 'button', text: '+ Ajouter une réplique', onclick: function () { p.repliques.push(C.nouvelleReplique('')); sauver(); rafraichir(); } }));
    return boite;
  }
  function afficherProblemes(pbs, bloquant) {
    var z = $('#problemes');
    vider(z);
    z.appendChild(h('div', {}, [
      h('h2', { text: bloquant ? 'Impossible de jouer pour l’instant' : 'Vérification' }),
      h('p', { 'class': 'muted', text: 'Corrigez les erreurs (✘) pour lancer le scénario.' })
    ].concat(pbs.map(function (x) { return h('div', { 'class': 'pb' + (x.niveau === 'avert' ? ' avert' : ''), text: (x.niveau === 'erreur' ? '✘ ' : '⚠ ') + x.message }); }),
    [h('div', { 'class': 'ligne', style: 'margin-top:12px' }, [
      h('button', { type: 'button', 'class': 'primary', text: 'Fermer', onclick: function () { z.hidden = true; } })
    ])])));
    z.hidden = false;
  }

  /* Page élève : le scénario ouvert, dans un nouvel onglet, sans outils d'édition. */
  function ouvrirPageWeb() {
    var pbs = C.valider(etat.sc);
    if (pbs.some(function (x) { return x.niveau === 'erreur'; })) { afficherProblemes(pbs, true); return; }
    noterEssai(); rafraichir();
    clearTimeout(minuterie); ecrireListe();
    window.open('./scenarios.html?jouer=' + encodeURIComponent(mes.courant), '_blank', 'noopener');
  }
  function lienEleves(fichier) { return location.href.split(/[?#]/)[0] + '?jouer=' + encodeURIComponent('biblio:' + fichier); }
  /* Lecture seule : l'archive est chargée en mémoire, rien n'est enregistré dans le navigateur. */
  function chargerEnMemoire(oct) {
    var entrees = C.zipLire(oct);
    var json = entrees.filter(function (e) { return e.nom === 'scenario.json'; })[0];
    if (!json) throw new Error('Ce fichier ne contient pas de scénario 360°.');
    var sc = C.normaliser(JSON.parse(C.versTexte(json.donnees)));
    C.porteursMedias(sc).forEach(function (x) {
      var m = x[0][x[1]];
      if (medias[m.id]) return;
      var e = entrees.filter(function (z) { return z.nom.indexOf('media/' + m.id + '.') === 0; })[0];
      if (e) { var b = new Blob([e.donnees], { type: m.mime || '' }); medias[m.id] = { blob: b, url: URL.createObjectURL(b) }; }
      else x[0][x[1]] = null;
    });
    return sc;
  }
  /* ---------- Résultats des élèves (sans serveur) ---------- */
  var CLE_RES = 'simfp.resultats360';
  function lireResultats() { try { var x = JSON.parse(localStorage.getItem(CLE_RES) || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } }
  function ecrireResultats(l) { try { localStorage.setItem(CLE_RES, JSON.stringify(l.slice(0, 2000))); } catch (e) { message('Le navigateur manque d’espace pour garder les résultats : exportez-les puis effacez-en.'); } }
  function ajouterResultats(liste) {
    var t = lireResultats(), ids = {}, n = 0;
    t.forEach(function (r) { ids[r.id] = true; });
    liste.forEach(function (r) { if (!ids[r.id]) { ids[r.id] = true; t.push(r); n++; } });
    t.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    ecrireResultats(t);
    return n;
  }
  function nomEleve() { try { return localStorage.getItem('simfp.eleve') || ''; } catch (e) { return ''; } }
  function envoyerResultat(r) {
    var nom = 'resultat-' + nomFichier(r.eleve) + '-' + nomFichier(r.scenario).slice(0, 40) + '.json';
    telecharger(nom, new Blob([JSON.stringify(r)], { type: 'application/json' }));
    dialogue(t('telecharge'), t('telechargeTexte', { x: nom }), [{ texte: t('ok') }]);
  }
  /* Nom de l'élève au départ (pas dans Moodle, qui le donne déjà). */
  function choisirLangue(lg) {
    langueEleve = lg;
    try { localStorage.setItem('simfp.langue', lg); } catch (e) { /* rien */ }
    document.documentElement.lang = lg === 'fr' ? 'fr-CA' : lg;
    $('#b-recommencer').textContent = t('recommencerHaut');
    if ($('#b-classe')) $('#b-classe').textContent = t('classe');
    $('#b-ouvrir-eleve').textContent = t('ouvrirZip');
    var titre = $('#titre-lecture'); if (etat.sc) titre.textContent = X(etat.sc, 'titre') + (titre.dataset.eleve ? ' · ' + titre.dataset.eleve : '');
  }
  function languesOffertes() { return ['fr'].concat((etat.sc && etat.sc.langues) || []); }
  function demanderNom(suite) {
    var offertes = languesOffertes();
    if (scorm.nom() && offertes.length < 2 && !PARAMS.get('salle')) { suite(); return; }
    var d = $('#dialogue');
    vider(d);
    var champ = h('input', { type: 'text', value: nomEleve(), placeholder: t('nomPh'), autocomplete: 'name', style: 'font-size:18px; padding:10px; width:100%; margin:8px 0 14px' });
    var champCode = h('input', { type: 'text', inputmode: 'numeric', maxlength: '5', value: PARAMS.get('salle') || '', placeholder: t('codePh'), style: 'font-size:18px; padding:10px; width:9em; margin:6px 0 14px; letter-spacing:.2em' });
    var partir = function () {
      var n = champ.value.trim().slice(0, 60);
      var code = champCode.value.trim();
      if (code && !C.codeSalleValide(code)) { champCode.focus(); message(t('codeInvalide')); return; }
      if (code) setTimeout(function () { rejoindreClasse(code); }, 0);
      try { if (n) localStorage.setItem('simfp.eleve', n); } catch (e) { /* rien */ }
      if (n) $('#titre-lecture').dataset.eleve = n;
      d.hidden = true; vider(d); suite();
    };
    champ.addEventListener('keydown', function (e) { if (e.key === 'Enter') partir(); });
    var dessiner = function () {
      vider(d);
      var langues = offertes.length > 1 ? h('div', { 'class': 'ligne', role: 'group', 'aria-label': t('langue'), style: 'margin:4px 0 12px' }, offertes.map(function (lg) {
        return h('button', { type: 'button', 'class': lg === langueEleve ? 'primary' : '', text: C.LANGUES[lg], onclick: function () { var v = champ.value; choisirLangue(lg); champ.placeholder = t('nomPh'); champ.value = v; dessiner(); } });
      })) : null;
      d.appendChild(h('div', {}, [
        h('h2', { text: t('avant') }),
        langues,
        scorm.nom() ? null : h('p', { text: t('tonNom') }),
        scorm.nom() ? null : champ,
        C.adresseRelais(PARAMS, location) ? h('p', { 'class': 'small', text: t('codeClasse'), style: 'margin:0' }) : null,
        C.adresseRelais(PARAMS, location) ? champCode : null,
        h('div', { 'class': 'choix-dialogue' }, [h('button', { type: 'button', 'class': 'primary', text: t('commencer'), onclick: partir })])
      ].filter(Boolean)));
    };
    dessiner();
    d.hidden = false;
    setTimeout(function () { champ.focus(); champ.select(); }, 50);
  }
  function lancerLecture(sc) {
    etat.sc = sc;
    if (!lancerLecture.langueChoisie) {
      lancerLecture.langueChoisie = true;
      var offertes = languesOffertes(), voulue = '';
      try { voulue = localStorage.getItem('simfp.langue') || ''; } catch (e) { /* rien */ }
      var nav = (navigator.language || 'fr').slice(0, 2);
      choisirLangue(offertes.indexOf(voulue) >= 0 ? voulue : offertes.indexOf(nav) >= 0 ? nav : 'fr');
    }
    document.title = X(sc, 'titre') + ' · SimFP VR';
    var eleve = $('#titre-lecture').dataset.eleve;
    $('#titre-lecture').textContent = X(sc, 'titre') + (eleve ? ' · ' + eleve : '');
    var pbs = C.valider(sc).filter(function (x) { return x.niveau === 'erreur'; });
    if (!pbs.length && !lancerLecture.nomDemande) { lancerLecture.nomDemande = true; demanderNom(function () { lancerLecture(sc); }); return; }
    if (pbs.length) { dialogue(t('incomplet'), t('incompletTexte') + '\n' + pbs.map(function (x) { return '• ' + x.message; }).join('\n'), [{ texte: t('fermer') }]); return; }
    jouer();
  }
  function demarrerLecture() {
    if (scorm.demarrer()) { var n = scorm.nom(); if (n) $('#titre-lecture').dataset.eleve = n; }
    var v = PARAMS.get('jouer') || '';
    var echec = function (msg) { dialogue(t('impossible'), msg + '\n\n' + t('ouvrirFichierTexte'), [{ texte: t('ouvrirFichier'), action: function () { $('#f-ouvrir').click(); } }]); };
    if (PAQUET) {
      fetch(PAQUET.zip).then(function (r) { if (!r.ok) throw new Error('Le fichier du scénario est introuvable dans le paquet.'); return r.arrayBuffer(); })
        .then(function (buf) { lancerLecture(chargerEnMemoire(new Uint8Array(buf))); }).catch(function (err) { echec(err.message); });
    } else if (v.indexOf('biblio:') === 0) {
      classe.source = v;
      fetch('./bibliotheque-360/' + encodeURIComponent(v.slice(7))).then(function (r) { if (!r.ok) throw new Error('Ce scénario n’est plus dans la bibliothèque.'); return r.arrayBuffer(); })
        .then(function (buf) { lancerLecture(chargerEnMemoire(new Uint8Array(buf))); }).catch(function (err) { echec(err.message); });
    } else if (v) {
      chargerListe();
      var e = mes.liste.filter(function (x) { return x.id === v; })[0];
      if (!e) { echec('Ce scénario n’est pas enregistré dans ce navigateur.'); return; }
      bdTout().then(function (lignes) {
        (lignes || []).forEach(function (l) { medias[l.id] = { blob: l.blob, url: URL.createObjectURL(l.blob) }; });
        chargerCleTI().then(function () { if (verrouille(e)) demanderMotDePasse(e, function () { lancerLecture(e.sc); }); else lancerLecture(e.sc); });
      });
    } else echec('Aucun scénario indiqué.');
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
  /* Dimensions d'une image ou d'une vidéo, pour reconnaître le 360° (rapport 2:1). */
  function dimensions(fichier, video_) {
    return new Promise(function (ok) {
      var url = URL.createObjectURL(fichier), el;
      var fin = function (w, hh) { URL.revokeObjectURL(url); ok({ w: w || 0, h: hh || 0 }); };
      if (video_) { el = document.createElement('video'); el.preload = 'metadata'; el.onloadedmetadata = function () { fin(el.videoWidth, el.videoHeight); }; el.onerror = function () { fin(0, 0); }; }
      else { el = new Image(); el.onload = function () { fin(el.naturalWidth, el.naturalHeight); }; el.onerror = function () { fin(0, 0); }; }
      el.src = url;
    });
  }
  /* Photo 360° HDR (.exr) : convertie en JPG dans le navigateur (exr.js n'est chargé qu'à ce moment). */
  function estExr(f) { return /\.exr$/i.test(f.name || ''); }
  function preparerMedia(f) {
    if (!f || !estExr(f)) return Promise.resolve(f);
    message('Conversion de « ' + f.name + ' » (image HDR) en JPG…');
    return import('./exr.js?v=1').then(function (m) { return m.exrVersJpeg(f); }).then(function (j) {
      message('« ' + f.name + ' » converti en JPG (' + taille(j.size) + ').'); return j;
    }, function (err) { console.error(err); message('Ce fichier EXR n’a pas pu être lu. Exportez-le en JPG, puis réessayez.'); return null; });
  }
  function choisirMedia(scene, fichier) {
    if (fichier && estExr(fichier)) { preparerMedia(fichier).then(function (j) { if (j) choisirMedia(scene, j); }); return; }
    if (!fichier || !scene) return;
    var video_ = /^video\//.test(fichier.type), image = /^image\//.test(fichier.type);
    if (!video_ && !image) { message('Ce fichier n’est ni une image ni une vidéo.'); return; }
    var ancien = scene.media && scene.media.id;
    var id = 'm' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
    dimensions(fichier, video_).then(function (d) {
      var r = d.h ? d.w / d.h : 0, sphere = r > 1.9 && r < 2.1;
      scene.mediaType = video_ ? (sphere ? 'video360' : 'video') : (sphere ? 'photo360' : 'photo');
      return enregistrerMedia(id, fichier).then(function () {
        scene.media = { id: id, nom: fichier.name, mime: fichier.type };
        if (ancien) mediasInutilises();
        sauver();
        rafraichir();
        message(sphere ? 'Média 360° ajouté : glissez dans l’image pour regarder autour.' : 'Média ajouté : il s’affiche comme un écran devant l’élève. (Pas au format 2:1 d’une photo 360°.)');
      });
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
      C.porteursMedias(sc).forEach(function (x) {
        var m = x[0][x[1]];
        if (vus[m.id]) return;
        vus[m.id] = true;
        if (!medias[m.id]) { manquants++; return; }
        promesses.push(medias[m.id].blob.arrayBuffer().then(function (buf) {
          return { nom: 'media/' + m.id + '.' + extension(m), donnees: new Uint8Array(buf) };
        }));
      });
    });
    return Promise.all(promesses).then(function (f) { return { fichiers: f, manquants: manquants }; });
  }
  function zipDe(scs, plusieurs, coffres) {
    var faux = (coffres || []).map(function (c) { return { scenes: [{ media: null, audio: null, points: (c.medias || []).map(function (id) { return { audio: { id: id, nom: id, mime: medias[id] ? medias[id].blob.type : '' } }; }) }] }; });
    return fichiersMedias(scs.concat(faux)).then(function (r) {
      var json = plusieurs ? { version: 1, scenarios: scs } : scs[0];
      if (coffres && coffres.length) {
        json.proteges = coffres;
        json.mediasProteges = {};
        coffres.forEach(function (c) { (c.medias || []).forEach(function (id) { if (medias[id]) json.mediasProteges[id] = medias[id].blob.type || ''; }); });
      }
      r.fichiers.unshift({ nom: plusieurs ? 'scenarios.json' : 'scenario.json', donnees: C.versOctets(JSON.stringify(json, null, 2)) });
      if (r.manquants) message(r.manquants + ' média(s) introuvable(s) dans ce navigateur : ils ne sont pas dans le fichier.');
      return new Blob([C.zipCreer(r.fichiers)], { type: 'application/zip' });
    });
  }
  function exporterScenario(sc) {
    return zipDe([sc], false).then(function (blob) { telecharger(nomFichier(sc.titre) + '.zip', blob); return blob; });
  }
  function exporter() { exporterScenario(etat.sc); }
  /* Paquet SCORM 1.2 pour Moodle : le scénario (photos et vidéos comprises) + une page qui charge le lecteur du site. */
  function siteScorm() {
    var ici = location.href.split(/[?#]/)[0].replace(/[^/]*$/, '');
    return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? ici : C.SITE_PUBLIC;
  }
  function exporterScorm() {
    var sc = etat.sc, pbs = C.valider(sc);
    if (pbs.some(function (x) { return x.niveau === 'erreur'; })) { afficherProblemes(pbs, false); return; }
    zipDe([sc], false).then(function (blob) { return blob.arrayBuffer(); }).then(function (buf) {
      var paquet = new Blob([C.paquetScorm(sc, new Uint8Array(buf), siteScorm())], { type: 'application/zip' });
      var nom = C.nomPaquetScorm(sc);
      telecharger(nom, paquet);
      dialogue('Paquet SCORM téléchargé', '« ' + nom + ' » (' + taille(paquet.size) + ')\n\nDans Moodle :\n1. Ajouter une activité ou une ressource › Paquetage SCORM.\n2. Déposez le fichier .zip.\n3. Section « Apparence » › Afficher le paquetage : « Nouvelle fenêtre » (nécessaire pour le casque de réalité virtuelle).\n4. Section « Note » : méthode d’évaluation « Note la plus haute », note maximale 100.\n\nLe nom de l’élève vient de Moodle. La note (points de la première réponse à chaque question et des objets trouvés, réussite à ' + C.seuilDe(sc) + ' %, échec en cas d’erreur critique) et chaque réponse vont dans le carnet de notes. Une connexion Internet est nécessaire.' + (paquet.size > 50 * 1048576 ? '\n\nAttention : le paquet est lourd. Si Moodle le refuse, demandez à augmenter la taille maximale des fichiers déposés.' : ''), [{ texte: 'Compris' }]);
    });
  }
  function toutExporter() {
    if (!mes.liste.length) return;
    var jour = new Date().toISOString().slice(0, 10);
    var clairs = mes.liste.filter(function (e) { return !e.coffre; }).map(function (e) { return e.sc; });
    var proteges = mes.liste.filter(function (e) { return e.coffre; });
    // Les scénarios protégés partent chiffrés (avec leurs médias) : ils se rouvrent avec leur mot de passe.
    ecrireListe().then(function () { return zipDe(clairs, true, proteges.map(function (e) { return e.coffre; })); }).then(function (blob) { telecharger('scenarios-360-' + jour + '.zip', blob); });
  }
  /* Ajoute à « Mes scénarios » les scénarios d'une archive ; renvoie le nombre ajouté. */
  function importerOctets(oct) {
    var entrees = C.zipLire(oct);
    var un = entrees.filter(function (e) { return e.nom === 'scenario.json'; })[0];
    var plusieurs = entrees.filter(function (e) { return e.nom === 'scenarios.json'; })[0];
    if (!un && !plusieurs) throw new Error('Cette archive ne contient pas de scénario 360°.');
    var lot = un ? null : JSON.parse(C.versTexte(plusieurs.donnees));
    var bruts = un ? [JSON.parse(C.versTexte(un.donnees))] : (lot.scenarios || []);
    var coffres = (lot && Array.isArray(lot.proteges) ? lot.proteges : []).filter(C.estCoffre360);
    var scs = bruts.map(function (b) { return C.normaliser(b); });
    var attente = [];
    scs.forEach(function (sc) {
      C.porteursMedias(sc).forEach(function (x) {
        var m = x[0][x[1]];
        if (medias[m.id]) return; // déjà présent (même scénario copié deux fois)
        var e = entrees.filter(function (z) { return z.nom.indexOf('media/' + m.id + '.') === 0; })[0];
        if (e) attente.push(enregistrerMedia(m.id, new Blob([e.donnees], { type: m.mime || '' })));
        else x[0][x[1]] = null;
      });
    });
    var deja = mes.liste.map(function (e) { return e.coffre && e.coffre.scenario.contenu; });
    coffres = coffres.filter(function (c) { return deja.indexOf(c.scenario.contenu) < 0; });
    coffres.forEach(function (c) {
      (c.medias || []).forEach(function (id) {
        if (medias[id]) return;
        var e = entrees.filter(function (z) { return z.nom.indexOf('media/' + id + '.') === 0; })[0];
        if (e) attente.push(enregistrerMedia(id, new Blob([e.donnees], { type: (lot.mediasProteges || {})[id] || '' })));
      });
    });
    return Promise.all(attente).then(function () {
      coffres.forEach(function (c) { mes.liste.push({ id: genIdScenario(), modifie: Date.now(), sc: null, coffre: c }); });
      if (coffres.length && !scs.length) { ecrireListe(); rendreScenarios(); }
      scs.forEach(function (sc, i) { ajouterEntree(sc, i < scs.length - 1); });
      return scs.length + coffres.length;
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
    if (verrouille(e)) { demanderMotDePasse(e, function () { ouvrirScenario(id); }); return; }
    if (etat.mode === 'play') editer();
    mes.courant = e.id;
    etat.sc = e.sc;
    if (!LECTURE) {
      if (document.body.dataset.vue !== 'editeur') { etat.onglet = 'scenes'; document.body.dataset.vue = 'editeur'; redimensionner(); }
      if (idHistorique() !== id) { if (idHistorique()) history.replaceState({ simfp360: id }, ''); else history.pushState({ simfp360: id }, ''); }
    }
    etat.sceneId = C.trouverScene(e.sc, e.sc.depart) ? e.sc.depart : (e.sc.scenes[0] ? e.sc.scenes[0].id : null);
    etat.pointId = null; etat.outil = null; etat.cleSupport = null;
    if (etat.onglet === 'apercu') etat.onglet = 'scenes';
    if (!e.sc.scenes.length) ajouterScene(); else { ecrireListe(); rafraichir(); }
    majBoutonMes();
  }
  /* ---------- Pour débuter : assistant de création et guide pas à pas ---------- */
  var replis = {}; // sections ouvertes, gardées d'un rafraîchissement à l'autre
  function repli(cle, titre, indice) {
    var e = h('details', { 'class': 'repli' }, [h('summary', {}, [titre, h('small', { text: indice })])]);
    e.open = !!replis[cle];
    e.addEventListener('toggle', function () { replis[cle] = e.open; });
    return e;
  }
  function essais() { try { return JSON.parse(localStorage.getItem('simfp.essais360') || '{}') || {}; } catch (e) { return {}; } }
  function noterEssai() {
    if (LECTURE || !mes.courant) return;
    var l = essais(); l[mes.courant] = 1;
    try { localStorage.setItem('simfp.essais360', JSON.stringify(l)); } catch (e) { /* stockage indisponible */ }
  }
  function guideVisible() { try { return localStorage.getItem('simfp.guide360') !== 'non'; } catch (e) { return true; } }
  function montrerGuide(oui) { try { localStorage.setItem('simfp.guide360', oui ? 'oui' : 'non'); } catch (e) { /* stockage indisponible */ } rafraichir(); $('#proprietes').scrollTop = 0; }
  function activiteBrute(p) {
    if (p.type === 'question') return p.choix.some(function (c) { return /^Réponse [AB]$/.test(c.texte); });
    if (p.type === 'info') return !String(p.texte || '').trim() && !p.audio;
    if (p.type === 'objet') return p.libelle === 'Objet';
    if (p.type === 'personnage') return !!p.repliques[0] && p.repliques[0].texte === 'Bonjour… je ne sais pas trop par où commencer.';
    return false;
  }
  function etapesGuide() {
    var sc = etat.sc, sansPhoto = sc.scenes.filter(function (s) { return !s.media; })[0];
    var activite = sc.scenes.some(function (s) { return s.points.some(function (p) { return p.type !== 'navigation'; }); });
    var brut = null; // première activité qui contient encore le texte proposé par SimFP
    sc.scenes.forEach(function (x) { x.points.forEach(function (p) { if (!brut && activiteBrute(p)) brut = { scene: x.id, point: p.id, nom: x.nom }; }); });
    var pbs = C.valider(sc), atteindre = /ne mène à aucune scène|ne peut pas être atteinte/, lien = pbs.filter(function (x) { return atteindre.test(x.message); })[0];
    var reste = pbs.filter(function (x) { return x.niveau === 'erreur' && !atteindre.test(x.message) && !/n’a pas de média/.test(x.message); }).length;
    var aller = function (id) { return function () { etat.sceneId = id; etat.pointId = null; etat.outil = null; rafraichir(); }; };
    return [
      { fait: !!sc.titre && sc.titre !== 'Mon scénario', titre: 'Donner un nom', aide: 'Un titre que vos élèves comprendront.', bouton: 'Nommer le scénario', action: function () { changerOnglet('scenario'); var i = $('#onglet-scenario input'); if (i) { i.focus(); i.select(); } } },
      { fait: sc.scenes.length > 0 && !sansPhoto, titre: 'Mettre une photo dans chaque scène', aide: sansPhoto ? 'Il en manque une dans « ' + sansPhoto.nom + ' ».' : '', bouton: 'Choisir la photo…', action: function () { if (sansPhoto) aller(sansPhoto.id)(); $('#f-media').click(); } },
      { fait: activite, titre: 'Ajouter une activité', aide: 'Une question, par exemple. Après le bouton, cliquez dans l’image à l’endroit voulu.', bouton: 'Ajouter une question', action: function () { etat.outil = 'question'; rendreOutils(); } },
      { fait: activite && !brut, titre: 'Écrire vos textes', aide: brut ? 'Une activité de « ' + brut.nom + ' » contient encore le texte d’exemple.' : '', bouton: 'Écrire le texte', action: function () { if (!brut) return; etat.sceneId = brut.scene; etat.pointId = brut.point; etat.outil = null; rafraichir(); $('#proprietes').scrollTop = 0; } },
      { fait: sc.scenes.length > 0 && !lien, titre: 'Relier les scènes', aide: lien ? lien.message : '', bouton: 'Aller à cette scène', action: function () { if (lien) aller(lien.sceneId)(); } },
      { fait: !!essais()[mes.courant], titre: 'Essayer comme un élève', aide: reste ? 'Il reste ' + reste + (reste > 1 ? ' erreurs' : ' erreur') + ' à corriger avant.' : 'Vous pourrez revenir et modifier ensuite.', bouton: reste ? 'Voir quoi corriger' : '▶ Essayer', action: function () { changerOnglet(reste ? 'verification' : 'apercu'); } }
    ];
  }
  function carteGuide() {
    if (!guideVisible()) return null;
    var l = etapesGuide(), faits = l.filter(function (x) { return x.fait; }).length, suivante = l.filter(function (x) { return !x.fait; })[0];
    return h('section', { 'class': 'guide', 'aria-label': 'Guide de création' }, [
      h('div', { 'class': 'guide-tete' }, [h('strong', { text: suivante ? 'Guide · ' + faits + ' sur ' + l.length : '🎉 Votre scénario est prêt' }), h('button', { type: 'button', 'class': 'petit', text: 'Masquer', onclick: function () { montrerGuide(false); } })]),
      h('div', { 'class': 'jauge', 'aria-hidden': 'true' }, [h('span', { style: 'width:' + Math.round(faits / l.length * 100) + '%' })]),
      suivante ? h('ol', {}, l.map(function (x, i) {
        return h('li', { 'class': x.fait ? 'fait' : (x === suivante ? 'suivante' : '') }, [
          h('b', { 'aria-hidden': 'true', text: x.fait ? '✓' : String(i + 1) }),
          h('div', {}, [h('span', { text: x.titre + (x.fait ? ' (fait)' : '') })].concat(x === suivante ? [h('p', { text: x.aide }), h('button', { type: 'button', 'class': 'primary', text: x.bouton, onclick: x.action })] : []))
        ]);
      })) : h('p', { text: 'Utilisez « Partager », en haut, pour le donner à vos élèves ou à vos collègues.' })
    ]);
  }
  var ACTIVITES = [
    ['info', 'Visiter un lieu', 'L’élève se promène et lit des explications.'],
    ['objet', 'Trouver des objets', 'Il cherche le matériel ou les dangers.'],
    ['question', 'Répondre à des questions', 'Il choisit la bonne action.'],
    ['personnage', 'Parler avec quelqu’un', 'Il répond à un client ou à un patient.']
  ];
  function pointDepart(type) {
    var p = C.nouveauPoint(type, type === 'objet' ? 14 : -14, 2);
    if (type === 'question') p.texte = 'Que faites-vous en premier?';
    return p;
  }
  /* « Nouveau » : trois questions, puis un scénario déjà relié que l'on n'a plus qu'à adapter. */
  function assistant() {
    var rep = { titre: '', programme: filtre === TOUS ? PROGRAMMES[0] : filtre, type: 'question', photos: [] }, etape = 0, urls = [];
    var fichier = h('input', { type: 'file', accept: 'image/*,video/*,.exr', multiple: true, onchange: function (e) { ajouter(e.target.files); e.target.value = ''; } });
    function ajouter(fs) {
      var liste = Array.prototype.slice.call(fs);
      var bons = liste.filter(function (f) { return /^(image|video)\//.test(f.type) && !estExr(f); });
      var exr = liste.filter(estExr);
      if (bons.length + exr.length < liste.length) message('Seules les photos et les vidéos sont acceptées.');
      rep.photos = rep.photos.concat(bons); montrer();
      exr.reduce(function (p, f) { return p.then(function () { return preparerMedia(f).then(function (j) { if (j) { rep.photos.push(j); montrer(); } }); }); }, Promise.resolve());
    }
    function liberer() { urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = []; }
    function montrer() {
      liberer();
      var corps, champ = null;
      if (etape === 0) {
        champ = h('input', { type: 'text', id: 'as-titre', value: rep.titre, placeholder: 'Ex. : Préparer la chambre du patient', oninput: function (e) { rep.titre = e.target.value; }, onkeydown: function (e) { if (e.key === 'Enter') suivant(); } });
        corps = [h('label', { 'for': 'as-titre', text: 'Nom du scénario' }), champ, h('label', { text: 'Programme (DEP)' }), selectProgrammes(rep.programme, function (v) { rep.programme = v; })];
      } else if (etape === 1) {
        corps = [h('div', { 'class': 'as-choix', role: 'radiogroup', 'aria-label': 'Activité' }, ACTIVITES.map(function (a) {
          return h('button', { type: 'button', role: 'radio', 'aria-checked': String(rep.type === a[0]), 'class': rep.type === a[0] ? 'actif' : '', onclick: function () { rep.type = a[0]; montrer(); } }, [jeton(a[0]), h('span', {}, [h('strong', { text: a[1] }), h('small', { text: a[2] })])]);
        })), h('p', { 'class': 'muted small', text: 'C’est un point de départ : vous pourrez mélanger toutes les activités.' })];
      } else {
        corps = [h('div', { 'class': 'as-depot', ondragover: function (e) { e.preventDefault(); }, ondrop: function (e) { e.preventDefault(); ajouter(e.dataTransfer.files); } }, [
          h('p', { text: 'Une photo par lieu, dans l’ordre de la visite. Photo ordinaire ou 360°, ou vidéo.' }),
          h('button', { type: 'button', 'class': 'primary', text: rep.photos.length ? '＋ En ajouter' : 'Choisir mes photos…', onclick: function () { fichier.click(); } })
        ]), h('div', { 'class': 'as-photos' }, rep.photos.map(function (f, i) {
          var im = h('div', { 'class': 'image', text: /^video/.test(f.type) ? '🎬' : '' });
          if (!im.textContent) { var u = URL.createObjectURL(f); urls.push(u); im.style.backgroundImage = 'url("' + u + '")'; }
          return h('div', {}, [im, h('span', { text: (i + 1) + '. ' + f.name }), h('button', { type: 'button', 'class': 'petit', 'aria-label': 'Retirer ' + f.name, text: '✕', onclick: function () { rep.photos.splice(i, 1); montrer(); } })]);
        }))];
      }
      fenetre(['Comment s’appelle votre scénario?', 'Que fera l’élève?', 'Quelles photos utiliser?'][etape],
        [h('p', { 'class': 'muted small as-rang', text: 'Étape ' + (etape + 1) + ' sur 3' })].concat(corps), [
          h('button', { type: 'button', text: etape ? '← Retour' : 'Annuler', onclick: function () { if (etape) { etape--; montrer(); } else fermerFenetre(); } }),
          h('span', { 'class': 'espace' }),
          etape === 0 ? h('button', { type: 'button', 'class': 'link', text: 'Commencer avec un scénario vide', onclick: function () { nouveau(); etat.sc.programme = rep.programme === 'Autre programme' ? '' : rep.programme; sauver(); if (rep.titre.trim()) { etat.sc.titre = rep.titre.trim(); sauver(); } etat.onglet = 'scenes'; rafraichir(); } }) : null,
          h('button', { type: 'button', 'class': 'primary', text: etape < 2 ? 'Continuer →' : (rep.photos.length ? 'Créer mon scénario' : 'Créer, j’ajouterai mes photos plus tard'), onclick: suivant })
        ]);
      if (champ) champ.focus();
    }
    var enCours = false;
    function suivant() {
      if (etape < 2) { etape++; montrer(); return; }
      if (enCours) return;
      enCours = true;
      creer().catch(function () { enCours = false; message('Le scénario n’a pas pu être créé. Réessayez avec moins de photos.'); });
    }
    function poserMedia(scene, blob, nom) {
      var id = 'm' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
      return Promise.resolve(enregistrerMedia(id, blob)).then(function () { scene.media = { id: id, nom: nom, mime: blob.type }; });
    }
    function creer() {
      var sc = C.nouveauScenario(rep.programme === 'Autre programme' ? '' : rep.programme);
      sc.titre = rep.titre.trim() || 'Mon scénario';
      var scenes = (rep.photos.length ? rep.photos : [null]).map(function (f, i) { return C.nouvelleScene('Lieu ' + (i + 1)); });
      var fin = C.nouvelleScene('Fin'); fin.fin = true;
      scenes.forEach(function (s, i) {
        var suite = scenes[i + 1] || fin, porte = C.nouveauPoint('navigation', 14, -8);
        porte.libelle = suite === fin ? 'Terminer' : 'Continuer'; porte.cible = suite.id;
        if (rep.type === 'objet') { porte.yaw = 0; porte.verrou = true; }
        s.points = [pointDepart(rep.type), porte];
      });
      sc.scenes = scenes.concat([fin]); sc.depart = scenes[0].id;
      // Une photo à la fois : la mémoire du navigateur est limitée.
      return rep.photos.reduce(function (avant, f, i) {
        return avant.then(function () { return dimensions(f, /^video\//.test(f.type)); }).then(function (d) {
          var q = d.h ? d.w / d.h : 0, sphere = q > 1.9 && q < 2.1, v = /^video\//.test(f.type);
          scenes[i].mediaType = v ? (sphere ? 'video360' : 'video') : (sphere ? 'photo360' : 'photo');
          return poserMedia(scenes[i], f, f.name);
        });
      }, Promise.resolve()).then(function () { return panorama('FIN', '#0f766e', '#0b2b36'); }).then(function (b) { return poserMedia(fin, b, 'fin.png'); }).then(function () {
        liberer(); fermerFenetre();
        etat.onglet = 'scenes';
        if (etat.mode === 'play') editer();
        ajouterEntree(sc);
        montrerGuide(true);
        redimensionner();
        message('Scénario créé. Cliquez sur une pastille dans l’image pour la modifier.');
      });
    }
    montrer();
  }
  function nouveau() {
    ajouterEntree(C.nouveauScenario(filtre === 'Autre programme' || filtre === TOUS ? '' : filtre));
    fermerFenetre();
  }
  function dupliquer(e) {
    if (verrouille(e)) { demanderMotDePasse(e, function () { dupliquer(e); }); return; }
    var copie = C.normaliser(JSON.parse(JSON.stringify(e.sc)));
    copie.titre = e.sc.titre + ' (copie)';
    ajouterEntree(copie, true);
    rendreScenarios();
    message('Copie ajoutée à « Mes scénarios ».');
  }
  function supprimer(e, verifie) {
    if (e.coffre && !verifie) { demanderMotDePasse(e, function () { supprimer(e, true); }, 'Supprimer « ' + titreE(e) + ' »', 'Ce scénario est protégé. Entrez son mot de passe, ou celui des TI, pour le supprimer.', 'Supprimer'); return; }
    if (!confirm('Supprimer « ' + titreE(e) + ' » de ce navigateur ? Exportez-le d’abord si vous voulez le garder.')) return;
    mes.liste = mes.liste.filter(function (x) { return x.id !== e.id; });
    mediasInutilises();
    montrerGalerie();
    message('Scénario supprimé.');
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
  /* Même boîte « À propos » que l'outil 3D. */
  function aPropos() {
    var f = $('#fenetre');
    vider(f);
    var boite = h('div', { 'class': 'a-propos', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'À propos de SimFP VR', onclick: function (e) { e.stopPropagation(); } }, [
      h('img', { src: './recit-fp.png', alt: 'RÉCIT FP', 'class': 'a-propos-logo' }),
      h('h2', { text: 'SimFP VR' }),
      h('p', { text: 'Simulations en réalité virtuelle pour la formation professionnelle.' }),
      h('p', {}, ['Programmé par ', h('strong', { text: 'Jean-François Meunier' }), ', conseiller pédagogique au numérique au RÉCIT national en FP.']),
      h('p', {}, [h('a', { href: 'mailto:jean-francois.meunier@recit.gouv.qc.ca', text: 'jean-francois.meunier@recit.gouv.qc.ca' })]),
      h('p', { 'class': 'muted small' }, ['© 2026 RÉCIT FP · Logiciel et contenus sous licence ', h('a', { href: 'https://creativecommons.org/licenses/by-nc/4.0/deed.fr', target: '_blank', rel: 'noopener noreferrer', text: 'CC BY-NC 4.0' }), '. Photos 360° : Poly Haven (CC0). Moteur 3D : A-Frame (MIT).']),
      h('button', { type: 'button', 'class': 'primary', text: 'Fermer', onclick: fermerFenetre })
    ]);
    f.appendChild(boite);
    f.onclick = function (e) { if (e.target === f) fermerFenetre(); };
    f.hidden = false;
    boite.querySelector('button').focus();
  }
  /* ---------- Bibliothèque partagée (bibliotheque-360/ publiée avec le site) ---------- */
  var COURRIEL_BIBLIO = 'jean-francois.meunier@recit.gouv.qc.ca';
  function taille(o) { return o > 1048576 ? (o / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(o / 1024)) + ' Ko'; }
  var indexBiblio = null;
  function chargerIndexBiblio() {
    if (!indexBiblio) indexBiblio = fetch('./bibliotheque-360/index.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    return indexBiblio;
  }
  function copierLienEleves(fichier) {
    var url = lienEleves(fichier);
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { message('Lien copié : collez-le dans Teams, Moodle ou un courriel.'); })
      .catch(function () { window.prompt('Lien à donner aux élèves :', url); });
  }
  function copierDeBiblio(x) {
    return fetch('./bibliotheque-360/' + encodeURIComponent(x.fichier)).then(function (r) { if (!r.ok) throw new Error('Fichier introuvable dans la bibliothèque.'); return r.arrayBuffer(); })
      .then(function (buf) { return importerOctets(new Uint8Array(buf)); })
      .then(function () { message('« ' + x.titre + ' » est copié dans « Mes scénarios ». Vous pouvez le modifier.'); });
  }
  function afficherBibliotheque() {
    fenetre('Bibliothèque partagée', [h('p', { 'class': 'muted', text: 'Chargement…' })], [h('button', { type: 'button', text: 'Fermer', onclick: fermerFenetre })]);
    fetch('./bibliotheque-360/index.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (liste) {
      liste.sort(function (a, b) { return ((a.programme || 'Autre programme') === filtre ? 0 : 1) - ((b.programme || 'Autre programme') === filtre ? 0 : 1) || String(a.titre).localeCompare(b.titre, 'fr'); });
      var cartes = liste.map(function (x) {
        return h('div', { 'class': 'rangee' }, [
          h('div', { 'class': 'infos' }, [
            h('strong', { text: x.titre }),
            h('div', { 'class': 'muted', text: (x.programme || 'Autre programme') + ' · ' + x.scenes + (x.scenes > 1 ? ' scènes' : ' scène') + ' · ' + taille(x.taille) })
          ]),
          h('button', { type: 'button', text: '🔗 Lien pour les élèves', title: 'Copier l’adresse à donner aux élèves : le scénario s’ouvre directement en mode élève, sur n’importe quel appareil', onclick: function () {
            var url = lienEleves(x.fichier);
            (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { message('Lien copié : collez-le dans Teams, Moodle ou un courriel.'); })
              .catch(function () { window.prompt('Lien à donner aux élèves :', url); });
          } }),
          h('button', { type: 'button', 'class': 'primary', text: 'Copier dans mes scénarios', onclick: function (ev) {
            var b = ev.target; b.disabled = true; b.textContent = 'Téléchargement…';
            fetch('./bibliotheque-360/' + encodeURIComponent(x.fichier)).then(function (r) { if (!r.ok) throw new Error('Fichier introuvable dans la bibliothèque.'); return r.arrayBuffer(); })
              .then(function (buf) { return importerOctets(new Uint8Array(buf)); })
              .then(function () { fermerFenetre(); message('« ' + x.titre + ' » est copié dans « Mes scénarios ». Vous pouvez le modifier.'); })
              .catch(function (err) { b.disabled = false; b.textContent = 'Copier dans mes scénarios'; message(err.message); });
          } })
        ]);
      });
      fenetre('Bibliothèque partagée', [
        h('p', { 'class': 'muted', text: 'Scénarios 360° partagés entre les enseignants. Copiez-en un pour l’adapter : votre copie est à vous, l’original ne change pas. Le « Lien pour les élèves » ouvre le scénario en mode élève, sur n’importe quel appareil.' })
      ].concat(cartes.length ? cartes : [h('p', { text: 'La bibliothèque est vide pour l’instant. Proposez le premier scénario !' })]), [
        h('button', { type: 'button', text: '📤 Proposer le scénario ouvert', onclick: proposer }),
        h('span', { 'class': 'espace' }),
        h('button', { type: 'button', text: 'Fermer', onclick: fermerFenetre })
      ]);
    });
  }
  /* Le courriel s'ouvre là où l'enseignant le lit (Outlook Web, Gmail ou le logiciel du poste) : aucun lancement imposé. */
  /* Courriel complet au format .eml (brouillon « X-Unsent ») : destinataire, objet, texte et pièce jointe. */
  function base64(oct) { var t = ''; for (var i = 0; i < oct.length; i += 0x8000) t += String.fromCharCode.apply(null, oct.subarray(i, i + 0x8000)); return btoa(t); }
  function courrielEml(a, sujet, corps, nomFichier_, octets) {
    var limite = 'simfp-' + Math.random().toString(36).slice(2), lignes = function (b) { return b.replace(/.{1,76}/g, '$&\r\n'); };
    var ascii = nomFichier_.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]/g, '_');
    return ['To: ' + a, 'Subject: =?UTF-8?B?' + base64(C.versOctets(sujet)) + '?=', 'X-Unsent: 1', 'MIME-Version: 1.0',
      'Content-Type: multipart/mixed; boundary="' + limite + '"', '', '--' + limite,
      'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', lignes(base64(C.versOctets(corps))),
      '--' + limite, 'Content-Type: application/zip; name="' + ascii + '"',
      'Content-Disposition: attachment; filename="' + ascii + '"; filename*=UTF-8\'\'' + encodeURIComponent(nomFichier_),
      'Content-Transfer-Encoding: base64', '', lignes(base64(octets)), '--' + limite + '--', ''].join('\r\n');
  }
  function peutPartager(f) { try { return !!(f && navigator.canShare && navigator.share && navigator.canShare({ files: [f] })); } catch (e) { return false; } }
  function choisirCourriel(sujet, corps, nom, octets, fichier) {
    var a = COURRIEL_BIBLIO, e = encodeURIComponent;
    var lien = function (texte, url, primaire) { return h('a', { 'class': 'bouton-lien' + (primaire ? ' primaire' : ''), href: url, target: '_blank', rel: 'noopener', text: texte }); };
    fenetre('Proposer à la bibliothèque', [
      h('p', { text: 'Le fichier « ' + nom + ' » (' + taille(octets) + ') est dans vos téléchargements. Envoyez-le par courriel à :' }),
      h('div', { 'class': 'ligne' }, [h('strong', { text: a }), h('button', { type: 'button', 'class': 'petit', text: 'Copier l’adresse', onclick: function () { (navigator.clipboard ? navigator.clipboard.writeText(a) : Promise.reject()).then(function () { message('Adresse copiée.'); }, function () { window.prompt('Adresse :', a); }); } })]),
      octets > 20 * 1048576 ? h('p', { 'class': 'avert', text: '⚠ Le fichier est trop lourd pour un courriel : déposez-le dans OneDrive ou Google Drive et mettez le lien dans le message.' }) : null,
      peutPartager(fichier) ? h('div', { 'class': 'card' }, [
        h('button', { type: 'button', 'class': 'primary', text: '📎 Envoyer avec le fichier joint (Mail, Outlook…)', onclick: function () {
          if (navigator.clipboard) navigator.clipboard.writeText(a).catch(function () {});
          navigator.share({ files: [fichier] }).then(function () { fermerFenetre(); message('Dans Mail : collez l’adresse (Cmd+V) dans « À ».'); }, function (err) { if (err && err.name !== 'AbortError') message('Le partage n’a pas fonctionné : utilisez un des choix plus bas.'); });
        } }),
        h('p', { 'class': 'muted small', style: 'margin:6px 0 0', text: 'Ouvre le menu Partager : choisissez Mail (ou Outlook), le fichier est déjà joint. L’adresse est copiée : dans le champ « À », faites Cmd+V (Ctrl+V sur Windows).' })
      ]) : null,
      fichier ? h('div', { 'class': 'card' }, [
        h('button', { type: 'button', text: '📧 Courriel tout prêt : adresse, objet, texte et fichier (.eml)', onclick: function () {
          fichier.arrayBuffer().then(function (buf) {
            var eml = courrielEml(a, sujet, corps.replace(/\n\nLe fichier[^\n]*\n/, '\n\nLe fichier du scénario est joint.\n'), nom, new Uint8Array(buf));
            telecharger('proposition-' + nom.replace(/\.zip$/, '') + '.eml', new Blob([eml], { type: 'message/rfc822' }));
            message('Ouvrez le fichier .eml de vos téléchargements.');
          });
        } }),
        h('p', { 'class': 'muted small', style: 'margin:6px 0 0', text: 'Ouvrez le fichier .eml téléchargé (double-clic). Outlook l’ouvre comme un nouveau message prêt à envoyer. Dans Mail : menu Message › Envoyer de nouveau (Cmd+Maj+D), puis Envoyer.' })
      ]) : null,
      h('p', { 'class': 'muted small', text: 'Ou ouvrir un message déjà rempli (il reste à joindre le fichier, qui est dans vos téléchargements) :' }),
      h('div', { 'class': 'ligne' }, [
        lien('Outlook (Office 365)', 'https://outlook.office.com/mail/deeplink/compose?to=' + e(a) + '&subject=' + e(sujet) + '&body=' + e(corps), true),
        lien('Gmail', 'https://mail.google.com/mail/?view=cm&fs=1&to=' + e(a) + '&su=' + e(sujet) + '&body=' + e(corps)),
        h('a', { 'class': 'bouton-lien', href: 'mailto:' + a + '?subject=' + e(sujet) + '&body=' + e(corps), text: 'Mon logiciel de courriel' })
      ])
    ].filter(Boolean), [h('span', { 'class': 'espace' }), h('button', { type: 'button', text: 'Fermer', onclick: fermerFenetre })]);
  }
  function proposer() {
    var ec = entreeCourante();
    if (ec && ec.coffre) { message('Un scénario protégé ne peut pas être proposé à la bibliothèque : retirez d’abord sa protection (onglet Scénario).'); return; }
    var pbs = C.valider(etat.sc);
    if (pbs.some(function (x) { return x.niveau === 'erreur'; })) { afficherProblemes(pbs, false); return; }
    var sc = etat.sc;
    exporterScenario(sc).then(function (blob) {
      var nom = nomFichier(sc.titre) + '.zip';
      var sujet = 'SimFP VR · Proposition pour la bibliothèque 360° : ' + sc.titre;
      var corps = 'Bonjour,\n\nJe propose le scénario 360° « ' + sc.titre + ' » pour la bibliothèque partagée de SimFP VR.\n\nLe fichier « ' + nom + ' » (' + taille(blob.size) + ') vient d’être téléchargé : il est joint à ce courriel.\n\nMerci !';
      choisirCourriel(sujet, corps, nom, blob.size, new File([blob], nom, { type: 'application/zip' }));
    });
  }

  /* ---------- Démarrage ---------- */
  function demarrer() {
    monde = $('#monde'); panneau3d = $('#panneau3d'); video = $('#video-cache');
    setInterval(ticVideo, 200);
    setInterval(ticChrono, 500);
    video.addEventListener('ended', finVideo);
    if (LECTURE) document.body.dataset.lecture = '1';
    var scene = $('a-scene');
    scene.addEventListener('enter-vr', function () { $('#gaze').setAttribute('visible', 'true'); });
    scene.addEventListener('exit-vr', function () { $('#gaze').setAttribute('visible', 'false'); vider(panneau3d); });
    // distingue un glissement (regarder autour) d'un vrai clic
    var dx = 0, dy = 0;
    window.addEventListener('pointerdown', function (e) { dx = e.clientX; dy = e.clientY; etat.glisse = false; }, true);
    window.addEventListener('pointerup', function (e) { etat.glisse = Math.abs(e.clientX - dx) + Math.abs(e.clientY - dy) > 6; }, true);
    $('#b-export').addEventListener('click', exporter);
    $('#b-proposer').addEventListener('click', proposer);
    $('#b-apropos').addEventListener('click', aPropos);
    $('#b-tout').addEventListener('click', toutExporter);
    $('#b-scorm').addEventListener('click', exporterScorm);
    $('#b-web').addEventListener('click', ouvrirPageWeb);
    // Menu « Partager » : se referme après un choix, un clic ailleurs ou Échap.
    $('#b-retour').addEventListener('click', function () { if (idHistorique()) history.back(); else montrerGalerie(); });
    if (!LECTURE) window.addEventListener('popstate', function () {
      var id = idHistorique(), e = id && mes.liste.filter(function (x) { return x.id === id; })[0];
      fermerFenetre();
      if (e) ouvrirScenario(id); else montrerGalerie();
    });
    window.addEventListener('simfp-taille', function () { if (LECTURE ? etat.session : document.body.dataset.vue === 'editeur') afficherScene(); });
    var menu = $('#menu-partager');
    document.addEventListener('click', function (e) { if (!menu.contains(e.target) || e.target.closest('#menu-partager > div button')) menu.open = false; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
    $('#b-ouvrir-eleve').addEventListener('click', function () { $('#f-ouvrir').click(); });
    var recommencer = function () { if (etat.session) { fermerDialogue(); etat.session = C.creerSession(etat.sc); apresDeplacement(); } };
    $('#b-recommencer').addEventListener('click', recommencer);
    if (LECTURE && C.adresseRelais(PARAMS, location)) { var bc = $('#b-classe'); bc.hidden = false; bc.addEventListener('click', fenetreClasse); }
    $('#b-recommencer-apercu').addEventListener('click', recommencer);
    $('#f-resultats').addEventListener('change', function (e) { var f = e.target.files; if (f && f.length) importerResultats(Array.prototype.slice.call(f)); e.target.value = ''; });
    $('#f-audio').addEventListener('change', function (e) {
      var f = e.target.files[0]; e.target.value = '';
      if (!f || !cibleSon) return;
      if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|wav|ogg|aac|webm)$/i.test(f.name)) { message('Ce fichier n’est pas un son.'); return; }
      poserSon(cibleSon.obj, cibleSon.cle, f, f.name).then(function () { message('Son ajouté.'); });
    });
    $('#f-media').addEventListener('change', function (e) { choisirMedia(sceneActive(), e.target.files[0]); e.target.value = ''; });
    // Glisser-déposer une photo ou une vidéo sur l'image
    var centre = $('#centre');
    centre.addEventListener('dragover', function (e) { if (etat.mode !== 'edit') return; e.preventDefault(); $('#vide').classList.add('survol'); });
    centre.addEventListener('dragleave', function () { $('#vide').classList.remove('survol'); });
    centre.addEventListener('drop', function (e) {
      if (etat.mode !== 'edit') return;
      e.preventDefault(); $('#vide').classList.remove('survol');
      var f = e.dataTransfer && e.dataTransfer.files[0];
      if (f) choisirMedia(sceneActive(), f);
    });
    // Thème partagé avec l'éditeur SimFP VR
    var themeActuel = function () { try { var t = localStorage.getItem('simfp.theme'); return t === 'light' || t === 'dark' ? t : 'auto'; } catch (e) { return 'auto'; } };
    var majTheme = function () { var t = themeActuel(); document.querySelectorAll('[data-theme-choix]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.themeChoix === t)); }); };
    document.querySelectorAll('[data-theme-choix]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.dataset.themeChoix;
        if (t === 'auto') { document.documentElement.removeAttribute('data-theme'); try { localStorage.removeItem('simfp.theme'); } catch (e) { /* aucun */ } }
        else { document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('simfp.theme', t); } catch (e) { /* aucun */ } }
        majTheme();
      });
    });
    majTheme();
    $('#f-ouvrir').addEventListener('change', function (e) {
      var f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      if (LECTURE) f.arrayBuffer().then(function (buf) { fermerDialogue(); lancerLecture(chargerEnMemoire(new Uint8Array(buf))); }).catch(function (err) { message(err.message); });
      else importer(f);
    });
    $('#fenetre').addEventListener('click', function (e) { if (e.target.id === 'fenetre') fermerFenetre(); });

    if (LECTURE) {
      demarrerLecture();
      var salle = ''; try { salle = sessionStorage.getItem('simfp.salle') || ''; } catch (e) { salle = ''; }
      if (C.codeSalleValide(salle) && !PARAMS.get('salle')) rejoindreClasse(salle);
      return;
    }
    chargerListe();
    chargerCleTI();
    // Un scénario protégé se verrouille dès qu'on quitte l'onglet (comme dans l'outil 3D).
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') verrouillerTout(); });
    window.addEventListener('pagehide', function () { verrouillerTout(); });
    bdTout().then(function (lignes) {
      (lignes || []).forEach(function (l) { medias[l.id] = { blob: l.blob, url: URL.createObjectURL(l.blob) }; });
      // On arrive sur les tuiles; un rechargement de la page revient au scénario qui était ouvert.
      var id = idHistorique(), e = id && mes.liste.filter(function (x) { return x.id === id; })[0];
      if (e && !verrouille(e)) ouvrirScenario(id); else montrerGalerie();
      mediasInutilises();
    });
  }
  // API minimale pour les tests automatisés
  window.SimFPScenarios = { etat: etat, mes: mes, ouvrirScenario: ouvrirScenario, importerOctets: importerOctets, zipDe: zipDe, afficherBibliotheque: afficherBibliotheque, jouer: jouer, editer: editer, rafraichir: rafraichir, chargerExemple: chargerExemple, clicPointJeu: clicPointJeu, poserQuestion: poserQuestion, apresDeplacement: apresDeplacement, sons: function () { return { scene: !sonScene.paused, boucle: sonScene.loop, point: !sonPoint.paused }; }, exporterScorm: exporterScorm, scorm: scorm, rejoindreClasse: rejoindreClasse, classe: classe, verrouiller: verrouiller, toutExporter: toutExporter, panneauTI: panneauTI };

  var sc = document.querySelector('a-scene');
  if (sc.hasLoaded) demarrer(); else sc.addEventListener('loaded', demarrer);
})();
