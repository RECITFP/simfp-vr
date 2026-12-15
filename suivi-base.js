/* SimFP VR · Base de suivi chiffrée (page Classe en direct de l'enseignant).
 * Les élèves, les scénarios suivis et CHAQUE essai sont gardés dans une base SQLite (sql.js), elle-même chiffrée
 * (AES-256-GCM) dans un fichier de l'ordinateur de l'enseignant : SimFP-suivi.sqlite.chiffre. Rien ne va sur Internet.
 * La clé de la base est protégée deux fois : par le mot de passe administrateur et par une clé de secours imprimée
 * à la création (PBKDF2-SHA-256, 600 000 tours). Sans l'un ou l'autre, le fichier est illisible.
 * Chrome, Edge : un dossier choisi une fois, fichier réécrit après chaque résultat, une copie par jour dans
 * « Sauvegardes » (30 dernières). Ailleurs : fichier gardé dans le navigateur + copie chiffrée à télécharger.
 * La base se verrouille après 15 minutes sans activité; les résultats reçus pendant ce temps attendent dans les casques. */
(function () {
  'use strict';
  var FICHIER = 'SimFP-suivi.sqlite.chiffre', ENTETE = 'SIMFP-SUIVI-CHIFFRE\n', TOURS = 600000, GARDER = 30, INACTIVITE = 15 * 60e3;
  var SCHEMA = [
    "CREATE TABLE IF NOT EXISTS eleves (code TEXT PRIMARY KEY, prenom TEXT NOT NULL DEFAULT '', nom TEXT NOT NULL DEFAULT '', groupe TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', cree TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS scenarios (titre TEXT PRIMARY KEY, ordre INTEGER NOT NULL DEFAULT 0)",
    "CREATE TABLE IF NOT EXISTS essais (id TEXT PRIMARY KEY, recu TEXT NOT NULL, date TEXT, code TEXT NOT NULL, nom TEXT, programme TEXT, competence TEXT, scenario TEXT NOT NULL, score REAL, maximum REAL, seuil REAL, reussi INTEGER NOT NULL DEFAULT 0, critique INTEGER NOT NULL DEFAULT 0, criteres TEXT, source TEXT NOT NULL DEFAULT 'casque')",
    "CREATE INDEX IF NOT EXISTS essais_code ON essais (code, scenario)",
    "CREATE TABLE IF NOT EXISTS config (cle TEXT PRIMARY KEY, valeur TEXT)"
  ].join(';\n');
  var SQL = null, db = null, cle = null, cleBrute = null, entete = null, dossier = null, mode = null;
  var minuterie = null, inactif = null, sale = false, dernierEnr = null;
  var enc = new TextEncoder(), dec = new TextDecoder();
  function $(s) { return document.querySelector(s); }
  function S() { return window.SuiviCompetence; }

  /* ---------------- chiffrement ---------------- */
  function hasard(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  function b64(u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
  function deb64(t) { var s = atob(t), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function deriver(secret, sel, tours) {
    return crypto.subtle.importKey('raw', enc.encode(String(secret).normalize('NFC')), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sel, iterations: tours, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function emballer(secret, brute) {
    var sel = hasard(16), iv = hasard(12);
    return deriver(secret, sel, TOURS).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, brute); })
      .then(function (ct) { return { sel: b64(sel), iv: b64(iv), ct: b64(new Uint8Array(ct)) }; });
  }
  function deballer(secret, o, tours) {
    return deriver(secret, deb64(o.sel), tours).then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: deb64(o.iv) }, k, deb64(o.ct)); })
      .then(function (b) { return new Uint8Array(b); });
  }
  function importerCle(brute) { return crypto.subtle.importKey('raw', brute, 'AES-GCM', false, ['encrypt', 'decrypt']); }
  /* Clé de secours : 20 caractères sans confusion possible (pas de O/0, I/1), en 4 groupes. */
  function nouvelleCleSecours() { var a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', h = hasard(20), t = ''; for (var i = 0; i < 20; i++) t += a[h[i] % a.length] + (i % 5 === 4 && i < 19 ? '-' : ''); return t; }
  function normSecours(t) { return String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function lireFichier(octets) {
    var tete = enc.encode(ENTETE);
    for (var i = 0; i < tete.length; i++) if (octets[i] !== tete[i]) throw new Error('Ce fichier n’est pas une base de suivi SimFP chiffrée.');
    var fin = octets.indexOf(10, tete.length);
    if (fin < 0) throw new Error('Fichier de suivi abîmé.');
    return { entete: JSON.parse(dec.decode(octets.subarray(tete.length, fin))), corps: octets.subarray(fin + 1) };
  }
  function chiffrerBase() {
    var iv = hasard(12), brut = db.export();
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, cle, brut).then(function (ct) {
      entete.modifie = new Date().toISOString();
      var t = enc.encode(ENTETE + JSON.stringify(entete) + '\n'), c = new Uint8Array(ct), out = new Uint8Array(t.length + 12 + c.length);
      out.set(t, 0); out.set(iv, t.length); out.set(c, t.length + 12);
      return out;
    });
  }

  /* ---------------- stockage (dossier ou navigateur) ---------------- */
  function idb() {
    return new Promise(function (ok, ko) {
      var r = indexedDB.open('simfp-suivi', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('fichiers'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ko(r.error); };
    });
  }
  function idbLire(k) { return idb().then(function (d) { return new Promise(function (ok) { var q = d.transaction('fichiers').objectStore('fichiers').get(k); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; }); }).catch(function () { return null; }); }
  function idbEcrire(k, v) { return idb().then(function (d) { return new Promise(function (ok, ko) { var t = d.transaction('fichiers', 'readwrite'); t.objectStore('fichiers').put(v, k); t.oncomplete = ok; t.onerror = function () { ko(t.error); }; }); }); }
  var dossierPossible = 'showDirectoryPicker' in window;
  function permission(h, clic) {
    return h.queryPermission({ mode: 'readwrite' }).then(function (p) { return p === 'granted' || !clic ? p : h.requestPermission({ mode: 'readwrite' }); }).then(function (p) { return p === 'granted'; });
  }
  function lireOctets() {
    if (mode === 'dossier') return dossier.getFileHandle(FICHIER).then(function (f) { return f.getFile(); }).then(function (f) { return f.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); })
      .catch(function (e) { if (e.name === 'NotFoundError') return null; throw e; });
    return idbLire('base-octets');
  }
  function ecrireDans(d, nom, octets) { return d.getFileHandle(nom, { create: true }).then(function (f) { return f.createWritable(); }).then(function (w) { return w.write(octets).then(function () { return w.close(); }); }); }
  function enregistrer() {
    clearTimeout(minuterie);
    if (!db) return Promise.resolve();
    return chiffrerBase().then(function (o) { return mode === 'dossier' ? ecrireDans(dossier, FICHIER, o) : idbEcrire('base-octets', o); })
      .then(function () { sale = false; dernierEnr = new Date(); majEtat(); })
      .catch(function (e) { majEtat('Enregistrement impossible : ' + e.message); });
  }
  function planifier() { sale = true; clearTimeout(minuterie); minuterie = setTimeout(enregistrer, 400); }
  function sauvegarde(force) {
    if (mode !== 'dossier' || !db) return Promise.resolve(null);
    var jour = new Date().toLocaleDateString('sv-SE'), nom = 'SimFP-suivi-' + jour + (force ? '-' + new Date().toTimeString().slice(0, 5).replace(':', 'h') : '') + '.sqlite.chiffre', s;
    return dossier.getDirectoryHandle('Sauvegardes', { create: true }).then(function (d) {
      s = d;
      return force ? null : s.getFileHandle(nom).then(function () { return 'existe'; }, function () { return null; });
    }).then(function (x) {
      if (x === 'existe') return null;
      return chiffrerBase().then(function (o) { return ecrireDans(s, nom, o); }).then(function () { return nettoyer(s); }).then(function () { return dossier.name + ' › Sauvegardes › ' + nom; });
    });
  }
  function nettoyer(s) {
    var noms = [], it = s.entries();
    function suivant() { return it.next().then(function (r) { if (r.done) return; if (r.value[1].kind === 'file' && /^SimFP-suivi-\d{4}-\d\d-\d\d.*\.sqlite\.chiffre$/.test(r.value[0])) noms.push(r.value[0]); return suivant(); }); }
    return suivant().then(function () { noms.sort(); return Promise.all(noms.slice(0, Math.max(0, noms.length - GARDER)).map(function (n) { return s.removeEntry(n); })); });
  }

  /* ---------------- base SQLite ---------------- */
  function chargerSql() {
    if (SQL) return Promise.resolve(SQL);
    return new Promise(function (ok, ko) {
      if (window.initSqlJs) return ok();
      var sc = document.createElement('script'); sc.src = './vendor/sqljs/sql-wasm.js'; sc.onload = ok; sc.onerror = function () { ko(new Error('Moteur SQLite introuvable.')); }; document.head.appendChild(sc);
    }).then(function () { return window.initSqlJs({ locateFile: function (f) { return './vendor/sqljs/' + f; } }); }).then(function (s) { SQL = s; return s; });
  }
  function lignes(sql, p) { var st = db.prepare(sql), out = []; try { st.bind(p || []); while (st.step()) out.push(st.getAsObject()); } finally { st.free(); } return out; }
  function exec(sql, p) { db.run(sql, p || []); }
  function config(k, v) { if (v === undefined) { var r = lignes('SELECT valeur FROM config WHERE cle = ?', [k])[0]; return r ? r.valeur : ''; } exec('INSERT INTO config (cle, valeur) VALUES (?, ?) ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur', [k, v]); }
  function maintenant() { return new Date().toISOString(); }
  function norm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  /** Le titre de scénario connu qui correspond (même logique que le fichier CSV), sinon il est ajouté. */
  function scenario(titre, suivre) {
    var n = norm(titre), l = lignes('SELECT titre FROM scenarios ORDER BY ordre, titre');
    for (var i = 0; i < l.length; i++) { var e = norm(l[i].titre); if (e && (e === n || n.indexOf(e) === 0 || e.indexOf(n) === 0)) { if (suivre) exec('UPDATE scenarios SET suivi = 1 WHERE titre = ?', [l[i].titre]); return l[i].titre; } }
    var o = (lignes('SELECT COALESCE(MAX(ordre), 0) + 1 AS o FROM scenarios')[0] || { o: 1 }).o;
    // A scenario outside the teacher's list: its attempts are kept, but it is shown only if the teacher wants extra scenarios added
    exec('INSERT INTO scenarios (titre, ordre, suivi) VALUES (?, ?, ?)', [String(titre).trim(), o, suivre || config('choix') !== '1' || config('auto') === '1' ? 1 : 0]);
    return String(titre).trim();
  }
  /* Codes de 3 lettres : sans I, O, Q (confondus avec 1, 0) ni mots gênants. */
  var LETTRES = 'ABCDEFGHJKLMNPRSTUVWXYZ', EVITER = /^(CUL|CON|PET|PUE|ZOB|NUL|SEX|FUC|FUK|GAY|NUE|NUS|PIS|PUT|KKK|WTF|LOL|MDR|SUC|BIT|POO|ASS|FAT|KUL|KON|VOL|TUE|MAL|MOR|GRS)$/;
  function nouveauCode(pris) {
    for (var essai = 0; essai < 5000; essai++) {
      var h = hasard(3), c = LETTRES[h[0] % 23] + LETTRES[h[1] % 23] + LETTRES[h[2] % 23];
      if (!EVITER.test(c) && !pris[c]) { pris[c] = 1; return c; }
    }
    throw new Error('Plus de code libre.');
  }
  function codesPris() { var p = {}; lignes('SELECT code FROM eleves').forEach(function (x) { p[x.code] = 1; }); return p; }
  function eleve(code, prenom) {
    if (!lignes('SELECT 1 FROM eleves WHERE code = ?', [code]).length) { exec('INSERT INTO eleves (code, prenom, cree) VALUES (?, ?, ?)', [code, String(prenom || '').slice(0, 60), maintenant()]); return true; }
    return false;
  }
  /** Le tableau affiché et imprimé (mêmes colonnes que le fichier CSV) : meilleur essai par élève et scénario. */
  function versTable() {
    var scen = lignes('SELECT titre FROM scenarios WHERE suivi = 1 ORDER BY ordre, titre').map(function (x) { return x.titre; });
    var el = lignes('SELECT * FROM eleves ORDER BY groupe, prenom COLLATE NOCASE, nom COLLATE NOCASE, code');
    var es = lignes('SELECT code, scenario, score, maximum, reussi, critique, recu FROM essais ORDER BY recu');
    var par = {};
    es.forEach(function (e) {
      var k = e.code + '\u0000' + e.scenario, p = par[k] || (par[k] = { n: 0, best: null, critique: false });
      p.n++; if (e.critique) p.critique = true;
      var b = p.best; if (!b || (e.reussi && !b.reussi) || (e.reussi === b.reussi && e.score >= b.score)) p.best = e;
      par[e.code + '\u0000@'] = Math.max(par[e.code + '\u0000@'] || 0, Date.parse(e.recu));
    });
    var entetes = ['Code', 'Prénom', 'Nom', 'Groupe'].concat(scen, ['Scénarios réussis', 'Erreurs critiques', 'Dernière activité']);
    var t = el.map(function (x) {
      var reussis = 0, critiques = 0;
      var cases = scen.map(function (s) {
        var p = par[x.code + '\u0000' + s]; if (!p) return '';
        var b = p.best; if (b.reussi) reussis++; if (p.critique) critiques++;
        return (b.reussi ? 'Réussi ' : b.critique ? 'Erreur critique ' : 'À revoir ') + fmt(b.score) + '/' + fmt(b.maximum) + ' · ' + p.n + (p.n > 1 ? ' essais' : ' essai');
      });
      var der = par[x.code + '\u0000@'];
      return [x.code, x.prenom, x.nom, x.groupe].concat(cases, [reussis + ' / ' + scen.length + (reussis === scen.length && scen.length ? ' : compétence complète' : ''), String(critiques), der ? new Date(der).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' }) : '']);
    });
    return { entetes: entetes, lignes: t, nom: config('competence') || '', base: true };
  }
  function fmt(n) { return n == null ? '?' : String(Math.round(Number(n) * 10) / 10); }
  function rafraichir() { if (S()) S()._majBase(db ? versTable() : null); majEtat(); }
  function ouvrirOctetsSql(brut) {
    if (db) db.close();
    db = new SQL.Database(brut || undefined);
    db.exec(SCHEMA);
    // v2: the teacher chooses the scenarios to follow (suivi = 1); the others keep their attempts, hidden
    if (!lignes('PRAGMA table_info(scenarios)').some(function (c) { return c.name === 'suivi'; })) db.run('ALTER TABLE scenarios ADD COLUMN suivi INTEGER NOT NULL DEFAULT 1');
  }

  /* ---------------- création, déverrouillage, verrouillage ---------------- */
  function creer(mdp, competence) {
    var secours = nouvelleCleSecours();
    cleBrute = hasard(32);
    return chargerSql().then(function () { return Promise.all([emballer(mdp, cleBrute), emballer(normSecours(secours), cleBrute), importerCle(cleBrute)]); }).then(function (r) {
      entete = { format: 'simfp-suivi-chiffre', version: 1, chiffrement: 'AES-256-GCM', derivation: 'PBKDF2-SHA-256', tours: TOURS, mdp: r[0], secours: r[1], cree: maintenant() };
      cle = r[2];
      ouvrirOctetsSql(null);
      config('competence', competence || ''); config('cree', maintenant());
      return enregistrer();
    }).then(function () { return sauvegarde(false).catch(function () {}); }).then(function () { demarrerInactivite(); rafraichir(); return secours; });
  }
  function dechiffrer(octets, secret, parSecours) {
    var f = lireFichier(octets), e = f.entete;
    return chargerSql().then(function () { return deballer(parSecours ? normSecours(secret) : secret, parSecours ? e.secours : e.mdp, e.tours || TOURS); })
      .catch(function () { throw new Error(parSecours ? 'Clé de secours incorrecte.' : 'Mot de passe incorrect.'); })
      .then(function (brute) {
        cleBrute = brute; entete = e;
        return importerCle(brute);
      }).then(function (k) {
        cle = k;
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: f.corps.subarray(0, 12) }, k, f.corps.subarray(12)).catch(function () { throw new Error('Fichier de suivi abîmé (contenu illisible).'); });
      }).then(function (brut) { ouvrirOctetsSql(new Uint8Array(brut)); });
  }
  function deverrouiller(secret, parSecours) {
    return lireOctets().then(function (o) {
      if (!o) throw new Error('Aucune base de suivi ici. Créez-la d’abord.');
      return dechiffrer(o, secret, parSecours).then(function () { return sauvegarde(false); });
    }).then(function () { demarrerInactivite(); rafraichir(); });
  }
  function verrouiller(raison) {
    var p = sale ? enregistrer() : Promise.resolve();
    return p.then(function () {
      if (db) db.close(); db = null; cle = null; cleBrute = null;
      clearTimeout(inactif); rafraichir(); majEtat(raison || '');
    });
  }
  function demarrerInactivite() { clearTimeout(inactif); inactif = setTimeout(function () { verrouiller('🔒 Verrouillée après 15 minutes sans activité. Les résultats attendent dans les casques.'); }, INACTIVITE); }
  ['pointerdown', 'keydown', 'wheel'].forEach(function (ev) { document.addEventListener(ev, function () { if (db) demarrerInactivite(); }, { passive: true }); });
  window.addEventListener('beforeunload', function (e) { if (sale) { enregistrer(); e.preventDefault(); e.returnValue = ''; } });
  function changerMotDePasse(nouveau) { return emballer(nouveau, cleBrute).then(function (o) { entete.mdp = o; return enregistrer(); }); }
  function verifierMotDePasse(mdp) { return deballer(mdp, entete.mdp, entete.tours || TOURS).then(function () { return true; }, function () { return false; }); }

  /* ---------------- un résultat reçu d'un casque ---------------- */
  function recevoir(r) {
    if (!db) return false;
    var code = String(r.code).toUpperCase();
    if (lignes('SELECT 1 FROM essais WHERE id = ?', [String(r.id)]).length) return true;
    var nouveau = eleve(code, r.nom);
    exec('INSERT INTO essais (id, recu, date, code, nom, programme, competence, scenario, score, maximum, seuil, reussi, critique, criteres) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [String(r.id), maintenant(), r.date ? new Date(r.date).toISOString() : maintenant(), code, String(r.nom || '').slice(0, 60), r.programme || '', r.competence || '', scenario(r.scenario || 'Scénario'),
        Number(r.score) || 0, Number(r.maximum) || 0, r.seuil == null ? null : Number(r.seuil), r.reussi ? 1 : 0, r.critique ? 1 : 0, JSON.stringify(r.criteres || [])]);
    planifier(); rafraichir();
    if (nouveau) setTimeout(function () { var a = $('#suivi-avis'); if (a) a.textContent = 'Code ' + code + ' absent de votre liste d’élèves : ajouté (prénom : ' + (r.nom || '?') + ').'; }, 0);
    return true;
  }

  /* ---------------- import d'un fichier CSV (liste d'élèves ou ancien fichier de suivi) ---------------- */
  function importerCsv(texte) {
    var C = S(), t = C._lireCsv(texte), F = C.FIXES, col = function (re) { for (var i = 0; i < t.entetes.length; i++) if (re.test(t.entetes[i])) return i; return -1; };
    var cc = col(F.code), cp = col(F.prenom), cn = col(F.nom), cg = col(F.groupe);
    if (cc < 0 && cp < 0) throw new Error('Colonne « Code » ou « Prénom » introuvable dans ce fichier.');
    var pris = codesPris(), generes = 0;
    var fixe = function (e) { return Object.keys(F).some(function (k) { return F[k].test(e); }) || !String(e).trim(); };
    var cols = []; t.entetes.forEach(function (e, i) { if (!fixe(e)) cols.push(i); });
    var nE = 0, nR = 0, refuses = 0;
    db.run('SAVEPOINT imp');
    try {
      cols.forEach(function (c) { scenario(t.entetes[c], true); });
      t.lignes.forEach(function (l) {
        var code = cc >= 0 ? String(l[cc] || '').trim().toUpperCase() : '';
        if (!code && cp >= 0 && String(l[cp] || '').trim()) { code = nouveauCode(pris); generes++; }
        if (!/^\p{L}{3}$/u.test(code)) { if (code) refuses++; return; }
        var v = function (i) { return i >= 0 ? String(l[i] || '').trim().slice(0, 60) : ''; };
        if (eleve(code, v(cp))) nE++;
        exec("UPDATE eleves SET prenom = CASE WHEN ? <> '' THEN ? ELSE prenom END, nom = CASE WHEN ? <> '' THEN ? ELSE nom END, groupe = CASE WHEN ? <> '' THEN ? ELSE groupe END WHERE code = ?", [v(cp), v(cp), v(cn), v(cn), v(cg), v(cg), code]);
        cols.forEach(function (c) {
          var x = String(l[c] || '').trim(); if (!x) return;
          var m = /(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/.exec(x), titre = scenario(t.entetes[c], true);
          var id = 'import-' + code + '-' + norm(titre);
          if (lignes('SELECT 1 FROM essais WHERE id = ?', [id]).length) return;
          exec('INSERT INTO essais (id, recu, date, code, nom, scenario, score, maximum, reussi, critique, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [id, maintenant(), null, code, v(cp), titre, m ? Number(m[1].replace(',', '.')) : 0, m ? Number(m[2].replace(',', '.')) : 0, /^r[ée]ussi/i.test(x) ? 1 : 0, /critique/i.test(x) ? 1 : 0, 'import']);
          nR++;
        });
      });
      db.run('RELEASE imp');
    } catch (e) { db.run('ROLLBACK TO imp'); db.run('RELEASE imp'); throw e; }
    planifier(); rafraichir();
    return nE + ' élève(s) ajouté(s)' + (generes ? ' (' + generes + ' code(s) générés)' : '') + ', ' + nR + ' résultat(s) repris' + (refuses ? ', ' + refuses + ' ligne(s) ignorée(s) (code autre que 3 lettres)' : '') + '.';
  }

  /* ---------------- exports ---------------- */
  function telecharger(blob, nom) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
  function jour() { return new Date().toLocaleDateString('sv-SE'); }
  function journalComplet() {
    var C = S(), l = lignes('SELECT e.*, el.prenom, el.nom AS nomfamille, el.groupe FROM essais e LEFT JOIN eleves el ON el.code = e.code ORDER BY e.recu');
    var t = { entetes: ['Reçu le', 'Code', 'Prénom', 'Nom', 'Groupe', 'Programme', 'Compétence', 'Scénario', 'Score', 'Maximum', 'Seuil', 'Résultat', 'Erreur critique', 'Points par critère', 'Source'], lignes: l.map(function (r) {
      var cr = []; try { cr = JSON.parse(r.criteres || '[]'); } catch (e) { cr = []; }
      return [new Date(r.recu).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' }), r.code, r.prenom || r.nom, r.nomfamille || '', r.groupe || '', r.programme || '', r.competence || '', r.scenario, fmt(r.score), fmt(r.maximum), r.seuil == null ? '' : fmt(r.seuil), r.reussi ? 'Réussite' : 'À revoir', r.critique ? 'Oui' : '',
        cr.map(function (c) { return c.c + ' : ' + (c.pts > 0 ? '+' : '') + c.pts; }).join(' | '), r.source === 'import' ? 'Importé' : 'Casque'];
    }) };
    telecharger(new Blob([C._ecrireCsv(t)], { type: 'text/csv;charset=utf-8' }), 'suivi-tous-les-essais-' + jour() + '.csv');
  }

  /* ---------------- interface ---------------- */
  function majEtat(msg) {
    var ouverte = !!db;
    $('#base-ferme').hidden = ouverte; $('#base-ouverte').hidden = !ouverte;
    $('#csv-zone').hidden = ouverte;
    if (ouverte) {
      var n = lignes('SELECT COUNT(*) AS n FROM eleves')[0].n, e = lignes('SELECT COUNT(*) AS n FROM essais')[0].n;
      $('#base-etat').textContent = '🔓 Base ouverte : ' + (mode === 'dossier' ? dossier.name + ' › ' + FICHIER : 'gardée dans ce navigateur') + ' · ' + n + ' élève(s), ' + e + ' essai(s)' + (dernierEnr ? ' · enregistrée à ' + dernierEnr.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' }) : '') + '.';
    }
    if (msg !== undefined) $('#base-message').textContent = msg;
    majFerme();
  }
  function majFerme() {
    if (db) return;
    var info = $('#base-dossier');
    var suite = function (h, existe) {
      $('#base-deverrouiller').hidden = !existe; $('#base-creer').hidden = !!existe;
      info.textContent = existe ? '🔒 Base de suivi : ' + (h ? h.name + ' › ' + FICHIER : 'gardée dans ce navigateur') : (dossierPossible ? 'Aucune base de suivi sur cet ordinateur.' : 'Ce navigateur ne peut pas écrire dans un dossier : la base sera gardée dans ce navigateur (copie chiffrée à télécharger).');
    };
    if (dossierPossible) idbLire('base-dossier').then(function (h) { suite(h, !!h); });
    else idbLire('base-octets').then(function (o) { mode = 'navigateur'; suite(null, !!o); });
  }
  function avecDossier(h, clic) {
    return permission(h, clic).then(function (ok) { if (!ok) throw new Error('Accès au dossier refusé.'); dossier = h; mode = 'dossier'; return idbEcrire('base-dossier', h); });
  }
  function choisirDossier() { return window.showDirectoryPicker({ id: 'simfp-suivi', mode: 'readwrite', startIn: 'documents' }); }
  /* Fenêtre (dialog) construite à la demande. */
  function fenetre(titre, html, init) {
    var d = $('#base-dialogue');
    d.innerHTML = '<form method="dialog" class="base-fenetre"><h2>' + titre + '</h2>' + html + '<p class="small ko" id="bd-erreur" role="alert"></p></form>';
    d.showModal(); if (init) init(d);
    return d;
  }
  function erreur(e) { var x = $('#bd-erreur'); if (x) x.textContent = e && e.message ? e.message : String(e); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function occupe(b, oui, texte) { b.disabled = oui; if (texte) { b.dataset.t = b.dataset.t || b.textContent; b.textContent = oui ? texte : b.dataset.t; } }

  function ecranCreation() {
    fenetre('🔒 Créer la base de suivi chiffrée',
      '<p class="small">' + (dossierPossible ? 'Vous choisirez ensuite le dossier où la garder. <b>Chrome refuse Documents, Bureau ou Téléchargements eux-mêmes</b> : dans la fenêtre, créez un nouveau dossier (ex. Documents › <i>SimFP suivi</i>), sélectionnez-le, puis « Ouvrir ». ' : '') + 'Le mot de passe administrateur protège les noms et les résultats des élèves. <b>Sans lui ni la clé de secours, personne ne peut lire la base, pas même le RÉCIT FP.</b></p>' +
      '<label>Compétence suivie (pour les fiches)<input id="bd-comp" type="text" maxlength="120" placeholder="Ex. : Construire l’ossature d’un mur"></label>' +
      '<label>Mot de passe administrateur (10 caractères et plus)<input id="bd-mdp1" type="password" minlength="10" required autocomplete="new-password"></label>' +
      '<label>Le même, encore une fois<input id="bd-mdp2" type="password" minlength="10" required autocomplete="new-password"></label>' +
      '<div class="ligne"><button value="annuler" formnovalidate>Annuler</button><button id="bd-ok" class="primary" value="ok">Créer la base</button></div>',
      function (d) {
        d.querySelector('form').onsubmit = function (ev) {
          if (ev.submitter && ev.submitter.value === 'annuler') return;
          ev.preventDefault();
          var m1 = $('#bd-mdp1').value, m2 = $('#bd-mdp2').value, b = $('#bd-ok');
          if (m1.length < 10) return erreur('Le mot de passe doit avoir 10 caractères ou plus.');
          if (m1 !== m2) return erreur('Les deux mots de passe ne sont pas pareils.');
          var avant = dossierPossible ? choisirDossier().then(function (h) { return avecDossier(h, true); }).then(lireOctets).then(function (o) { if (o && !confirm('Ce dossier contient déjà une base de suivi. La remplacer par une nouvelle base vide ?\n(Annuler : utilisez plutôt « Ouvrir une base existante ».)')) throw new Error('Création annulée.'); })
            : Promise.resolve(mode = 'navigateur');
          occupe(b, true, 'Création…');
          avant.then(function () { return creer(m1, $('#bd-comp').value.trim()); })
            .then(function (secours) { d.close(); ecranSecours(secours); })
            .catch(function (e) { erreur(e.name === 'AbortError' ? 'Aucun dossier choisi. Astuce : créez un sous-dossier (ex. « SimFP suivi ») dans Documents et choisissez-le; Chrome n’accepte pas Documents lui-même.' : e); occupe(b, false); });
        };
      });
  }
  function ecranSecours(secours) {
    fenetre('🔑 Votre clé de secours',
      '<p class="small">Si vous oubliez le mot de passe, cette clé est <b>le seul moyen</b> d’ouvrir la base. Imprimez-la ou écrivez-la, et gardez-la sous clé (pas dans le même dossier que la base).</p>' +
      '<p class="cle-secours" id="bd-cle">' + esc(secours) + '</p>' +
      '<label class="case-fiche"><input id="bd-note" type="checkbox"> J’ai imprimé ou noté la clé de secours</label>' +
      '<div class="ligne"><button type="button" id="bd-imp">Imprimer la clé</button><button id="bd-fin" class="primary" value="ok" disabled>Terminer</button></div>',
      function (d) {
        $('#bd-note').onchange = function () { $('#bd-fin').disabled = !this.checked; };
        $('#bd-imp').onclick = function () {
          var z = $('#fiches-impression'); z.innerHTML = '<section class="fiche"><h1>SimFP VR · Clé de secours de la base de suivi</h1><p>Créée le ' + new Date().toLocaleString('fr-CA') + '.</p><p class="code" style="font-size:20pt">' + esc(secours) + '</p><p>Sert à ouvrir la base si le mot de passe administrateur est oublié. À garder sous clé, à part de l’ordinateur.</p></section>';
          window.print();
        };
        d.addEventListener('cancel', function (e) { if ($('#bd-fin').disabled) e.preventDefault(); });
      });
  }
  function ecranOubli() {
    fenetre('Mot de passe oublié',
      '<p class="small">Entrez la clé de secours imprimée à la création, puis un nouveau mot de passe.</p>' +
      '<label>Clé de secours<input id="bd-secours" type="text" autocomplete="off" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" style="text-transform:uppercase"></label>' +
      '<label>Nouveau mot de passe (10 caractères et plus)<input id="bd-mdp1" type="password" minlength="10" required autocomplete="new-password"></label>' +
      '<div class="ligne"><button value="annuler" formnovalidate>Annuler</button><button id="bd-ok" class="primary" value="ok">Ouvrir et changer le mot de passe</button></div>',
      function (d) {
        d.querySelector('form').onsubmit = function (ev) {
          if (ev.submitter && ev.submitter.value === 'annuler') return;
          ev.preventDefault(); var b = $('#bd-ok'), m = $('#bd-mdp1').value;
          if (m.length < 10) return erreur('Le mot de passe doit avoir 10 caractères ou plus.');
          occupe(b, true, 'Vérification…');
          preparerStockage(true).then(function () { return deverrouiller($('#bd-secours').value, true); }).then(function () { return changerMotDePasse(m); })
            .then(function () { d.close(); majEtat('Nouveau mot de passe enregistré. La clé de secours reste la même.'); })
            .catch(function (e) { erreur(e); occupe(b, false); });
        };
      });
  }
  function preparerStockage(clic) {
    if (!dossierPossible) { mode = 'navigateur'; return Promise.resolve(); }
    return idbLire('base-dossier').then(function (h) { if (!h) throw new Error('Aucune base mémorisée : « Ouvrir une base existante ».'); return avecDossier(h, clic !== false); });
  }
  /* Cartes à découper : prénom + code, et comment l'entrer dans le casque. */
  function imprimerCartes(el) {
    var z = $('#fiches-impression'), comp = config('competence');
    z.innerHTML = '<div class="cartes-codes">' + el.map(function (x) {
      return '<div class="carte-code"><div class="cc-titre">SimFP VR · Mon code de suivi</div><div class="cc-nom">' + esc(((x.prenom || '') + ' ' + (x.nom || '')).trim() || '______________________') + (x.groupe ? ' <span>(' + esc(x.groupe) + ')</span>' : '') + '</div>' +
        '<div class="cc-code">' + esc(x.code) + '</div><div class="cc-aide">Au début du scénario, écris ces 3 lettres dans « Ton code de suivi ».' + (comp ? '<br>Compétence : ' + esc(comp) : '') + '</div></div>';
    }).join('') + '</div>';
    window.print();
  }
  /* Scénarios offerts : exemples et bibliothèque du site (catalogue-scenarios.json) + ceux de l'enseignant dans l'éditeur de ce navigateur. */
  function scenariosEditeur() {
    return new Promise(function (ok) {
      if (!window.indexedDB) return ok([]);
      var r = indexedDB.open('simfp', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('cles'); }; // same store as the editor (src/model/idb.ts)
      r.onerror = function () { ok([]); };
      r.onsuccess = function () {
        var out = [];
        try {
          var c = r.result.transaction('cles').objectStore('cles').openCursor();
          c.onsuccess = function () {
            var cur = c.result; if (!cur) { r.result.close(); return ok(out); }
            if (/^simfp\.scenario\./.test(String(cur.key))) { try { var x = JSON.parse(cur.value); if (x && x.title) out.push({ titre: String(x.title), programme: String(x.program || x.programme || ''), source: 'mien' }); } catch (e) { /* ignoré */ } }
            cur.continue();
          };
          c.onerror = function () { ok(out); };
        } catch (e) { ok(out); }
      };
    });
  }
  function catalogue() {
    var site = fetch('./catalogue-scenarios.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    return Promise.all([scenariosEditeur(), site]).then(function (r) {
      var vus = {}, out = [];
      r[0].concat(r[1]).forEach(function (x) { var k = norm(x.titre); if (k && !vus[k]) { vus[k] = 1; out.push(x); } });
      return out;
    });
  }
  /* Liste de la classe : une page avec code, prénom, nom, groupe (à afficher ou à garder). */
  function imprimerListe(el) {
    var z = $('#fiches-impression'), comp = config('competence');
    z.innerHTML = '<section class="liste-codes"><h1>SimFP VR · Codes de suivi des élèves</h1>' + (comp ? '<p>Compétence : ' + esc(comp) + '</p>' : '') +
      '<table><tr><th>Code</th><th>Prénom</th><th>Nom</th><th>Groupe</th></tr>' + el.map(function (x) { return '<tr><td class="lc-code">' + esc(x.code) + '</td><td>' + esc(x.prenom) + '</td><td>' + esc(x.nom) + '</td><td>' + esc(x.groupe) + '</td></tr>'; }).join('') +
      '</table><p class="lc-pied">Imprimé le ' + new Date().toLocaleDateString('fr-CA', { dateStyle: 'long' }) + ' · ' + el.length + ' élève(s). Document confidentiel : à garder par l’enseignant.</p></section>';
    window.print();
  }
  function ecranImprimerCodes() {
    var el = lignes('SELECT * FROM eleves ORDER BY groupe, prenom COLLATE NOCASE, nom COLLATE NOCASE, code');
    var groupes = {}; el.forEach(function (x) { if (x.groupe) groupes[x.groupe] = 1; });
    var noms = Object.keys(groupes).sort();
    fenetre('🖨️ Imprimer les codes des élèves', el.length ?
      (noms.length > 1 ? '<label>Groupe<select id="bd-ic-groupe"><option value="">Tous les groupes (' + el.length + ' élèves)</option>' + noms.map(function (g) { return '<option>' + esc(g) + '</option>'; }).join('') + '</select></label>' : '') +
      '<div class="ligne"><button type="button" id="bd-ic-cartes" class="primary">✂️ Cartes à découper (une par élève)</button><button type="button" id="bd-ic-liste">📄 Liste de la classe (une page)</button></div>' +
      '<p class="muted small">Cartes : 10 par page, avec le prénom, le code et comment l’entrer dans le casque. Liste : code, prénom, nom et groupe de chaque élève, pour vous.</p>'
      : '<p>Aucun élève dans la base. Ajoutez-en dans « 👥 Élèves et codes » (🎲 Générer les codes).</p>',
      function () {
        var choix = function () { var g = $('#bd-ic-groupe') ? $('#bd-ic-groupe').value : ''; return el.filter(function (x) { return !g || x.groupe === g; }); };
        if ($('#bd-ic-cartes')) $('#bd-ic-cartes').onclick = function () { imprimerCartes(choix()); };
        if ($('#bd-ic-liste')) $('#bd-ic-liste').onclick = function () { imprimerListe(choix()); };
      });
    var d = $('#base-dialogue form'); if (d) d.insertAdjacentHTML('beforeend', '<div class="ligne"><button value="fermer">Fermer</button></div>');
  }
  function ecranScenarios() {
    var base = lignes('SELECT s.titre, s.ordre, s.suivi, (SELECT COUNT(*) FROM essais e WHERE e.scenario = s.titre) AS n FROM scenarios s ORDER BY s.ordre, s.titre');
    fenetre('🎯 Scénarios à faire et à suivre',
      '<label>Compétence<input id="bd-comp" type="text" maxlength="120" value="' + esc(config('competence')) + '"></label>' +
      '<p class="small">Cochez les scénarios que vos élèves doivent faire pour cette compétence. Seuls ceux-là forment le tableau, le bilan « Scénarios réussis » et les fiches.</p>' +
      '<div class="ligne"><label style="flex:1">Programme<select id="bd-prog"><option value="">Tous les programmes</option></select></label><label style="flex:1">Chercher<input id="bd-cherche" type="search" placeholder="Mot du titre"></label></div>' +
      '<div class="base-liste choix-scenarios" id="bd-liste"><p class="muted small">Chargement de la liste…</p></div>' +
      '<div class="ligne"><input id="bd-autre" maxlength="160" placeholder="Autre scénario (titre exact)" style="flex:1"><button type="button" id="bd-autre-ok">＋ Ajouter</button></div>' +
      '<label class="case-fiche"><input id="bd-auto" type="checkbox"' + (config('auto') === '1' ? ' checked' : '') + '> Ajouter au tableau un scénario fait par un élève qui n’est pas dans ma liste</label>' +
      '<p class="muted small" id="bd-compte"></p>' +
      '<p class="small ok" id="bd-ok-msg"></p><div class="ligne"><button value="annuler" formnovalidate>Annuler</button><button type="button" id="bd-scen-ok" class="primary">Enregistrer la liste</button></div>',
      function (d) {
        var items = [], coche = {};
        base.forEach(function (x) { if (x.suivi) coche[x.titre] = true; });
        var compte = function () { var n = Object.keys(coche).filter(function (k) { return coche[k]; }).length; $('#bd-compte').textContent = n + ' scénario(s) choisi(s).'; };
        var rendre = function () {
          var prog = $('#bd-prog').value, q = norm($('#bd-cherche').value), z = $('#bd-liste'), groupes = {};
          items.forEach(function (x) { if (prog && x.programme !== prog && !coche[x.titre]) return; if (q && norm(x.titre).indexOf(q) < 0) return; var g = x.programme || 'Autres scénarios'; (groupes[g] = groupes[g] || []).push(x); });
          var noms = Object.keys(groupes).sort();
          z.innerHTML = noms.length ? noms.map(function (g) {
            return '<fieldset><legend>' + esc(g) + '</legend>' + groupes[g].map(function (x) {
              return '<label class="case-fiche"><input type="checkbox" data-titre="' + esc(x.titre) + '"' + (coche[x.titre] ? ' checked' : '') + '> ' + esc(x.titre) +
                (x.source === 'mien' ? ' <span class="pastille-src">mon scénario</span>' : x.source === 'bibliotheque' ? ' <span class="pastille-src">bibliothèque</span>' : '') +
                (x.n ? ' <span class="muted small">· ' + x.n + ' essai(s)</span>' : '') + '</label>';
            }).join('') + '</fieldset>';
          }).join('') : '<p class="muted small">Aucun scénario ne correspond.</p>';
          z.querySelectorAll('input[data-titre]').forEach(function (c) { c.onchange = function () { coche[c.dataset.titre] = c.checked; compte(); }; });
          compte();
        };
        catalogue().then(function (cat) {
          var vus = {};
          // Scenarios already in the base first (with their attempts), then the catalogue
          base.forEach(function (x) { vus[norm(x.titre)] = 1; var c = cat.filter(function (y) { return norm(y.titre) === norm(x.titre); })[0]; items.push({ titre: x.titre, programme: c ? c.programme : '', source: c ? c.source : '', n: x.n }); });
          cat.forEach(function (x) { if (!vus[norm(x.titre)]) { vus[norm(x.titre)] = 1; items.push({ titre: x.titre, programme: x.programme, source: x.source, n: 0 }); } });
          var progs = {}; items.forEach(function (x) { if (x.programme) progs[x.programme] = 1; });
          Object.keys(progs).sort().forEach(function (p) { var o = document.createElement('option'); o.value = p; o.textContent = p; $('#bd-prog').appendChild(o); });
          var choisi = items.filter(function (x) { return coche[x.titre] && x.programme; })[0];
          if (choisi) $('#bd-prog').value = choisi.programme;
          rendre();
        });
        $('#bd-prog').onchange = rendre; $('#bd-cherche').oninput = rendre;
        $('#bd-autre-ok').onclick = function () {
          var t = $('#bd-autre').value.trim(); if (!t) return;
          if (!items.some(function (x) { return norm(x.titre) === norm(t); })) items.unshift({ titre: t, programme: $('#bd-prog').value, source: '', n: 0 });
          coche[t] = true; $('#bd-autre').value = ''; rendre();
        };
        $('#bd-scen-ok').onclick = function () {
          var choix = items.filter(function (x) { return coche[x.titre]; });
          db.run('SAVEPOINT sc');
          try {
            exec('UPDATE scenarios SET suivi = 0');
            choix.forEach(function (x, i) { exec('INSERT INTO scenarios (titre, ordre, suivi) VALUES (?, ?, 1) ON CONFLICT (titre) DO UPDATE SET ordre = excluded.ordre, suivi = 1', [x.titre, i + 1]); });
            exec('DELETE FROM scenarios WHERE suivi = 0 AND titre NOT IN (SELECT DISTINCT scenario FROM essais)');
            db.run('RELEASE sc');
          } catch (e) { db.run('ROLLBACK TO sc'); db.run('RELEASE sc'); return erreur(e); }
          config('competence', $('#bd-comp').value.trim()); config('auto', $('#bd-auto').checked ? '1' : '0'); config('choix', '1');
          planifier(); rafraichir(); d.close(); majEtat(choix.length + ' scénario(s) à faire enregistrés.');
        };
      });
  }
  function ecranGerer(msg) {
    var el = lignes('SELECT e.*, (SELECT COUNT(*) FROM essais s WHERE s.code = e.code) AS n FROM eleves e ORDER BY groupe, prenom COLLATE NOCASE, code');
    fenetre('👥 Élèves et codes de suivi',
      '<div class="base-deux"><section><h3>🎲 Générer les codes</h3>' +
      '<label>Prénoms des élèves, un par ligne (facultatif : « Prénom ; Nom »)<textarea id="bd-gen-noms" rows="7" placeholder="Alex\nSam ; Tremblay\nNoa"></textarea></label>' +
      '<div class="ligne"><label style="flex:1">ou nombre de codes sans nom<input id="bd-gen-n" type="number" min="1" max="200" placeholder="Ex. : 24"></label><label style="flex:1">Groupe (facultatif)<input id="bd-gen-groupe" maxlength="30" placeholder="Ex. : Gr. 2"></label></div>' +
      '<button type="button" id="bd-gen" class="primary">🎲 Générer les codes</button>' +
      '<p class="muted small">Chaque élève reçoit un code de 3 lettres unique (sans I, O ni Q, pour éviter la confusion avec 1 et 0). Le prénom reste sur votre ordinateur, dans la base chiffrée; l’élève n’entre que son code dans le casque.</p>' +
      '<button type="button" id="bd-cartes"' + (el.length ? '' : ' disabled') + '>🖨️ Imprimer les cartes de codes</button>' +
      '<p class="muted small">Une petite carte par élève (prénom et code) à découper et à remettre.</p></section>' +
      '<section><h3>Élèves (' + el.length + ')</h3>' +
      '<div class="ligne"><label class="bouton-fichier">Importer un fichier CSV<input type="file" id="bd-import" accept=".csv,text/csv" hidden></label></div>' +
      '<p class="muted small">Colonnes reconnues : Code (3 lettres), Prénom, Nom, Groupe; un ancien fichier de suivi (avec ses résultats) est repris aussi. Sans colonne Code, un code est généré pour chaque élève.</p>' +
      '<div class="base-liste"><table class="suivi"><tr><th>Code</th><th>Prénom</th><th>Nom</th><th>Groupe</th><th>Essais</th><th></th></tr>' +
      el.map(function (x) { return '<tr data-code="' + esc(x.code) + '"><td><b>' + esc(x.code) + '</b></td><td><input value="' + esc(x.prenom) + '" data-c="prenom" maxlength="60"></td><td><input value="' + esc(x.nom) + '" data-c="nom" maxlength="60"></td><td><input value="' + esc(x.groupe) + '" data-c="groupe" maxlength="30"></td><td>' + x.n + '</td><td><button type="button" data-suppr title="Supprimer l’élève et ses essais">✕</button></td></tr>'; }).join('') +
      '<tr><td><input id="bd-nv-code" maxlength="3" placeholder="auto" title="Laissez vide : un code est généré" style="text-transform:uppercase;width:4.5em"></td><td><input id="bd-nv-prenom" maxlength="60" placeholder="Prénom"></td><td><input id="bd-nv-nom" maxlength="60" placeholder="Nom"></td><td><input id="bd-nv-groupe" maxlength="30" placeholder="Groupe"></td><td></td><td><button type="button" id="bd-nv" title="Ajouter">＋</button></td></tr>' +
      '</table></div></section></div>' +
      '<p class="small ok" id="bd-ok-msg">' + esc(msg || '') + '</p><div class="ligne"><button value="fermer" class="primary">Fermer</button></div>',
      function (d) {
        var ok = function (t) { $('#bd-ok-msg').textContent = t; erreur(''); };
        $('#bd-gen').onclick = function () {
          var noms = $('#bd-gen-noms').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean), n = Number($('#bd-gen-n').value) || 0, g = $('#bd-gen-groupe').value.trim().slice(0, 30);
          if (!noms.length && !n) return erreur('Écrivez les prénoms (un par ligne) ou un nombre de codes.');
          if (noms.length + n > 300) return erreur('300 codes au plus à la fois.');
          var pris = codesPris(), faits = [];
          db.run('SAVEPOINT gen');
          try {
            noms.forEach(function (l) { var p = l.split(/\s*[;,\t]\s*/); var c = nouveauCode(pris); exec('INSERT INTO eleves (code, prenom, nom, groupe, cree) VALUES (?, ?, ?, ?, ?)', [c, (p[0] || '').slice(0, 60), (p[1] || '').slice(0, 60), (p[2] || g).slice(0, 30), maintenant()]); faits.push(c); });
            for (var i = 0; i < (noms.length ? 0 : n); i++) { var c = nouveauCode(pris); exec('INSERT INTO eleves (code, prenom, groupe, cree) VALUES (?, ?, ?, ?)', [c, '', g, maintenant()]); faits.push(c); }
            db.run('RELEASE gen');
          } catch (e) { db.run('ROLLBACK TO gen'); db.run('RELEASE gen'); return erreur(e); }
          planifier(); rafraichir(); d.close(); ecranGerer(faits.length + ' code(s) générés : ' + faits.join(', ') + '. Imprimez les cartes pour les remettre.');
        };
        $('#bd-cartes').onclick = function () { imprimerCartes(lignes('SELECT * FROM eleves ORDER BY groupe, prenom COLLATE NOCASE, code')); };
        d.querySelectorAll('tr[data-code] input').forEach(function (i) {
          i.onchange = function () { exec('UPDATE eleves SET ' + { prenom: 'prenom', nom: 'nom', groupe: 'groupe' }[i.dataset.c] + ' = ? WHERE code = ?', [i.value.trim(), i.closest('tr').dataset.code]); planifier(); rafraichir(); ok('Enregistré.'); };
        });
        d.querySelectorAll('[data-suppr]').forEach(function (b) {
          b.onclick = function () { var c = b.closest('tr').dataset.code; if (!confirm('Supprimer l’élève ' + c + ' et tous ses essais ?')) return; exec('DELETE FROM essais WHERE code = ?', [c]); exec('DELETE FROM eleves WHERE code = ?', [c]); planifier(); rafraichir(); d.close(); ecranGerer(); };
        });
        $('#bd-nv').onclick = function () {
          var c = $('#bd-nv-code').value.trim().toUpperCase();
          if (!c) c = nouveauCode(codesPris());
          if (!/^\p{L}{3}$/u.test(c)) return erreur('Le code a 3 lettres (ou laissez vide pour en générer un).');
          if (!eleve(c, $('#bd-nv-prenom').value.trim())) return erreur('Le code ' + c + ' existe déjà.');
          exec('UPDATE eleves SET nom = ?, groupe = ? WHERE code = ?', [$('#bd-nv-nom').value.trim(), $('#bd-nv-groupe').value.trim(), c]);
          planifier(); rafraichir(); d.close(); ecranGerer('Élève ajouté avec le code ' + c + '.');
        };
        $('#bd-import').onchange = function (e) {
          var f = e.target.files[0]; e.target.value = ''; if (!f) return;
          f.text().then(function (t) { var m = importerCsv(t); d.close(); ecranGerer('Import : ' + m); }).catch(erreur);
        };
      });
  }
  function ecranSecurite() {
    fenetre('Sécurité et sauvegardes',
      '<p class="small">' + (mode === 'dossier' ? 'Fichier : <b>' + esc(dossier.name + ' › ' + FICHIER) + '</b><br>Sauvegardes : <b>' + esc(dossier.name) + ' › Sauvegardes</b> (une par jour, les ' + GARDER + ' dernières, chiffrées aussi).' : 'La base est gardée chiffrée dans ce navigateur. Téléchargez une copie chiffrée chaque semaine.') + '</p>' +
      '<h3>Changer le mot de passe</h3><label>Mot de passe actuel<input id="bd-actuel" type="password" autocomplete="current-password"></label><label>Nouveau (10 caractères et plus)<input id="bd-mdp1" type="password" autocomplete="new-password"></label><label>Le même, encore une fois<input id="bd-mdp2" type="password" autocomplete="new-password"></label><button type="button" id="bd-chg">Changer le mot de passe</button>' +
      '<h3>Copies</h3><div class="ligne">' + (mode === 'dossier' ? '<button type="button" id="bd-svg">Faire une sauvegarde maintenant</button><button type="button" id="bd-dossier">Déplacer dans un autre dossier</button>' : '') + '<button type="button" id="bd-copie">Télécharger une copie chiffrée</button></div>' +
      '<h3>Copie SQLite non chiffrée (administrateur)</h3><p class="small">Pour ouvrir la base dans un outil SQLite (ex. DB Browser for SQLite). <b>Ce fichier contient les noms et les résultats en clair : ne le gardez pas, ne l’envoyez pas.</b></p><label>Mot de passe administrateur<input id="bd-admin" type="password" autocomplete="current-password"></label><button type="button" id="bd-clair">Exporter la copie non chiffrée</button>' +
      '<p class="small ok" id="bd-ok-msg"></p><div class="ligne"><button value="fermer" class="primary">Fermer</button></div>',
      function () {
        var ok = function (t) { $('#bd-ok-msg').textContent = t; erreur(''); };
        $('#bd-chg').onclick = function () {
          var a = $('#bd-actuel').value, m1 = $('#bd-mdp1').value, m2 = $('#bd-mdp2').value;
          if (m1.length < 10) return erreur('Le nouveau mot de passe doit avoir 10 caractères ou plus.');
          if (m1 !== m2) return erreur('Les deux nouveaux mots de passe ne sont pas pareils.');
          verifierMotDePasse(a).then(function (v) { if (!v) throw new Error('Mot de passe actuel incorrect.'); return changerMotDePasse(m1); }).then(function () { ok('Mot de passe changé. La clé de secours reste la même.'); $('#bd-actuel').value = $('#bd-mdp1').value = $('#bd-mdp2').value = ''; }).catch(erreur);
        };
        if ($('#bd-svg')) $('#bd-svg').onclick = function () { sauvegarde(true).then(function (o) { ok('Sauvegarde : ' + o); }).catch(erreur); };
        if ($('#bd-dossier')) $('#bd-dossier').onclick = function () {
          choisirDossier().then(function (h) { return permission(h, true).then(function (p) { if (!p) throw new Error('Accès refusé.'); return h.getFileHandle(FICHIER).then(function () { if (!confirm('Ce dossier contient déjà une base de suivi. La remplacer par la vôtre ?')) throw new Error('Rien n’a changé.'); }, function () {}).then(function () { dossier = h; return idbEcrire('base-dossier', h); }); }); })
            .then(enregistrer).then(function () { ok('La base est maintenant dans « ' + dossier.name + ' ».'); }).catch(function (e) { if (e.name !== 'AbortError') erreur(e); });
        };
        $('#bd-copie').onclick = function () { chiffrerBase().then(function (o) { telecharger(new Blob([o], { type: 'application/octet-stream' }), 'SimFP-suivi-' + jour() + '.sqlite.chiffre'); ok('Copie chiffrée téléchargée.'); }); };
        $('#bd-clair').onclick = function () {
          verifierMotDePasse($('#bd-admin').value).then(function (v) {
            if (!v) throw new Error('Mot de passe incorrect.');
            telecharger(new Blob([db.export()], { type: 'application/vnd.sqlite3' }), 'SimFP-suivi-NON-CHIFFRE-' + jour() + '.sqlite');
            $('#bd-admin').value = ''; ok('Copie non chiffrée téléchargée (dossier Téléchargements). Supprimez-la après usage.');
          }).catch(erreur);
        };
      });
  }
  function ecranOuvrirAutre() {
    if (dossierPossible) return choisirDossier().then(function (h) { return avecDossier(h, true); }).then(lireOctets).then(function (o) {
      if (!o) throw new Error('Pas de fichier ' + FICHIER + ' dans ce dossier.');
      majFerme(); majEtat('Base trouvée : entrez le mot de passe.');
    }).catch(function (e) { if (e.name !== 'AbortError') majEtat(e.message); });
    var i = document.createElement('input'); i.type = 'file'; i.accept = '.chiffre';
    i.onchange = function () { var f = i.files[0]; if (!f) return; f.arrayBuffer().then(function (b) { lireFichier(new Uint8Array(b)); return idbEcrire('base-octets', new Uint8Array(b)); }).then(function () { mode = 'navigateur'; majFerme(); majEtat('Base chargée : entrez le mot de passe.'); }).catch(function (e) { majEtat(e.message); }); };
    i.click();
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!$('#base-zone')) return;
    if (!window.crypto || !crypto.subtle) { $('#base-zone').innerHTML = '<p class="small ko">Ce navigateur ne permet pas le chiffrement (page non sécurisée).</p>'; return; }
    $('#base-creer').onclick = ecranCreation;
    $('#base-ouvrir').onclick = ecranOuvrirAutre;
    $('#base-oubli').onclick = ecranOubli;
    $('#base-deverrouiller').onsubmit = function (ev) {
      ev.preventDefault(); var b = ev.target.querySelector('button.primary'), m = $('#base-mdp');
      occupe(b, true, 'Ouverture…'); majEtat('');
      preparerStockage(true).then(function () { return deverrouiller(m.value, false); }).then(function () { m.value = ''; majEtat(''); })
        .catch(function (e) { majEtat(e.message); }).then(function () { occupe(b, false); });
    };
    $('#base-verrouiller').onclick = function () { verrouiller('🔒 Base verrouillée.'); };
    $('#base-gerer').onclick = function () { ecranGerer(); };
    $('#base-scenarios').onclick = ecranScenarios;
    $('#base-imprimer-codes').onclick = ecranImprimerCodes;
    $('#base-securite').onclick = ecranSecurite;
    $('#base-tableur').onclick = function () { var C = S(); telecharger(new Blob([C._ecrireCsv(versTable())], { type: 'text/csv;charset=utf-8' }), 'suivi-' + jour() + '.csv'); };
    $('#base-journal').onclick = journalComplet;
    majEtat('');
  });

  window.SuiviBase = { ouverte: function () { return !!db; }, recevoir: recevoir, table: function () { return db ? versTable() : null; },
    _test: { creer: creer, deverrouiller: deverrouiller, verrouiller: verrouiller, importerCsv: importerCsv, enregistrer: enregistrer, lignes: function (s, p) { return lignes(s, p); }, preparerStockage: preparerStockage, avecDossier: avecDossier } };
})();
