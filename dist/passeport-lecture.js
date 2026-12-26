// passeport-lecture 0.3.0 — Un passeport de lecture en web component : une double page par auteur, un tampon par livre lu.
// Built from src/ by scripts/build.js; edit the sources, not this file.
/**
 * The passport's rules, as code: nothing in a page is placed by hand. Each function here is
 * one line of « La règle des tampons » (the design canvas), and test/regles.test.js holds them.
 *
 * A passport is a list of authors; an author, a list of books. From them come the seal of the
 * author, the stamp of each book (its shape by genre, its ink by state, its tilt by rank), the
 * two lines read by machines at the foot of the identity page, and the spreads of the book.
 */

/**
 * @typedef {'lu' | 'cours' | 'alire'} Etat
 * @typedef {'voyage' | 'essai' | 'memoires' | 'histoire' | 'roman' | 'polar' | 'sf' | 'poesie' | 'bd'} Genre
 *
 * @typedef {object} Avis
 * @property {string} texte         About 600 characters fit the page; a blank line starts a paragraph.
 * @property {string} [citation]    A sentence from the book.
 * @property {string} [lien]        A longer article, relative to the host page.
 *
 * @typedef {object} Livre
 * @property {string} titre
 * @property {number} [annee]       Year it came out.
 * @property {Genre} genre
 * @property {Etat} etat
 * @property {string} [lieu]        Town where it was finished (or is being read).
 * @property {string} [date]        ISO date it was finished (or begun, when « cours »).
 * @property {number} [jour]        The carnet's « Jour n » of that date.
 * @property {string} [decor]       Where the book takes place.
 * @property {string} [photo]       A picture of that place.
 * @property {Avis} [avis]          The review; with one, the stamp opens it.
 *
 * @typedef {object} Auteur
 * @property {string} id
 * @property {string} prenom
 * @property {string} nom
 * @property {string} ville         The town people tie to the author, else their birthplace.
 * @property {string} continent
 * @property {number} lon
 * @property {number} lat
 * @property {number} [naissance]
 * @property {number} [mort]
 * @property {string} [langue]
 * @property {string} [portrait]
 * @property {string} [photo]       A picture of their town, printed faintly on their page.
 * @property {string} [bio]         About 250 characters fit the page.
 * @property {{ nom: string, valeur: string }[]} [faits]  Two short facts fit the page.
 * @property {string} [note]        A sentence of one's own, shown when there is no bio.
 * @property {Livre[]} livres
 *
 * @typedef {object} Passeport
 * @property {string} [titre]       The name on the cover (the `titre` attribute wins).
 * @property {string} [emetteur]    Three letters for the machine lines, « LEC » by default.
 * @property {string} [numero]
 * @property {number} [annee]
 * @property {Auteur[]} auteurs
 */

/** The nine genres: shape and family (« Le réel a des angles, l'imaginaire est rond »). */
export const GENRES = /** @type {const} */ ({
  voyage: { nom: 'Récit de voyage', famille: 'reel', forme: 'Visa à double cadre' },
  essai: { nom: 'Essai', famille: 'reel', forme: 'Hexagone' },
  memoires: { nom: 'Mémoires', famille: 'reel', forme: 'Cadre à bande de date' },
  histoire: { nom: 'Chronique', famille: 'reel', forme: 'Octogone aux coins coupés' },
  roman: { nom: 'Roman', famille: 'imaginaire', forme: 'Cercle, titre en anneau' },
  polar: { nom: 'Polar', famille: 'imaginaire', forme: 'Disque plein, en négatif' },
  sf: { nom: 'Science-fiction', famille: 'imaginaire', forme: 'Cercle crénelé' },
  poesie: { nom: 'Poésie', famille: 'imaginaire', forme: 'Ovale à trait fin' },
  bd: { nom: 'Bande dessinée', famille: 'image', forme: 'Timbre dentelé' },
});

/** A genre the list doesn't know is stamped as a novel. */
export const genre = (/** @type {string} */ g) => (g in GENRES ? /** @type {Genre} */ (g) : 'roman');

/** Rule 04: the n-th stamp of a page turns by this, in this order, so a page redraws the same. */
export const TILTS = [-5, 4, -2, 6, -3, 2];
export const tilt = (/** @type {number} */ rank) => TILTS[((rank % TILTS.length) + TILTS.length) % TILTS.length];

const plain = (/** @type {string} */ s) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** « Genève » → « GEN ». */
export const townCode = (/** @type {string} */ city) =>
  plain(city).replace(/[^a-z]/g, '').slice(0, 3).toUpperCase();

/** 16 → « XVI ». */
export function roman(/** @type {number} */ n) {
  /** @type {[number, string][]} */
  const figures = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let out = '';
  for (const [value, letters] of figures)
    while (n >= value) {
      out += letters;
      n -= value;
    }
  return out;
}

const n1 = (/** @type {number} */ x) => {
  const v = Math.round(x * 10) / 10;
  return String(v === 0 ? 0 : v);
};

/** Sides of the seal's polygon by continent, as on tech trotter (src/lib/sceau.ts). */
const SIDES = /** @type {[string, number][]} */ ([
  ['europe', 3], ['afrique', 4], ['asie', 5], ['oceanie', 6], ['amerique', 7],
]);
export const sides = (/** @type {string} */ continent) =>
  SIDES.find(([name]) => plain(continent).startsWith(name))?.[1] ?? 4;

/**
 * The author's seal, drawn like an étape's (tech trotter, DESIGN.md « Le sceau »), in a
 * `viewBox="-46 -46 92 92"`: one notch per book read, so it grows as they are read; a polygon
 * for the continent of their town, turned by its longitude; a line at its latitude.
 *
 * @param {{ lus: number, continent: string, lon: number, lat: number }} a
 */
export function sceau(a) {
  const outer = 42;
  const count = Math.max(a.lus, 0);
  const notches = Array.from({ length: count }, (_, k) => {
    const t = (k / count) * 2 * Math.PI - Math.PI / 2;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    return `M${n1(c * outer)} ${n1(s * outer)}L${n1(c * (outer - 5))} ${n1(s * (outer - 5))}`;
  }).join('');
  const n = sides(a.continent);
  const turn = (a.lon * Math.PI) / 180;
  const polygon = Array.from({ length: n }, (_, k) => {
    const t = turn + (k / n) * 2 * Math.PI - Math.PI / 2;
    return `${n1(Math.cos(t) * 24)},${n1(Math.sin(t) * 24)}`;
  }).join(' ');
  const axis = `M-24 ${n1((-a.lat / 90) * 24)}H24`;
  return { notches, polygon, axis };
}

/** « 2026-10-19 » → « 19.10.2026 ». */
export const datePoints = (/** @type {string | undefined} */ iso) =>
  iso ? iso.slice(0, 10).split('-').reverse().join('.') : '';

/** « 2026-10-19 » → « 19 oct. 2026 ». */
export const dateLongue = (/** @type {string | undefined} */ iso) =>
  iso
    ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
        .format(new Date(iso.slice(0, 10) + 'T00:00:00Z'))
    : '';

const pad = (/** @type {string} */ s, /** @type {number} */ n) => (s + '<'.repeat(n)).slice(0, n);
const mrzText = (/** @type {string} */ s) => plain(s).toUpperCase().replace(/[^A-Z]+/g, '<');

/**
 * The two lines read by machines, at the foot of the identity page, 36 characters each:
 * P<, the issuer's three letters, name, given names; then the author's rank, town code, birth
 * year, books read and being read, and the year of the passport.
 *
 * @param {Auteur} a @param {number} rang 1-based @param {number} annee
 * @param {string} [emetteur] three letters, « LEC » by default
 */
