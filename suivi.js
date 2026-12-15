/* SimFP VR · Suivi de la compétence (page Classe en direct de l'enseignant).
 * L'enseignant ouvre son fichier de suivi (CSV préparé d'avance : une ligne par élève, une colonne « Code » avec le
 * code de 3 lettres donné à l'élève, une colonne « Prénom », puis une colonne par scénario de la compétence).
 * Chaque résultat reçu d'un élève s'inscrit dans sa ligne, dans la colonne du scénario (le meilleur essai est gardé),
 * et le bilan « Scénarios réussis » est recalculé. Avec Chrome ou Edge, le fichier est réenregistré tout seul;
 * ailleurs, « Télécharger le fichier à jour ». Rien ne quitte l'ordinateur de l'enseignant.
 * Un journal détaillé (chaque essai, points par critère) se télécharge aussi. */
(function () {
  'use strict';
  var FIXES = { code: /^code/i, prenom: /^pr[ée]nom/i, nom: /^nom\b/i, groupe: /^groupe/i, bilan: /^sc[ée]narios r[ée]ussis/i, critiques: /^erreurs? critiques?/i, activite: /^derni[èe]re activit[ée]/i, note: /^(remarques?|notes?|commentaires?)/i };
  var BILAN = 'Scénarios réussis', CRITIQUES = 'Erreurs critiques', ACTIVITE = 'Dernière activité';
  var table = null;     // { entetes: [], lignes: [[]], nom: '' }
  var poignee = null;   // FileSystemFileHandle (Chrome, Edge)
  var journal = [];     // chaque essai reçu pendant la séance
  var nonEnregistre = false;
  var attente = {};     // results received while no file was open (the headsets keep them)
  var surOuverture = null;
  var enBase = false;   // true while the encrypted base drives the table (suivi-base.js)
  function $(s) { return document.querySelector(s); }

  /* ---------- CSV ---------- */
  function lireCsv(texte) {
    texte = texte.replace(/^﻿/, '');
    var premiere = texte.split(/\r?\n/)[0] || '';
    var sep = (premiere.match(/;/g) || []).length >= (premiere.match(/,/g) || []).length ? ';' : ',';
    if ((premiere.match(/\t/g) || []).length > (premiere.match(new RegExp(sep, 'g')) || []).length) sep = '\t';
    var lignes = [], ligne = [], champ = '', guillemets = false;
    for (var i = 0; i < texte.length; i++) {
      var c = texte[i];
      if (guillemets) {
        if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; }
        else if (c === '"') guillemets = false;
        else champ += c;
      } else if (c === '"') guillemets = true;
      else if (c === sep) { ligne.push(champ); champ = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && texte[i + 1] === '\n') i++; ligne.push(champ); lignes.push(ligne); ligne = []; champ = ''; }
      else champ += c;
    }
    if (champ !== '' || ligne.length) { ligne.push(champ); lignes.push(ligne); }
    lignes = lignes.filter(function (l) { return l.some(function (x) { return String(x).trim() !== ''; }); });
    return { entetes: (lignes.shift() || []).map(function (x) { return String(x).trim(); }), lignes: lignes };
  }
  function champCsv(v) { var t = v == null ? '' : String(v); return /[;"\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }
  function ecrireCsv(t) {
    return '﻿' + [t.entetes].concat(t.lignes).map(function (l) {
      var c = l.slice(); while (c.length < t.entetes.length) c.push('');
      return c.map(champCsv).join(';');
    }).join('\r\n') + '\r\n';
  }

  /* ---------- Colonnes ---------- */
  function norm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function colonne(re) { for (var i = 0; i < table.entetes.length; i++) if (re.test(table.entetes[i])) return i; return -1; }
  function estFixe(entete) { return Object.keys(FIXES).some(function (k) { return FIXES[k].test(entete); }) || !String(entete).trim(); }
  function colonnesScenarios() { var r = []; table.entetes.forEach(function (e, i) { if (!estFixe(e)) r.push(i); }); return r; }
  function ajouterColonne(nom) { table.entetes.push(nom); table.lignes.forEach(function (l) { while (l.length < table.entetes.length) l.push(''); }); return table.entetes.length - 1; }
  function colonneScenario(titre) {
    var n = norm(titre), cols = colonnesScenarios();
    for (var k = 0; k < cols.length; k++) { var e = norm(table.entetes[cols[k]]); if (e && (e === n || n.indexOf(e) === 0 || e.indexOf(n) === 0)) return cols[k]; }
    // Nouvelle colonne avant les colonnes de bilan, s'il y en a
    var avant = [colonne(FIXES.bilan), colonne(FIXES.critiques), colonne(FIXES.activite)].filter(function (i) { return i >= 0; });
    if (!avant.length) return ajouterColonne(titre);
    var pos = Math.min.apply(null, avant);
    table.entetes.splice(pos, 0, titre);
    table.lignes.forEach(function (l) { while (l.length < table.entetes.length - 1) l.push(''); l.splice(pos, 0, ''); });
    return pos;
  }
  function nouveauFichier() { return { entetes: ['Code', 'Prénom'], lignes: [], nom: 'suivi-competence.csv' }; }

  /* ---------- Un résultat reçu ---------- */
  function lireCase(t) {
    t = String(t || '');
    var m = /(\d+)\s*\/\s*(\d+)/.exec(t), e = /(\d+)\s*essai/.exec(t);
    return t.trim() ? { reussi: /^r[ée]ussi/i.test(t), score: m ? Number(m[1]) : -Infinity, essais: e ? Number(e[1]) : 1 } : null;
  }
  function texteCase(r, essais) { return (r.reussi ? 'Réussi ' : r.critique ? 'Erreur critique ' : 'À revoir ') + r.score + '/' + r.maximum + ' · ' + essais + (essais > 1 ? ' essais' : ' essai'); }
  function recevoir(r) {
    if (!r || typeof r.code !== 'string' || !/^\p{L}{3}$/u.test(r.code)) return false;
    if (journal.some(function (x) { return x.id === r.id; })) return true; // déjà reçu (renvoi après une coupure)
    // Encrypted follow-up base open (suivi-base.js): the result goes there; locked: the headset keeps it
    if (enBase) {
      if (!window.SuiviBase || !window.SuiviBase.recevoir(r)) { attente[r.id] = true; afficher(''); return false; }
      delete attente[r.id]; journal.push(r); afficher(''); return true;
    }
    // No file open yet: not confirmed, so the headset keeps it and sends it again once the file is open
    if (!table) { attente[r.id] = true; afficher(''); return false; }
    delete attente[r.id];
    journal.push(r);
    var code = r.code.toUpperCase(), cCode = colonne(FIXES.code);
    if (cCode < 0) { table.entetes.unshift('Code'); table.lignes.forEach(function (l) { l.unshift(''); }); cCode = 0; }
    var ligne = table.lignes.filter(function (l) { return String(l[cCode] || '').trim().toUpperCase() === code; })[0];
    var inconnu = !ligne;
    if (!ligne) {
      ligne = table.entetes.map(function () { return ''; }); ligne[cCode] = code;
      var cp = colonne(FIXES.prenom); if (cp >= 0) ligne[cp] = r.nom || '';
      table.lignes.push(ligne);
    }
    var col = colonneScenario(r.scenario);
    while (ligne.length < table.entetes.length) ligne.push('');
    var avant = lireCase(ligne[col]), essais = (avant ? avant.essais : 0) + 1;
    var meilleur = !avant || (r.reussi && !avant.reussi) || (r.reussi === avant.reussi && r.score >= avant.score);
    ligne[col] = meilleur ? texteCase(r, essais) : String(ligne[col]).replace(/\d+\s*essais?/, essais + ' essais');
    bilanLigne(ligne, true);
    // A new scenario column changes the total for everyone who already has results
    table.lignes.forEach(function (l) { if (l !== ligne && colonnesScenarios().some(function (c) { return String(l[c] || '').trim(); })) bilanLigne(l, false); });
    nonEnregistre = true;
    afficher(inconnu ? 'Code ' + code + ' absent de votre liste : ligne ajoutée.' : '');
    enregistrer();
    return true;
  }
  function bilanLigne(ligne, activite) {
    var cols, reussis, critiques;
    var cb = colonne(FIXES.bilan); if (cb < 0) cb = ajouterColonne(BILAN);
    var cc = colonne(FIXES.critiques); if (cc < 0) cc = ajouterColonne(CRITIQUES);
    var ca = colonne(FIXES.activite); if (ca < 0) ca = ajouterColonne(ACTIVITE);
    while (ligne.length < table.entetes.length) ligne.push('');
    // Recalculé après l'ajout éventuel des colonnes de bilan (elles ne comptent pas comme scénarios)
    cols = colonnesScenarios(); reussis = 0; critiques = 0;
    cols.forEach(function (c) { var x = lireCase(ligne[c]); if (x && x.reussi) reussis++; if (/critique/i.test(ligne[c] || '')) critiques++; });
    ligne[cb] = reussis + ' / ' + cols.length + (reussis === cols.length && cols.length ? ' : compétence complète' : '');
    ligne[cc] = String(critiques);
    if (activite) ligne[ca] = new Date().toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' });
  }

  /* ---------- Fichier ---------- */
  function enregistrer() {
    if (!poignee || !table) return;
    var texte = ecrireCsv(table);
    poignee.createWritable().then(function (w) { return w.write(new Blob([texte], { type: 'text/csv' })).then(function () { return w.close(); }); })
      .then(function () { nonEnregistre = false; etat('✓ Enregistré dans « ' + table.nom + ' » à ' + new Date().toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' }), true); })
      .catch(function () { etat('Impossible d’écrire dans le fichier (fermé dans Excel ?). Utilisez « Télécharger le fichier à jour ».', false); });
  }
  /* The file chosen last time, remembered on this computer (only a link to it: the file stays where it is). */
  function base() {
    return new Promise(function (ok, non) {
      if (!window.indexedDB) return non();
      var r = indexedDB.open('simfp-suivi', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('fichiers'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { non(); };
    });
  }
  function memoriser(h) { base().then(function (db) { db.transaction('fichiers', 'readwrite').objectStore('fichiers').put(h, 'dernier'); }).catch(function () {}); }
  function dernier() {
    return base().then(function (db) { return new Promise(function (ok) { var q = db.transaction('fichiers').objectStore('fichiers').get('dernier'); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; }); }).catch(function () { return null; });
  }
  function lirePoignee(h) {
    poignee = h;
    return h.getFile().then(function (f) { return f.text().then(function (t) { charger(t, f.name); }); })
      .then(function () { memoriser(h); $('#suivi-reprendre').hidden = true; etat('✓ « ' + h.name + ' » ouvert : les résultats s’y écrivent automatiquement.', true); })
      .catch(function () { poignee = null; etat('Impossible de lire « ' + h.name + ' » (déplacé ou renommé ?). Ouvrez-le de nouveau.', false); });
  }
  function reprendre(h) {
    var p = h.requestPermission ? h.requestPermission({ mode: 'readwrite' }) : Promise.resolve('granted');
    p.then(function (x) { if (x === 'granted') lirePoignee(h); else etat('Accès refusé au fichier.', false); }).catch(function () { etat('Accès refusé au fichier.', false); });
  }
  function ouvrir() {
    if (window.showOpenFilePicker) {
      window.showOpenFilePicker({ types: [{ description: 'Fichier de suivi (CSV)', accept: { 'text/csv': ['.csv'] } }] }).then(function (h) {
        reprendre(h[0]);
      }).catch(function () { /* annulé */ });
    } else $('#suivi-fichier').click();
  }
  function charger(texte, nom) {
    var t = lireCsv(texte);
    if (!t.entetes.length) { etat('Ce fichier est vide.', false); return; }
    t.nom = nom || 'suivi-competence.csv';
    // Les résultats déjà reçus pendant la séance (avant l'ouverture du fichier) y sont reportés
    table = t; attente = {};
    afficher('');
    if (surOuverture) surOuverture(); // the headsets send what they kept
  }
  function telecharger(texte, nom) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texte], { type: 'text/csv;charset=utf-8' })); a.download = nom; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function modele() {
    var t = { entetes: ['Code', 'Prénom', 'Construire une maison : clouer l’ossature d’un mur au marteau', 'Atelier de mécanique : lever une voiture et observer le moteur'], lignes: [['ABC', 'Alex'], ['BCD', 'Sam'], ['CDE', 'Noa']] };
    telecharger(ecrireCsv(t), 'modele-suivi-competence.csv');
  }
  function journalCsv() {
    var t = { entetes: ['Date', 'Code', 'Prénom', 'Programme', 'Compétence', 'Scénario', 'Score', 'Maximum', 'Seuil', 'Résultat', 'Erreur critique', 'Points par critère'], lignes: journal.map(function (r) {
      return [new Date(r.date).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' }), r.code, r.nom, r.programme, r.competence || '', r.scenario, r.score, r.maximum, r.seuil, r.reussi ? 'Réussite' : 'À revoir', r.critique ? 'Oui' : '',
        (r.criteres || []).map(function (c) { return c.c + ' : ' + (c.pts > 0 ? '+' : '') + c.pts; }).join(' | ')];
    }) };
    telecharger(ecrireCsv(t), 'journal-essais-' + new Date().toISOString().slice(0, 10) + '.csv');
  }

  /* ---------- Fiches de suivi imprimables (une par élève) ---------- */
  function el(tag, cls, texte) { var e = document.createElement(tag); if (cls) e.className = cls; if (texte !== undefined) e.textContent = texte; return e; }
  function preparerImpression() {
    var zone = $('#suivi-impression'); if (!zone) return;
    zone.hidden = !table;
    if (!table) return;
    var cCode = colonne(FIXES.code), cp = colonne(FIXES.prenom), cn = colonne(FIXES.nom), sel = $('#fiche-eleve'), avant = sel.value;
    while (sel.firstChild) sel.removeChild(sel.firstChild);
    var tous = el('option', '', 'Tous les élèves (' + table.lignes.length + ' pages)'); tous.value = ''; sel.appendChild(tous);
    table.lignes.forEach(function (l, i) {
      var o = el('option', '', [cp >= 0 ? l[cp] : '', cn >= 0 ? l[cn] : '', cCode >= 0 && l[cCode] ? '(' + l[cCode] + ')' : ''].join(' ').replace(/\s+/g, ' ').trim() || 'Ligne ' + (i + 2));
      o.value = String(i); sel.appendChild(o);
    });
    sel.value = avant && Number(avant) < table.lignes.length ? avant : '';
    var comp = $('#fiche-competence');
    if (!comp.value) comp.value = String(table.nom || '').replace(/\.csv$/i, '').replace(/^suivi[-_ ]*/i, '').replace(/[-_]+/g, ' ');
  }
  function fiche(l, competence, avecResultats) {
    var cCode = colonne(FIXES.code), cp = colonne(FIXES.prenom), cn = colonne(FIXES.nom), cg = colonne(FIXES.groupe), cb = colonne(FIXES.bilan), cc = colonne(FIXES.critiques), cols = colonnesScenarios();
    var val = function (c) { return c >= 0 ? String(l[c] || '').trim() : ''; };
    var f = el('section', 'fiche');
    var tete = el('header'), gauche = el('div');
    gauche.appendChild(el('h1', '', 'Fiche de suivi de la compétence'));
    gauche.appendChild(el('p', 'sous', 'Compétence : ' + (competence || '______________________________')));
    gauche.appendChild(el('p', 'sous', 'SimFP VR · Simulation 3D'));
    var ident = el('div', 'ident');
    [['Élève', (val(cp) + ' ' + val(cn)).trim() || '____________________'], ['Groupe', val(cg) || '________'], ['Code', null]].forEach(function (x) {
      ident.appendChild(el('b', '', x[0] + ' :'));
      if (x[1] === null) { var c = el('span'); c.appendChild(el('span', 'code', val(cCode) || '   ')); ident.appendChild(c); } else ident.appendChild(el('span', '', x[1]));
    });
    tete.appendChild(gauche); tete.appendChild(ident); f.appendChild(tete);
    f.appendChild(el('p', 'legende', 'À chaque scénario fait dans le casque, note la date, coche comment tu te sens et ce que tu veux retravailler. Le résultat inscrit vient du suivi de ton enseignant (meilleur essai).'));
    var t = el('table'), tr = t.insertRow();
    ['Scénario', 'Résultat (enseignant)', 'Fait le', 'Je me sens prêt·e', 'Ce que je retravaille'].forEach(function (x) { tr.appendChild(el('th', '', x)); });
    cols.forEach(function (c) {
      var r = t.insertRow(), res = avecResultats ? val(c) : '';
      r.insertCell().textContent = table.entetes[c];
      var cr = r.insertCell(); cr.textContent = res; if (/^r[ée]ussi/i.test(res)) cr.className = 'reussi';
      r.insertCell().className = 'vide';
      var p = r.insertCell(); p.className = 'pret';
      ['Oui', 'Presque', 'Pas encore'].forEach(function (x, i) { if (i) p.appendChild(document.createElement('br')); p.appendChild(el('span', 'boite')); p.appendChild(document.createTextNode(x)); });
      r.insertCell().className = 'vide';
    });
    f.appendChild(t);
    var b = el('div', 'bilan');
    b.appendChild(el('span', '', 'Scénarios réussis : ' + (avecResultats && val(cb) ? val(cb) : '____ / ' + cols.length)));
    b.appendChild(el('span', '', 'Erreurs critiques : ' + (avecResultats && val(cc) ? val(cc) : '____')));
    f.appendChild(b);
    [['Ce que je réussis bien', 2], ['Ce que je dois encore pratiquer', 2], ['Mon objectif pour la prochaine séance', 2], ['Commentaire de l’enseignant·e', 2]].forEach(function (x) {
      f.appendChild(el('h2', '', x[0]));
      var z = el('div', 'lignes'); for (var i = 0; i < x[1]; i++) z.appendChild(el('div')); f.appendChild(z);
    });
    var sig = el('div', 'signatures');
    ['Signature de l’élève', 'Signature de l’enseignant·e', 'Date'].forEach(function (x) { sig.appendChild(el('div', '', x)); });
    f.appendChild(sig);
    return f;
  }
  function imprimerFiches() {
    if (!table) return;
    var zone = $('#fiches-impression'), choix = $('#fiche-eleve').value, comp = $('#fiche-competence').value.trim(), avec = $('#fiche-resultats').checked;
    while (zone.firstChild) zone.removeChild(zone.firstChild);
    (choix === '' ? table.lignes : [table.lignes[Number(choix)]]).forEach(function (l) { zone.appendChild(fiche(l, comp, avec)); });
    window.print();
  }

  /* ---------- Affichage ---------- */
  function etat(texte, ok) { var e = $('#suivi-etat'); e.textContent = texte; e.className = 'small ' + (ok ? 'ok' : 'ko'); }
  function afficher(avis) {
    var zone = $('#suivi-tableau');
    while (zone.firstChild) zone.removeChild(zone.firstChild);
    $('#suivi-telecharger').disabled = !table;
    $('#suivi-journal').disabled = !journal.length;
    var n = Object.keys(attente).length;
    $('#suivi-avis').textContent = avis || (n && !table ? n + ' résultat(s) en attente dans les casques : ' + (enBase || (window.SuiviBase && document.querySelector('#base-deverrouiller:not([hidden])')) ? 'déverrouillez la base de suivi' : 'ouvrez votre base ou votre fichier de suivi') + ' pour les recevoir.' : '');
    preparerImpression();
    if (!table) return;
    var cCode = colonne(FIXES.code), cp = colonne(FIXES.prenom), cb = colonne(FIXES.bilan), cols = colonnesScenarios();
    var tab = document.createElement('table'); tab.className = 'suivi';
    var tete = tab.insertRow(); ['Code', 'Prénom', 'Réussis'].forEach(function (t) { var th = document.createElement('th'); th.textContent = t; tete.appendChild(th); });
    table.lignes.forEach(function (l) {
      var tr = tab.insertRow();
      [cCode >= 0 ? l[cCode] : '', cp >= 0 ? l[cp] : '', cb >= 0 && l[cb] ? l[cb] : '0 / ' + cols.length].forEach(function (t) { tr.insertCell().textContent = t || ''; });
      if (/compl[èe]te/.test(cb >= 0 ? l[cb] || '' : '')) tr.className = 'complet';
    });
    zone.appendChild(tab);
    var s = document.createElement('p'); s.className = 'muted small';
    s.textContent = cols.length + (cols.length > 1 ? ' scénarios' : ' scénario') + ' dans la compétence · ' + journal.length + ' essai(s) reçu(s) pendant cette séance';
    zone.appendChild(s);
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('#suivi-ouvrir').addEventListener('click', ouvrir);
    $('#suivi-modele').addEventListener('click', modele);
    $('#suivi-telecharger').addEventListener('click', function () { if (table) { telecharger(ecrireCsv(table), table.nom); if (!poignee) nonEnregistre = false; } });
    $('#suivi-journal').addEventListener('click', journalCsv);
    $('#fiche-imprimer').addEventListener('click', imprimerFiches);
    $('#suivi-fichier').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0]; e.target.value = '';
      if (f) f.text().then(function (t) { charger(t, f.name); etat('Fichier lu. Ce navigateur ne peut pas l’enregistrer tout seul : cliquez « Télécharger le fichier à jour » à la fin de la séance.', true); });
    });
    afficher('');
    // The file used last time on this computer: one click to take it up again
    if (window.showOpenFilePicker) dernier().then(function (h) {
      if (!h) return;
      var b = $('#suivi-reprendre'); b.hidden = false; b.textContent = '↻ Reprendre « ' + h.name + ' »';
      b.onclick = function () { reprendre(h); };
      if (h.queryPermission) h.queryPermission({ mode: 'readwrite' }).then(function (x) { if (x === 'granted') lirePoignee(h); }).catch(function () {});
    });
  });
  window.addEventListener('beforeunload', function (e) { if (nonEnregistre) { e.preventDefault(); e.returnValue = ''; } });

  /* Called by suivi-base.js: t = table built from the base (open), null = base locked. */
  function majBase(t) {
    if (t) {
      var premier = !enBase || !table;
      enBase = true; table = t; poignee = null; nonEnregistre = false; $('#suivi-reprendre').hidden = true;
      if (premier) attente = {};
      afficher('');
      if (premier && surOuverture) surOuverture(); // the headsets send what they kept
    } else if (enBase) { table = null; afficher(''); }
  }
  window.SuiviCompetence = { recevoir: recevoir, surOuverture: function (f) { surOuverture = f; }, _table: function () { return table; }, _charger: charger,
    _majBase: majBase, _lireCsv: lireCsv, _ecrireCsv: ecrireCsv, FIXES: FIXES };
})();
