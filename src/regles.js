// @ts-check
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