export function mrz(a, rang, annee, emetteur = 'LEC') {
  const code = pad(mrzText(emetteur), 3);
  const lus = a.livres.filter((l) => l.etat === 'lu').length;
  const cours = a.livres.filter((l) => l.etat === 'cours').length;
  const two = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return [
    pad(`P<${code}${mrzText(a.nom)}<<${mrzText(a.prenom)}`, 36),
    pad(
      `${String(rang).padStart(3, '0')}<${townCode(a.ville)}<${a.naissance ?? '0000'}<<${two(lus)}<${two(cours)}<<${annee}`,
      36,
    ),
  ];
}

/** Books in the order they entered the passport: finished first by date, the open one last. */
export function ordreLivres(/** @type {Livre[]} */ livres) {
  const rank = (/** @type {Livre} */ l) => (l.etat === 'lu' ? 0 : l.etat === 'cours' ? 1 : 2);
  return [...livres].sort(
    (x, y) => rank(x) - rank(y) || (x.date ?? '9999').localeCompare(y.date ?? '9999'),
  );
}

/** Authors in the order they entered: by the date of their first stamp. */
export function ordreAuteurs(/** @type {Auteur[]} */ auteurs) {
  const first = (/** @type {Auteur} */ a) =>
    ordreLivres(a.livres).find((l) => l.etat !== 'alire')?.date ?? '9999';
  return [...auteurs].sort((x, y) => first(x).localeCompare(first(y)));
}

/** Stamps per page: three fit a page of 352 × 500 without hiding one another's words. */
export const PAR_PAGE = 3;

/**
 * Where the n-th stamp of a page sits (top-left of its 200 × 140 box, drawn at 90 % on the page
 * so three fit between the running head and the folio), before its tilt.
 */
export const PLACES = [
  { x: 30, y: 34 },
  { x: 118, y: 172 },
  { x: 36, y: 310 },
];
export const ECHELLE = 0.9;

/**
 * @typedef {{ kind: 'identite', auteur: Auteur, rang: number }
 *   | { kind: 'tampons', auteur: Auteur, rang: number, livres: Livre[], suite: boolean }} Page
 * @typedef {{ auteur: Auteur, rang: number, suite: boolean, pages: [Page, Page] }} Planche
 */

/**
 * The spreads of the passport: the author's identity page always on the left, their stamps on the
 * right, three to a page. Past three, only the right page turns: the next spread holds the very
 * same identity page. Books « à lire » have no stamp (rule 03): they show only as an empty square
 * in the author's réglette.
 *
 * @param {Passeport} p @returns {Planche[]}
 */
export function planches(p) {
  /** @type {Planche[]} */
  const out = [];
  ordreAuteurs(p.auteurs).forEach((auteur, i) => {
    const rang = i + 1;
    const tampons = ordreLivres(auteur.livres).filter((l) => l.etat !== 'alire');
    /** @type {Page} */
    const identite = { kind: 'identite', auteur, rang };
    for (let k = 0; k < Math.max(tampons.length, 1); k += PAR_PAGE) {
      const suite = k > 0;
      const livres = tampons.slice(k, k + PAR_PAGE);
      out.push({ auteur, rang, suite, pages: [identite, { kind: 'tampons', auteur, rang, livres, suite }] });
    }
  });
  return out;
}

/** The book in progress, if any: there is one at most across the passport (rule 03). */
export const enCours = (/** @type {Passeport} */ p) =>
  p.auteurs.flatMap((a) => a.livres.map((l) => ({ auteur: a, livre: l }))).find((x) => x.livre.etat === 'cours');

/** « 6 auteurs · 11 tampons · 1 livre en cours » */
export function compte(/** @type {Passeport} */ p) {
  const all = p.auteurs.flatMap((a) => a.livres);
  const lus = all.filter((l) => l.etat === 'lu').length;
  const cours = all.filter((l) => l.etat === 'cours').length;
  const s = (/** @type {number} */ n, /** @type {string} */ w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  return [s(p.auteurs.length, 'auteur'), s(lus, 'tampon'), cours ? s(cours, 'livre') + ' en cours' : '']
    .filter(Boolean)
    .join(' · ');
}

/**
 * Whether a page let go by the finger turns, or falls back: past a third of the way it turns, and
 * a flick turns it from anywhere; pushed back at the end, it falls back.
 *
 * @param {number} part     How far it was pulled, 0 to 1.
 * @param {number} vitesse  Of the finger as it left, in px/ms; negative when going back.
 */
export const tourne = (part, vitesse) => part > 0 && vitesse > -0.3 && (part > 1 / 3 || vitesse > 0.3);

/**
 * <passeport-lecture> — a reading passport, as a web component with no dependency.
 *
 *   <script type="module" src="passeport-lecture.js"></script>
 *   <passeport-lecture src="passeport.json"></passeport-lecture>
 *
 * A passport that opens by itself, once, when it comes into view: one spread per author, their
 * identity page on the left, their stamps on the right, one per book read. Past three stamps only
 * the right page turns. A stamp whose book has a review opens it, in place of the stamps. Every
 * place, shape and tilt comes from regles.js.
 *
 * Pages turn by the buttons, the arrow keys, or a finger, which the leaf follows.
 *
 * Colours and fonts: each `--passeport-*` property wins, then the host page's own tokens of the
 * same name without the prefix (--paper, --ink, --accent, --serif…, which is how tech trotter
 * themes it, night included), then the passport's own values.
 *
 * Attributes:
 *   src       URL of the passport's JSON (exemple/passeport.json shows its shape). Pictures in
 *             it are read relative to that URL. Without src, a <script type="application/json">
 *             child is read, or the `donnees` property can be set.
 *   ouvert    Opens without waiting to be seen, and without the animation.
 *   auteur    The id of the author to open on.
 *   titre     The name on the cover; the JSON's `titre` otherwise.
 *
 * Parts: couverture, page, commandes, bouton, etat.
 * Event: `passeport-page` ({ auteur, index, total }) each time the shown spread changes.
 */

/** @typedef {import('./regles.js').Passeport} Passeport */
/** @typedef {import('./regles.js').Auteur} Auteur */
/** @typedef {import('./regles.js').Livre} Livre */
/** @typedef {import('./regles.js').Page} Page */
/** @typedef {import('./regles.js').Planche} Planche */

const W = 352; // a page
const H = 500;
const NARROW = 560; // under this, one page at a time
const TOUR = 600; // ms, a page turned from end to end
const SEUIL = 8; // px a finger moves before it is a swipe

const esc = (/** @type {unknown} */ s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Plain text to paragraphs, one per blank line. */
const paragraphes = (/** @type {string} */ t) =>
  t.trim().split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join('');

const CSS = /* css */ `
:host {
  --pp-surface: var(--passeport-surface, var(--surface, #fbf8f2));
  --pp-ink: var(--passeport-ink, var(--ink, #1c1915));
  --pp-soft: var(--passeport-ink-soft, var(--ink-soft, #4f4941));
  --pp-muted: var(--passeport-muted, var(--muted, #6b645a));
  --pp-accent: var(--passeport-accent, var(--accent, #a94c14));
  --pp-rgb: var(--passeport-ink-rgb, var(--ink-rgb, 28 25 21));
  --pp-hatch-a: var(--passeport-hatch-a, var(--hatch-a, #e7e0d3));
  --pp-hatch-b: var(--passeport-hatch-b, var(--hatch-b, #eee8de));
  --pp-serif: var(--passeport-serif, var(--serif, 'Bodoni Moda Variable', 'Bodoni Moda', Georgia, serif));
  --pp-mono: var(--passeport-mono, var(--mono, 'IBM Plex Mono', ui-monospace, monospace));
  --pp-sans: var(--passeport-sans, var(--sans, 'Work Sans', Helvetica, sans-serif));
  --pp-cuir: var(--passeport-couverture, #1c1915);
  --pp-dorure: var(--passeport-dorure, #e08a4a);
  display: block;
  color: var(--pp-ink);
  font-family: var(--pp-mono);
  -webkit-font-smoothing: antialiased;
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
.pp { display: flex; flex-direction: column; align-items: center; gap: 26px; }
.frame { position: relative; }
.stage { position: absolute; top: 0; left: 0; transform-origin: 0 0; perspective: 2200px; }
.book { position: relative; height: ${H}px; transform-style: preserve-3d; transition: transform 1.1s cubic-bezier(.65,0,.35,1); }
.leaf { position: absolute; top: 0; width: ${W}px; height: ${H}px; transform-origin: 0 50%; transform-style: preserve-3d; transition: transform 1.3s cubic-bezier(.65,0,.35,1); }
.face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.back { transform: rotateY(180deg); }
.slot { position: absolute; top: 0; width: ${W}px; height: ${H}px; border-radius: 0 8px 8px 0; }
/* The leaf being turned, over the pages it leaves and uncovers. */
.tour { position: absolute; top: 0; width: ${W}px; height: ${H}px; transform-origin: 0 50%; transform-style: preserve-3d; pointer-events: none; will-change: transform; }
.feuille { height: 100%; }
.ombre { position: absolute; inset: 0; border-radius: 4px 8px 8px 4px; background: #000; opacity: 0; }
/* A finger moving sideways is ours; up and down, the page's. */
.frame, .frame * { touch-action: pan-y pinch-zoom; }
.fade { transition: opacity .2s ease; }
.fade.out { opacity: 0; }
.lift { box-shadow: 0 24px 40px -18px rgb(0 0 0 / .4); border-radius: inherit; }

/* The cover: an object, the same leather by day and by night. */
.cover { height: 100%; padding: 14px; background: var(--pp-cuir); border-radius: 4px 8px 8px 4px; color: #f2ece1; }
.cover > div { height: 100%; border: 1px solid color-mix(in srgb, var(--pp-dorure) 45%, transparent); border-radius: 2px 6px 6px 2px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 40px 24px 30px; text-align: center; }
.cover .k { font: 500 11px/1 var(--pp-mono); letter-spacing: .32em; text-transform: uppercase; color: var(--pp-dorure); }
.cover .t { font: italic 400 30px/1 var(--pp-serif); }
.cover .sq { width: 96px; height: 96px; border: 1px solid var(--pp-dorure); display: grid; place-items: center; }
.cover .sq::after { content: ''; width: 40px; height: 40px; background: var(--pp-dorure); }
.cover .n { font: italic 400 20px/1 var(--pp-serif); color: var(--pp-dorure); }
.cover .c { font: 400 10px/1.6 var(--pp-mono); letter-spacing: .2em; text-transform: uppercase; color: rgb(242 236 225 / .75); }

/* A page: paper, its dots, the shade of the spine. */
.page { position: relative; isolation: isolate; height: 100%; overflow: hidden; padding: 22px; background-color: var(--pp-surface);
  background-image: radial-gradient(rgb(var(--pp-rgb) / .07) 1px, transparent 1.2px); background-size: 11px 11px; }
.page::before { content: ''; position: absolute; inset: 0; pointer-events: none; z-index: 2; }
.page.l { border-radius: 4px 0 0 4px; padding-right: 26px; }
.page.l::before { background: linear-gradient(to left, rgb(var(--pp-rgb) / .10), transparent 22px); }
.page.r { border-radius: 0 8px 8px 0; padding-left: 26px; }
.page.r::before { background: linear-gradient(to right, rgb(var(--pp-rgb) / .10), transparent 22px); }
.page.solo { border-radius: 4px; }
.page.solo::before { display: none; }
.wm { position: absolute; left: 0; right: 0; bottom: 0; z-index: -1; width: 100%; height: 300px; object-fit: cover; filter: grayscale(1) contrast(1.1); opacity: .1;
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 45%); mask-image: linear-gradient(to bottom, transparent, #000 45%); }
.head { display: flex; justify-content: space-between; gap: 12px; font: 400 10px/1 var(--pp-mono); letter-spacing: .16em; text-transform: uppercase; color: var(--pp-muted); }
.folio { position: absolute; left: 0; right: 0; bottom: 18px; text-align: center; font: 400 10px/1 var(--pp-serif); color: var(--pp-muted); }
.id { display: flex; flex-direction: column; gap: 12px; height: 100%; }
.who { display: flex; gap: 16px; }
.photo { position: relative; flex: none; width: 104px; height: 132px; }
.photo img { display: block; width: 104px; height: 132px; object-fit: cover; filter: grayscale(1) contrast(1.1); }
.photo .ph { width: 104px; height: 132px; border: 1px solid rgb(var(--pp-rgb) / .3); padding-top: 14px; text-align: center;
  background: repeating-linear-gradient(135deg, var(--pp-hatch-a) 0 6px, var(--pp-hatch-b) 6px 12px);
  font: 400 10px/1 var(--pp-mono); letter-spacing: .14em; text-transform: uppercase; color: var(--pp-muted); }
.photo svg { position: absolute; right: -12px; bottom: -14px; width: 60px; height: 60px; transform: rotate(8deg); fill: none; }
dl { margin: 0; }
.names { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.names dt, .fiche dt { font: 400 10px/1.4 var(--pp-mono); letter-spacing: .12em; text-transform: uppercase; color: var(--pp-muted); }
.names dd { margin: 2px 0 0; }
.nom { font: italic 400 26px/1 var(--pp-serif); overflow-wrap: anywhere; }
.prenom { font: 400 17px/1.2 var(--pp-serif); }
.data { font: 400 10.5px/1.4 var(--pp-mono); letter-spacing: .08em; text-transform: uppercase; }
.fiche { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; margin-top: 4px; padding-top: 10px; border-top: 1px solid rgb(var(--pp-rgb) / .14); }
.fiche dt { line-height: 1.4; }
.fiche dd { margin: 0; text-align: right; }
.livres { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.reg { display: flex; gap: 4px; }
.reg span { width: 8px; height: 8px; background: var(--pp-ink); }
.reg .cours { background: var(--pp-accent); }
.reg .alire { background: none; border: 1px dashed rgb(var(--pp-rgb) / .3); }
.note { margin: 0; font: italic 400 15px/1.35 var(--pp-serif); color: var(--pp-soft); }
.bio { flex: 0 1 auto; font: 400 12px/1.45 var(--pp-sans); color: var(--pp-soft); }
.long { min-height: 0; overflow-y: auto; }
.long p { margin: 0; text-wrap: pretty; }
.long p + p { margin-top: 9px; }
.long[tabindex] { padding-bottom: 18px; -webkit-mask-image: linear-gradient(to top, transparent, #000 24px); mask-image: linear-gradient(to top, transparent, #000 24px); }
.long:focus-visible { outline: 1px solid var(--pp-accent); outline-offset: 2px; }
.mrz { flex: none; margin-top: auto; margin-bottom: 18px; display: flex; flex-direction: column; gap: 4px; padding-top: 10px; border-top: 1px solid rgb(var(--pp-rgb) / .14);
  font: 400 10.5px/1.3 var(--pp-mono); letter-spacing: .1em; color: var(--pp-soft); white-space: nowrap; overflow: hidden; }
.empty { margin: 40px 0 0; font: italic 400 15px/1.35 var(--pp-serif); color: var(--pp-muted); }

/* A stamp: 200 × 140, drawn in ink, or in the accent while the book is open. */
.place { position: absolute; display: block; width: 200px; height: 140px; }
button.place { min-height: 0; padding: 0; letter-spacing: normal; text-transform: none; }
.lire { position: absolute; top: 50%; width: min-content; transform: translateY(-50%); font: 500 10px/1.7 var(--pp-mono); letter-spacing: .12em; text-transform: uppercase; text-align: left; color: var(--pp-accent); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; }
.lire.apres { left: 202px; }
.lire.avant { right: 202px; text-align: right; }
button.place:hover .lire { text-decoration-thickness: 2px; }
.stamp { position: absolute; inset: 0; display: block; color: var(--pp-ink); }
.stamp.cours { color: var(--pp-accent); }
.stamp svg { position: absolute; inset: 0; width: 200px; height: 140px; overflow: visible; fill: none; stroke: currentColor; }
.stamp .txt { position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; text-align: center; }
.stamp .top { font: 500 10px/1 var(--pp-mono); letter-spacing: .16em; text-transform: uppercase; }
.stamp .ti { font: italic 400 18px/1.05 var(--pp-serif); }
.stamp .ti.s { font-size: 15px; }
.stamp .bot { font: 400 10px/1 var(--pp-mono); letter-spacing: .1em; }
.stamp .band { position: absolute; left: 3px; right: 3px; top: 98px; height: 26px; display: flex; align-items: center; justify-content: center;
  font: 500 10px/1 var(--pp-mono); letter-spacing: .14em; color: var(--pp-surface); }
.stamp .neg { color: var(--pp-surface); }
.stamp .day { font: 400 30px/1 var(--pp-serif); }
.avis { display: flex; flex-direction: column; gap: 11px; height: calc(100% - 10px); padding-top: 12px; }
.livre { display: flex; justify-content: space-between; gap: 14px; }
.livre h3 { margin: 0 0 8px; font: italic 400 23px/1.08 var(--pp-serif); text-wrap: balance; }
.livre p { margin: 0; font: 400 10px/1.6 var(--pp-mono); letter-spacing: .06em; color: var(--pp-muted); }
.mini { position: relative; flex: none; width: 116px; height: 84px; }
.mini .stamp { inset: auto; top: 0; left: 0; width: 200px; height: 140px; transform-origin: 0 0; }
.avis blockquote { margin: 0; padding-top: 12px; border-top: 1px solid rgb(var(--pp-rgb) / .14); font: italic 400 15px/1.3 var(--pp-serif); }
.avis .long { flex: 0 1 auto; font: 400 12px/1.45 var(--pp-sans); color: var(--pp-soft); }
.pied { display: flex; justify-content: space-between; margin-top: auto; flex: none; margin-bottom: 4px; font: 500 10px/1 var(--pp-mono); letter-spacing: .1em; text-transform: uppercase; }
.pied button, .pied a { display: inline-flex; align-items: center; min-height: 44px; padding: 0; color: var(--pp-accent); text-decoration: none; }
.pied button:hover, .pied a:hover { text-decoration: underline; text-underline-offset: 4px; }
.pied a:focus-visible { outline: 1px solid var(--pp-accent); outline-offset: 3px; }
.stamp .ring { font: 500 10px var(--pp-mono); letter-spacing: 1px; fill: currentColor; stroke: none; }

.ctrl { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px 22px; font: 500 10px/1 var(--pp-mono); letter-spacing: .16em; text-transform: uppercase; }
button { min-height: 44px; padding: 0 4px; border: 0; background: none; font: inherit; letter-spacing: inherit; text-transform: inherit; color: var(--pp-muted); cursor: pointer; }
button:hover:not([aria-disabled='true']) { color: var(--pp-accent); }
button[aria-disabled='true'] { opacity: .4; cursor: default; }
button:focus-visible { outline: 1px solid var(--pp-accent); outline-offset: 3px; }
button.box { padding: 0 16px; border: 1px solid rgb(var(--pp-rgb) / .3); color: var(--pp-ink); }
.status { font: 400 11.5px/1.4 var(--pp-mono); letter-spacing: .08em; text-transform: none; color: var(--pp-ink); text-align: center; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .book, .leaf, .fade { transition: none; } }
`;

/** The nine shapes, in a 200 × 140 box (« La règle des tampons »). */
function stampSvg(/** @type {string} */ g, /** @type {boolean} */ cours, /** @type {string} */ ringId, /** @type {string} */ ring) {
  const d = cours ? ' stroke-dasharray="6 3"' : '';
  switch (g) {
    case 'voyage':
      return `<rect x="3" y="3" width="194" height="134" stroke-width="2.2"${d}/><rect x="9" y="9" width="182" height="122" stroke-width=".8"/>`;
    case 'essai':
      return `<polygon points="3,70 44,3 156,3 197,70 156,137 44,137" stroke-width="2.2"${d}/><polygon points="11,70 48.5,10 151.5,10 189,70 151.5,130 48.5,130" stroke-width=".8"/>`;
    case 'memoires':
      return `<rect x="3" y="3" width="194" height="134" stroke-width="2.2"${d}/><rect x="3" y="98" width="194" height="26" fill="currentColor" stroke="none"/>`;
    case 'histoire':
      return `<polygon points="18,3 182,3 197,18 197,122 182,137 18,137 3,122 3,18" stroke-width="2.2"${d}/><polygon points="21,9 179,9 191,21 191,119 179,131 21,131 9,119 9,21" stroke-width=".8"/>`;
    case 'roman':
      return `<circle cx="100" cy="70" r="67" stroke-width="2.2"${d}/><circle cx="100" cy="70" r="62" stroke-width=".8"/><circle cx="100" cy="70" r="40" stroke-width=".8"/>
<path id="${ringId}" d="M100 70 m-51 0 a51 51 0 1 1 102 0 a51 51 0 1 1 -102 0" stroke="none"/><text class="ring"><textPath href="#${ringId}">${esc(ring)}</textPath></text>`;
    case 'polar':
      return `<circle cx="100" cy="70" r="67" fill="currentColor" stroke="none"/><circle cx="100" cy="70" r="61" stroke="var(--pp-surface)" stroke-width=".8"${d}/>`;
    case 'sf': {
      let pts = '';
      for (let i = 0; i < 48; i++) {
        const r = i % 2 ? 61 : 67;
        const a = (i / 48) * Math.PI * 2;
        pts += `${(100 + r * Math.cos(a)).toFixed(1)},${(70 + r * Math.sin(a)).toFixed(1)} `;
      }
      return `<polygon points="${pts.trim()}" stroke-width="2.2"${d}/><circle cx="100" cy="70" r="53" stroke-width=".8"/>`;
    }
    case 'poesie':
      return `<ellipse cx="100" cy="70" rx="96" ry="66" stroke-width="1.4"${d}/><ellipse cx="100" cy="70" rx="90" ry="60" stroke-width=".6"/>`;
    default: // bd
      return `<rect x="4" y="4" width="192" height="132" stroke-width="4.5" stroke-dasharray="0 8" stroke-linecap="round"/><rect x="13" y="13" width="174" height="114" stroke-width="1.8"${d}/>`;
  }
}

/** Where the words sit inside each shape (top right bottom left). */
const INSETS = /** @type {Record<string, [number, number, number, number]>} */ ({
  voyage: [18, 18, 18, 18], essai: [18, 44, 18, 44], memoires: [14, 16, 46, 16], histoire: [18, 22, 18, 22],
  polar: [30, 38, 30, 38], sf: [34, 46, 34, 46], poesie: [24, 40, 24, 40], bd: [22, 26, 22, 26],
});

let uid = 0;

/** One book's stamp: what it says to a screen reader, and its drawing under a CSS transform. */
function stamp(/** @type {Livre} */ l, /** @type {string} */ transform) {
  const g = genre(l.genre);
  const cours = l.etat === 'cours';
  const lieu = l.lieu ?? '';
  const date = datePoints(l.date);
  const jour = l.jour != null ? ` · J.${l.jour}` : '';
  const label = `Tampon ${GENRES[g].nom.toLowerCase()} : ${l.titre}, ${cours ? 'en cours depuis le' : 'lu le'} ${dateLongue(l.date)}${lieu ? `, à ${lieu}` : ''}${l.jour != null ? `, Jour ${l.jour}` : ''}`;
  const ringId = `pp-ring-${++uid}`;
  const ring = `${l.titre} · ${lieu} · `.toUpperCase();
  let words;
  if (g === 'roman') {
    const [d, m, y] = date.split('.');
    words = `<span class="txt" style="left:60px;top:30px;width:80px;height:80px;gap:3px"><span class="day">${esc(d ?? '')}</span><span class="bot">${esc(m && y ? `${m}.${y}` : '')}</span>${l.jour != null ? `<span class="top" style="letter-spacing:.08em">J.${l.jour}</span>` : ''}</span>`;
  } else {
    const [t, r, b, lft] = INSETS[g];
    const small = g === 'polar' || g === 'sf' || g === 'poesie';
    words = `<span class="txt${g === 'polar' ? ' neg' : ''}" style="inset:${t}px ${r}px ${b}px ${lft}px"><span class="top">${cours ? 'En cours' : 'Lu'}${lieu ? ` · ${esc(lieu)}` : ''}</span><span class="ti${small ? ' s' : ''}">${esc(l.titre)}</span>${g === 'memoires' ? '' : `<span class="bot">${esc(date + jour)}</span>`}</span>`;
    if (g === 'memoires') words += `<span class="band">${esc(date + jour)}</span>`;
  }
  const html = `<span class="stamp${cours ? ' cours' : ''}" style="transform:${transform}"><svg viewBox="0 0 200 140" aria-hidden="true">${stampSvg(g, cours, ringId, ring)}</svg>${words}</span>`;
  return { label, html };
}

/** A stamp at its place on the page, turned by its rank; a button when its book has a review. */
function place(/** @type {Livre} */ l, /** @type {number} */ k) {
  const { label, html } = stamp(l, `rotate(${tilt(k)}deg) scale(${ECHELLE})`);
  const { x, y } = PLACES[k % PLACES.length];
  const at = `style="left:${x}px;top:${y}px"`;
  if (!l.avis?.texte) return `<div class="place" role="img" aria-label="${esc(label)}" ${at}>${html}</div>`;
  // The words go to the side of the stamp that has room.
  return `<button type="button" class="place" data-avis="${k}" aria-label="${esc(`Lire l’avis. ${label}`)}" ${at}>${html}<span class="lire ${x > 70 ? 'avant' : 'apres'}">Lire l’avis</span></button>`;
}

/** Lets the module be imported where there is no DOM (an Astro or Node build); it only runs in a browser. */
const Element = /** @type {typeof HTMLElement} */ (globalThis.HTMLElement ?? class {});

export class PasseportLecture extends Element {
  static observedAttributes = ['src', 'auteur', 'titre', 'ouvert'];

  /** @type {Passeport | null} */ #data = null;
  /** @type {URL} */ #base = new URL(document.baseURI);
  /** @type {Planche[]} */ #planches = [];
  /** @type {Livre | null} the book whose review covers the stamps */ #avis = null;
  #index = 0; // the spread shown (or, one page at a time, the page)
  #open = false;
  #narrow = false;
  #seen = false;
  /** @type {IntersectionObserver | undefined} */ #io;
  /** @type {ResizeObserver | undefined} */ #ro;
  /** @type {number | undefined} */ #timer;
  /** @type {{ leaf: HTMLElement, step: number, etroit: boolean, p: number, fait: boolean, raf: number } | null} the leaf in the air */ #tour = null;
  /** @type {{ id: number, x: number, y: number, w: number, step: number, dx: number, t: number, v: number } | null} the finger on the book */ #geste = null;
  /** @type {{ timer: number, change: () => void } | null} the fade under way */ #fondu = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>
<div class="pp">
  <div class="frame"><div class="stage"><div class="book"></div></div></div>
  <div class="ctrl" part="commandes">
    <button type="button" part="bouton" data-go="-1">← <span class="lprev">Auteur précédent</span></button>
    <span class="status" part="etat"></span>
    <button type="button" part="bouton" data-go="1"><span class="lnext">Auteur suivant</span> →</button>
    <button type="button" part="bouton" class="box" data-toggle aria-pressed="false">Ouvrir</button>
  </div>
  <p class="sr" aria-live="polite"></p>
</div>`;
    root.addEventListener('click', (e) => {
      const b = /** @type {HTMLElement} */ (e.target).closest('button');
      if (!b) return;
      if (b.hasAttribute('data-toggle')) this.#setOpen(!this.#open, true);
      else if (b.dataset.avis) this.#lire(Number(b.dataset.avis));
      else if (b.hasAttribute('data-retour')) this.#fermerAvis();
      else if (b.dataset.go) this.#go(Number(b.dataset.go));
    });
    root.addEventListener('keydown', (e) => {
      const k = /** @type {KeyboardEvent} */ (e).key;
      if (k === 'ArrowRight' || k === 'ArrowLeft') {
        e.preventDefault();
        this.#go(k === 'ArrowRight' ? 1 : -1);
      } else if (k === 'Escape' && this.#avis) {
        e.stopPropagation();
        this.#fermerAvis();
      }
    });
    const frame = /** @type {HTMLElement} */ (root.querySelector('.frame'));
    frame.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !e.isPrimary) return;
      this.#geste = { id: e.pointerId, x: e.clientX, y: e.clientY, w: frame.clientWidth, step: 0, dx: 0, t: e.timeStamp, v: 0 };
    });
    frame.addEventListener('pointermove', (e) => this.#glisser(e, frame));
    frame.addEventListener('pointerup', (e) => this.#lacher(e, true));
    frame.addEventListener('pointercancel', (e) => this.#lacher(e, false));
  }

  /** The passport, set from script instead of `src`. */
  set donnees(/** @type {Passeport} */ p) {
    this.#data = p;
    this.#build();
  }
  get donnees() {
    return /** @type {Passeport} */ (this.#data);
  }

  connectedCallback() {
    const r = /** @type {ShadowRoot} */ (this.shadowRoot);
    this.#ro = new ResizeObserver(() => this.#layout());
    this.#ro.observe(this);
    this.#io = new IntersectionObserver(
      (entries) => {
        if (this.#seen || !entries.some((x) => x.isIntersecting)) return;
        this.#seen = true;
        this.#timer = window.setTimeout(() => this.#setOpen(true, true), 600);
      },
      { threshold: 0.45 },
    );
    this.#io.observe(/** @type {Element} */ (r.querySelector('.frame')));
    if (!this.#data) this.#load();
  }

  disconnectedCallback() {
    this.#io?.disconnect();
    this.#ro?.disconnect();
    clearTimeout(this.#timer);
    this.#finir();
  }

  attributeChangedCallback(/** @type {string} */ name) {
    if (!this.isConnected) return;
    if (name === 'src') this.#load();
    else this.#build();
  }

  async #load() {
    const src = this.getAttribute('src');
    try {
      if (src) {
        const url = new URL(src, document.baseURI);
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${res.status} ${url}`);
        this.#base = url;
        this.#data = await res.json();
      } else {
        const inline = this.querySelector('script[type="application/json"]');
        if (!inline) return;
        this.#data = JSON.parse(inline.textContent ?? '');
      }
      this.#build();
    } catch (err) {
      console.error('<passeport-lecture> : le passeport n’a pas pu être lu', err);
      const s = /** @type {HTMLElement} */ (this.shadowRoot?.querySelector('.status'));
      s.textContent = 'Le passeport n’a pas pu être lu.';
    }
  }

  #url(/** @type {string | undefined} */ path) {
    return path ? new URL(path, this.#base).href : '';
  }

  #build() {
    if (!this.#data) return;
    this.#finir();
    this.#planches = planches(this.#data);
    this.#avis = null;
    const want = this.getAttribute('auteur');
    const at = want ? this.#planches.findIndex((p) => p.auteur.id === want) : -1;
    this.#index = this.#narrow ? this.#pageIndexOf(Math.max(at, 0)) : Math.max(at, 0);
    if (this.hasAttribute('ouvert')) {
      this.#seen = true;
      this.#open = true;
    }
    this.#layout(true);
  }

  /** The pages in order, cover excluded; an author's identity page counts once. */
  #pages() {
    return this.#planches.flatMap((planche) =>
      (planche.suite ? [planche.pages[1]] : planche.pages).map((page) => ({ planche, page })),
    );
  }

  #pageIndexOf(/** @type {number} */ planche) {
    return Math.max(this.#pages().findIndex((x) => x.planche === this.#planches[planche]), 0);
  }

  /** The number printed at the foot of a page; the cover is page 1. */
  #folio(/** @type {Page} */ page) {
    return this.#pages().findIndex((x) => x.page === page) + 2;
  }

  #total() {
    return this.#narrow ? this.#pages().length : this.#planches.length;
  }

  #layout(force = false) {
    const r = /** @type {ShadowRoot} */ (this.shadowRoot);
    const width = this.clientWidth || 704;
    const narrow = width < NARROW;
    if (narrow !== this.#narrow) {
      this.#finir();
      // keep the same author in view across the switch
      const author = this.#current()?.auteur.id;
      this.#narrow = narrow;
      this.#avis = null;
      const p = this.#planches.findIndex((x) => x.auteur.id === author);
      this.#index = narrow ? this.#pageIndexOf(Math.max(p, 0)) : Math.max(p, 0);
      force = true;
    }
    const bookW = this.#narrow ? W : 2 * W;
    const scale = Math.min(1, width / bookW);
    const frame = /** @type {HTMLElement} */ (r.querySelector('.frame'));
    const stage = /** @type {HTMLElement} */ (r.querySelector('.stage'));
    frame.style.width = `${bookW * scale}px`;
    frame.style.height = `${H * scale}px`;
    stage.style.width = `${bookW}px`;
    stage.style.transform = `scale(${scale})`;
    if (force) this.#render();
  }

  /** @returns {Planche | undefined} */
  #current() {
    if (!this.#planches.length) return undefined;
    if (this.#narrow) return this.#pages()[this.#index]?.planche;
    return this.#planches[this.#index];
  }

  #render() {
    const r = /** @type {ShadowRoot} */ (this.shadowRoot);
    const book = /** @type {HTMLElement} */ (r.querySelector('.book'));
    if (!this.#data) return;
    const cover = this.#cover();
    if (this.#narrow) {
      book.style.width = `${W}px`;
      const item = this.#pages()[this.#index];
      book.innerHTML = `<div class="slot fade lift" style="left:0">${this.#open && item ? this.#page(item.page, 'solo') : cover}</div>`;
    } else {
      book.style.width = `${2 * W}px`;
      const [left, right] = this.#planches[this.#index]?.pages ?? [];
      book.innerHTML = `
<div class="slot fade lift right" style="left:${W}px">${right ? this.#page(right, 'r') : '<div class="page r"></div>'}</div>
<div class="leaf" style="left:${W}px">
  <div class="face lift">${cover}</div>
  <div class="face back lift fade left">${left ? this.#page(left, 'l') : '<div class="page l"></div>'}</div>
</div>`;
    }
    this.#state(false);
    this.#mesurer();
  }

  /** Only the right page changes: more stamps of the same author, or a review. */
  #renderRight() {
    if (this.#narrow) return this.#render();
    const slot = /** @type {HTMLElement} */ (this.shadowRoot?.querySelector('.slot.right'));
    slot.innerHTML = this.#page(this.#planches[this.#index].pages[1], 'r');
    this.#state(false);
    this.#mesurer();
  }

  /** A text longer than its place scrolls, and can be reached from the keyboard. */
  #mesurer() {
    this.shadowRoot?.querySelectorAll('.long').forEach((el) => {
      if (el.scrollHeight > el.clientHeight + 1) el.setAttribute('tabindex', '0');
    });
  }

  /** Open or shut, and the words under the book. */
  #state(animate = true) {
    const r = /** @type {ShadowRoot} */ (this.shadowRoot);
    const book = /** @type {HTMLElement} */ (r.querySelector('.book'));
    const leaf = /** @type {HTMLElement | null} */ (r.querySelector('.leaf'));
    if (!animate) {
      book.style.transition = 'none';
      if (leaf) leaf.style.transition = 'none';
    }
    if (!this.#narrow) {
      book.style.transform = this.#open ? 'none' : `translateX(${-W / 2}px)`;
      if (leaf) leaf.style.transform = this.#open ? 'rotateY(-180deg)' : 'none';
    }
    // What the cover hides must not be reached with Tab.
    r.querySelector('.slot.right')?.toggleAttribute('inert', !this.#open);
    r.querySelector('.face.back')?.toggleAttribute('inert', !this.#open);
    if (!animate) {
      void book.offsetWidth;
      book.style.transition = '';
      if (leaf) leaf.style.transition = '';
    }
    const total = this.#total();
    const cur = this.#current();
    const status = /** @type {HTMLElement} */ (r.querySelector('.status'));
    const toggle = /** @type {HTMLButtonElement} */ (r.querySelector('[data-toggle]'));
    const [prev, next] = /** @type {HTMLButtonElement[]} */ ([...r.querySelectorAll('[data-go]')]);
    toggle.textContent = this.#open ? 'Fermer' : 'Ouvrir';
    toggle.setAttribute('aria-pressed', String(this.#open));
    prev.hidden = next.hidden = !this.#open;
    // Not `disabled`: at the last page the button would drop the focus, and the arrow keys with it.
    prev.setAttribute('aria-disabled', String(this.#index <= 0));
    next.setAttribute('aria-disabled', String(this.#index >= total - 1));
    const meme = (/** @type {number} */ d) => this.#planches[this.#index + d]?.auteur === cur?.auteur;
    /** @type {HTMLElement} */ (r.querySelector('.lprev')).textContent = this.#narrow ? 'Page' : meme(-1) ? 'Tampons précédents' : 'Auteur précédent';
    /** @type {HTMLElement} */ (r.querySelector('.lnext')).textContent = this.#narrow ? 'Page' : meme(1) ? 'Tampons suivants' : 'Auteur suivant';
    if (!this.#data) return;
    if (!this.#open || !cur) {
      status.textContent = compte(this.#data);
      return;
    }
    if (this.#narrow) {
      status.textContent = `p. ${this.#index + 2} · ${this.#index + 1} / ${total}`;
      return;
    }
    const [g, d] = cur.pages.map((p) => this.#folio(p));
    status.textContent = `p. ${g}${d === g + 1 ? '–' : ' et '}${d} · auteur ${cur.rang} / ${this.#data.auteurs.length}`;
  }

  #setOpen(/** @type {boolean} */ open, /** @type {boolean} */ user) {
    clearTimeout(this.#timer);
    this.#seen = true;
    if (open === this.#open) return;
    this.#finir();
    this.#open = open;
    if (this.#narrow) {
      this.#avis = null;
      const item = this.#pages()[this.#index];
      if (this.#still() || !item) this.#render();
      else {
        this.#lever(open ? 1 : -1, [open ? this.#page(item.page, 'solo') : this.#cover()]);
        this.#state(false);
        this.#mesurer();
        this.#tourner(1);
      }
    } else {
      if (!open && this.#avis) {
        this.#avis = null;
        this.#renderRight();
      }
      this.#state(user);
    }
    this.#announce();
  }

  #go(/** @type {number} */ step) {
    if (!this.#open) return;
    const dedans = !!this.shadowRoot?.activeElement?.closest('.book');
    this.#finir();
    if (!this.#existe(step)) return;
    if (this.#still()) {
      this.#index += step;
      this.#avis = null;
      this.#render();
      this.#announce();
    } else {
      this.#lever(step, this.#neuves(step));
      this.#passer(step);
    }
    if (dedans) this.#focus(`[data-go="${step}"]`);
  }

  #still() {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  #existe(/** @type {number} */ step) {
    const to = this.#index + step;
    return to >= 0 && to < this.#total();
  }

  /** The pages `step` away, drawn: the one page when narrow, else the left and the right. */
  #neuves(/** @type {number} */ step) {
    const to = this.#index + step;
    if (this.#narrow) return [this.#page(this.#pages()[to].page, 'solo', null)];
    const [l, r] = this.#planches[to].pages;
    return [this.#page(l, 'l', null), this.#page(r, 'r', null)];
  }

  /** Takes a leaf up, still flat: what it shows moves onto it, what it uncovers is put below. */
  #lever(/** @type {number} */ step, /** @type {string[]} */ neuves) {
    const book = /** @type {HTMLElement} */ (this.shadowRoot?.querySelector('.book'));
    const slot = /** @type {HTMLElement} */ (book.querySelector('.slot'));
    const leaf = document.createElement('div');
    leaf.className = 'tour';
    leaf.inert = true;
    leaf.style.left = this.#narrow ? '0' : `${W}px`;
    leaf.innerHTML = `<div class="face"><div class="feuille recto"></div><div class="ombre"></div></div>
<div class="face" style="transform:rotateY(180deg)"><div class="feuille verso"></div><div class="ombre"></div></div>`;
    const recto = /** @type {HTMLElement} */ (leaf.querySelector('.recto'));
    const verso = /** @type {HTMLElement} */ (leaf.querySelector('.verso'));
    const droite = neuves[neuves.length - 1];
    if (step > 0) {
      recto.append(...slot.childNodes);
      slot.innerHTML = droite;
      if (!this.#narrow) verso.innerHTML = neuves[0];
    } else {
      recto.innerHTML = droite;
      if (!this.#narrow) {
        const dos = /** @type {HTMLElement} */ (book.querySelector('.face.back'));
        verso.append(...dos.childNodes);
        dos.innerHTML = neuves[0];
      }
    }
    this.#tour = { leaf, step, etroit: this.#narrow, p: 0, fait: false, raf: 0 };
    this.#pencher(0);
    book.append(leaf);
  }

  /** The leaf at `p` of its turn, 0 to 1. Alone, a page is gone once on edge. */
  #pencher(/** @type {number} */ p) {
    const t = this.#tour;
    if (!t) return;
    t.p = p;
    const a = (t.step > 0 ? p : 1 - p) * (t.etroit ? 92 : 180);
    t.leaf.style.transform = `translateZ(.5px) rotateY(${-a}deg)`;
    t.leaf.querySelectorAll('.ombre').forEach((o) => {
      /** @type {HTMLElement} */ (o).style.opacity = String(Math.sin((a * Math.PI) / 180) * 0.22);
    });
  }

  /** The passport is at its new page as soon as the leaf leaves; the leaf catches up. */
  #passer(/** @type {number} */ step) {
    this.#index += step;
    this.#avis = null;
    this.#state(false);
    this.#mesurer();
    this.#announce();
    this.#tourner(1);
  }

  /** Lets the leaf go on to 1, or fall back to 0, from where it is. */
  #tourner(/** @type {0 | 1} */ vers) {
    const t = this.#tour;
    if (!t) return;
    t.fait = vers === 1;
    const de = t.p;
    const ms = Math.max(160, TOUR * Math.abs(vers - de));
    // From rest it gathers speed; from a finger it already has some.
    const ease = de === 0 ? (/** @type {number} */ x) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2) : (/** @type {number} */ x) => 1 - (1 - x) ** 2;
    /** @type {number | undefined} */ let debut;
    const pas = (/** @type {number} */ now) => {
      debut ??= now;
      const x = Math.min(1, (now - debut) / ms);
      this.#pencher(de + (vers - de) * ease(x));
      if (x < 1) t.raf = requestAnimationFrame(pas);
      else this.#finir();
    };
    t.raf = requestAnimationFrame(pas);
  }

  /** Ends at once what is moving, so that the next gesture starts from pages lying flat. */
  #finir() {
    const f = this.#fondu;
    if (f) {
      this.#fondu = null;
      clearTimeout(f.timer);
      f.change();
    }
    const t = this.#tour;
    if (!t) return;
    this.#tour = null;
    cancelAnimationFrame(t.raf);
    const book = /** @type {HTMLElement} */ (this.shadowRoot?.querySelector('.book'));
    const poser = (/** @type {string} */ face, /** @type {string} */ place) =>
      book.querySelector(place)?.replaceChildren(.../** @type {HTMLElement} */ (t.leaf.querySelector(face)).childNodes);
    // Turned, it lies on the left; turned back, or fallen back, on the right.
    if (t.step > 0 !== t.fait) poser('.recto', '.slot');
    else if (!t.etroit) poser('.verso', '.face.back');
    t.leaf.remove();
  }

  /** The finger moves: past a few pixels sideways, it holds the leaf. */
  #glisser(/** @type {PointerEvent} */ e, /** @type {HTMLElement} */ frame) {
    const g = this.#geste;
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x;
    if (!g.step) {
      const dy = Math.abs(e.clientY - g.y);
      if (Math.max(Math.abs(dx), dy) < SEUIL) return;
      if (dy > Math.abs(dx)) {
        this.#geste = null;
        return;
      }
      g.step = dx < 0 ? 1 : -1;
      frame.setPointerCapture(g.id); // the page under the finger is about to move
      this.#finir();
      if (this.#open && !this.#still() && this.#existe(g.step)) {
        // The focus can't stay on a leaf in the air, and the keyboard needs it in the passport.
        if (this.shadowRoot?.activeElement?.closest('.book')) this.#focus(`[data-go="${g.step}"]`);
        this.#lever(g.step, this.#neuves(g.step));
      }
    }
    const dt = e.timeStamp - g.t;
    if (dt > 0) g.v = (-g.step * (dx - g.dx)) / dt;
    g.dx = dx;
    g.t = e.timeStamp;
    if (this.#tour && !this.#tour.raf) this.#pencher(this.#part(g));
  }

  /** How far the finger has pulled the leaf, 0 to 1. */
  #part(/** @type {{ step: number, dx: number, w: number }} */ g) {
    return Math.min(1, Math.max(0, (-g.step * g.dx - SEUIL) / g.w));
  }

  #lacher(/** @type {PointerEvent} */ e, /** @type {boolean} */ leve) {
    const g = this.#geste;
    if (!g || e.pointerId !== g.id) return;
    this.#geste = null;
    if (!g.step) return;
    const oui = leve && tourne(this.#part(g), e.timeStamp - g.t > 100 ? 0 : g.v);
    if (this.#tour && !this.#tour.raf) {
      if (oui) this.#passer(g.step);
      else this.#tourner(0);
    } else if (oui && !this.#open && g.step > 0) this.#setOpen(true, true);
    else if (oui && this.#still()) this.#go(g.step);
  }

  /** Opens the review of the k-th stamp of the page shown. */
  #lire(/** @type {number} */ k) {
    this.#finir();
    const page = this.#narrow ? this.#pages()[this.#index].page : this.#planches[this.#index].pages[1];
    if (page.kind !== 'tampons') return;
    this.#swap(() => {
      this.#avis = page.livres[k];
      this.#renderRight();
      this.#focus('[data-retour]');
    });
  }

  #fermerAvis() {
    this.#finir();
    const page = this.#narrow ? this.#pages()[this.#index].page : this.#planches[this.#index].pages[1];
    const k = page.kind === 'tampons' && this.#avis ? page.livres.indexOf(this.#avis) : 0;
    this.#swap(() => {
      this.#avis = null;
      this.#renderRight();
      this.#focus(`[data-avis="${k}"]`);
    });
  }

  #focus(/** @type {string} */ selector) {
    /** @type {HTMLElement | null | undefined} */ (this.shadowRoot?.querySelector(selector))?.focus({ preventScroll: true });
  }

  /** A short fade while a review takes the place of the stamps; none when motion is reduced. */
  #swap(/** @type {() => void} */ change) {
    const r = /** @type {ShadowRoot} */ (this.shadowRoot);
    const quoi = this.#narrow ? '.fade' : '.fade.right';
    const pages = [...r.querySelectorAll(quoi)];
    if (this.#still() || !pages.length) return change();
    pages.forEach((p) => p.classList.add('out'));
    const fin = () => {
      change();
      const fresh = [...r.querySelectorAll(quoi)];
      fresh.forEach((p) => p.classList.add('out'));
      requestAnimationFrame(() => requestAnimationFrame(() => fresh.forEach((p) => p.classList.remove('out'))));
    };
    const timer = window.setTimeout(() => {
      this.#fondu = null;
      fin();
    }, 200);
    this.#fondu = { timer, change: fin };
  }

  #announce() {
    const r = /** @type {ShadowRoot} */ (this.shadowRoot);
    const cur = this.#current();
    const sr = /** @type {HTMLElement} */ (r.querySelector('.sr'));
    sr.textContent = !this.#open || !cur
      ? 'Passeport fermé.'
      : `${cur.auteur.prenom} ${cur.auteur.nom}, auteur ${cur.rang} sur ${this.#data?.auteurs.length}${cur.suite ? ', suite des tampons' : ''}.`;
    if (this.#open && cur)
      this.dispatchEvent(new CustomEvent('passeport-page', {
        detail: { auteur: cur.auteur.id, index: this.#index, total: this.#total() },
        bubbles: true,
        composed: true,
      }));
  }

  #cover() {
    const p = /** @type {Passeport} */ (this.#data);
    const titre = this.getAttribute('titre') ?? p.titre ?? '';
    return `<div class="cover" part="couverture" role="img" aria-label="Passeport de lecture${titre ? `, ${esc(titre)}` : ''}, ${esc(compte(p))}"><div>
<div style="display:flex;flex-direction:column;align-items:center;gap:12px"><span class="k">Passeport</span><span class="t">de lecture</span></div>
<span class="sq"></span>
<div style="display:flex;flex-direction:column;align-items:center;gap:10px">${titre ? `<span class="n">${esc(titre)}</span>` : ''}<span class="c">N° ${esc(p.numero ?? '001')} · ${esc(p.annee ?? new Date().getFullYear())}</span></div>
</div></div>`;
  }

  #page(/** @type {Page} */ page, /** @type {'l' | 'r' | 'solo'} */ side, avis = this.#avis) {
    const { prenom, nom } = page.auteur;
    let body, wm, label;
    if (page.kind === 'identite') {
      body = this.#identite(page.auteur, page.rang);
      wm = page.auteur.photo;
      label = `Page d’identité de ${prenom} ${nom}`;
    } else if (avis) {
      body = this.#pageAvis(page.auteur, avis);
      wm = avis.photo;
      label = `Avis sur ${avis.titre}`;
    } else {
      body = this.#tampons(page);
      wm = [...page.livres].reverse().find((l) => l.photo)?.photo;
      label = `Tampons de ${prenom} ${nom}${page.suite ? ', suite' : ''}`;
    }
    return `<section part="page" class="page ${side}" aria-label="${esc(label)}">${wm ? `<img class="wm" src="${esc(this.#url(wm))}" alt="" aria-hidden="true">` : ''}${body}<span class="folio">${this.#folio(page)}</span></section>`;
  }

  #identite(/** @type {Auteur} */ a, /** @type {number} */ rang) {
    const livres = ordreLivres(a.livres);
    const lus = livres.filter((l) => l.etat === 'lu').length;
    const cours = livres.filter((l) => l.etat === 'cours').length;
    const s = sceau({ lus, continent: a.continent, lon: a.lon, lat: a.lat });
    const entree = livres.find((l) => l.etat !== 'alire')?.date;
    const vie = a.naissance ? `${a.ville} · ${a.naissance}${a.mort ? `–${a.mort}` : ''}` : a.ville;
    const p = /** @type {Passeport} */ (this.#data);
    const [l1, l2] = mrz(a, rang, p.annee ?? new Date().getFullYear(), p.emetteur);
    const reg = livres.map((l) => `<span class="${l.etat}"></span>`).join('');
    const regLabel = `${lus} lu${lus > 1 ? 's' : ''}${cours ? `, ${cours} en cours` : ''}, ${livres.length - lus - cours} à lire`;
    const photo = a.portrait
      ? `<img src="${esc(this.#url(a.portrait))}" alt="Portrait de ${esc(a.prenom)} ${esc(a.nom)}">`
      : `<div class="ph" aria-hidden="true">Portrait</div>`;
    return `<div class="id">
<div class="head"><span>Passeport de lecture</span><span>Auteur n° ${String(rang).padStart(2, '0')}</span></div>
<div class="who">
  <figure class="photo" style="margin:0">${photo}
    <svg viewBox="-46 -46 92 92" role="img" aria-label="Sceau de ${esc(a.prenom)} ${esc(a.nom)} : ${roman(rang)} · ${townCode(a.ville)}" style="stroke:${cours ? 'var(--pp-accent)' : 'var(--pp-ink)'}">
      <circle r="42" stroke-width="1.6"/><circle r="34" stroke-width="1.1"/><path d="${s.notches}" stroke-width="1.1"/><polygon points="${s.polygon}" stroke-width="1.6"/><path d="${s.axis}" stroke-width="1.1"/>
    </svg>
  </figure>
  <dl class="names">
    <div><dt>Nom</dt><dd class="nom">${esc(a.nom)}</dd></div>
    <div><dt>Prénom</dt><dd class="prenom">${esc(a.prenom)}</dd></div>
    <div><dt>Ville</dt><dd class="data">${esc(vie)}</dd></div>
  </dl>
</div>
<dl class="fiche data">
  ${a.langue ? `<dt>Langue</dt><dd>${esc(a.langue)}</dd>` : ''}
  ${entree ? `<dt>Premier tampon</dt><dd>${esc(datePoints(entree))}</dd>` : ''}
  ${(a.faits ?? []).map((f) => `<dt>${esc(f.nom)}</dt><dd>${esc(f.valeur)}</dd>`).join('')}
  <dt>Livres</dt><dd class="livres"><span class="reg" role="img" aria-label="${esc(regLabel)}">${reg}</span><span>${lus} lu${lus > 1 ? 's' : ''}${cours ? ` · ${cours} en cours` : ''}</span></dd>
</dl>
${a.bio ? `<div class="bio long">${paragraphes(a.bio)}</div>` : a.note ? `<p class="note">${esc(a.note)}</p>` : ''}
<div class="mrz" aria-hidden="true"><span>${esc(l1)}</span><span>${esc(l2)}</span></div>
</div>`;
  }

  #tampons(/** @type {Extract<Page, { kind: 'tampons' }>} */ page) {
    const stamps = page.livres.map((l, k) => place(l, k)).join('');
    return `<div class="head"><span>${page.suite ? 'Tampons · suite' : 'Tampons · livres lus'}</span><span>${esc(page.auteur.nom)}</span></div>
${stamps || '<p class="empty">Pas encore de tampon.</p>'}`;
  }

  #pageAvis(/** @type {Auteur} */ a, /** @type {Livre} */ l) {
    const { label, html } = stamp(l, 'scale(.58) rotate(4deg)');
    const avis = /** @type {import('./regles.js').Avis} */ (l.avis);
    const quand = [l.lieu, datePoints(l.date)].filter(Boolean).join(' · ');
    const lien = avis.lien ? new URL(avis.lien, document.baseURI) : null;
    const suite = lien && /^https?:$/.test(lien.protocol) ? `<a href="${esc(lien.href)}">Lire la suite →</a>` : '';
    return `<div class="head"><span>Avis de lecture</span><span>${esc(a.nom)}</span></div>
<div class="avis">
  <div class="livre">
    <div><h3>${esc(l.titre)}</h3><p>${esc([GENRES[genre(l.genre)].nom, l.annee].filter(Boolean).join(' · '))}</p><p>${l.etat === 'cours' ? 'En cours' : 'Lu'}${quand ? ` · ${esc(quand)}` : ''}</p></div>
    <div class="mini" role="img" aria-label="${esc(label)}">${html}</div>
  </div>
  ${avis.citation ? `<blockquote>« ${esc(avis.citation)} »</blockquote>` : ''}
  <div class="long">${paragraphes(avis.texte)}</div>
  <div class="pied"><button type="button" data-retour>← Retour aux tampons</button>${suite}</div>
</div>`;
  }
}



if (globalThis.customElements && !customElements.get('passeport-lecture'))
  customElements.define('passeport-lecture', PasseportLecture);
