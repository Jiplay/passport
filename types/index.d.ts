/** Types for passeport-lecture: the data a passport is read from, and the element. */

export type Etat = 'lu' | 'cours' | 'alire';
export type Genre =
  | 'voyage'
  | 'essai'
  | 'memoires'
  | 'histoire'
  | 'roman'
  | 'polar'
  | 'sf'
  | 'poesie'
  | 'bd';

export interface Avis {
  /** About 600 characters fit the page, more scrolls; a blank line starts a paragraph. */
  texte: string;
  /** A sentence from the book. */
  citation?: string;
  /** A longer article, relative to the host page. */
  lien?: string;
}

export interface Livre {
  titre: string;
  /** Year it came out. */
  annee?: number;
  /** An unknown genre is stamped as a novel. */
  genre: Genre;
  /** lu: stamped in ink · cours: stamped in the accent, dashed, one at a time · alire: no stamp. */
  etat: Etat;
  /** Town where it was finished (or is being read). */
  lieu?: string;
  /** ISO date (yyyy-mm-dd) it was finished, or begun when « cours ». */
  date?: string;
  /** The travel diary's « Jour n » of that date. */
  jour?: number;
  /** Where the book takes place. */
  decor?: string;
  /** A picture of that place, printed faintly behind the stamps; relative to the JSON. */
  photo?: string;
  /** The review; with one, the stamp opens it. */
  avis?: Avis;
}

export interface Auteur {
  id: string;
  prenom: string;
  nom: string;
  /** The town people tie to the author, else their birthplace. */
  ville: string;
  /** Europe, Afrique, Asie, Océanie, Amérique: the sides of the seal's polygon. */
  continent: string;
  lon: number;
  lat: number;
  naissance?: number;
  mort?: number;
  langue?: string;
  /** Relative to the JSON. A hatched « Portrait » box without it. */
  portrait?: string;
  /** A picture of their town, printed faintly on their page; relative to the JSON. */
  photo?: string;
  /** About 250 characters fit the page, more scrolls. */
  bio?: string;
  /** Two short facts fit the page. */
  faits?: { nom: string; valeur: string }[];
  /** A sentence of one's own, shown when there is no bio. */
  note?: string;
  livres: Livre[];
}

export interface Passeport {
  /** The name on the cover (the `titre` attribute wins). */
  titre?: string;
  /** Three letters for the machine lines, « LEC » by default. */
  emetteur?: string;
  numero?: string;
  annee?: number;
  auteurs: Auteur[];
}

export interface PasseportPageDetail {
  auteur: string;
  index: number;
  total: number;
}

export class PasseportLecture extends HTMLElement {
  /** The passport, set from script instead of `src`. */
  donnees: Passeport;
}

export type Page =
  | { kind: 'identite'; auteur: Auteur; rang: number }
  | { kind: 'tampons'; auteur: Auteur; rang: number; livres: Livre[]; suite: boolean };
export interface Planche {
  auteur: Auteur;
  rang: number;
  /** True past the author's first three stamps. */
  suite: boolean;
  /** The identity page, always, then stamps. */
  pages: [Page, Page];
}

export const GENRES: Record<Genre, { nom: string; famille: 'reel' | 'imaginaire' | 'image'; forme: string }>;
export function genre(g: string): Genre;
export const TILTS: number[];
export function tilt(rank: number): number;
export function townCode(city: string): string;
export function roman(n: number): string;
export function sides(continent: string): number;
export function sceau(a: { lus: number; continent: string; lon: number; lat: number }): {
  notches: string;
  polygon: string;
  axis: string;
};
export function datePoints(iso?: string): string;
export function dateLongue(iso?: string): string;
export function mrz(a: Auteur, rang: number, annee: number, emetteur?: string): [string, string];
export function ordreLivres(livres: Livre[]): Livre[];
export function ordreAuteurs(auteurs: Auteur[]): Auteur[];
export const PAR_PAGE: number;
export const PLACES: { x: number; y: number }[];
export const ECHELLE: number;
export function planches(p: Passeport): Planche[];
export function enCours(p: Passeport): { auteur: Auteur; livre: Livre } | undefined;
export function compte(p: Passeport): string;

type PasseportAttributes = {
  src?: string;
  auteur?: string;
  titre?: string;
  ouvert?: boolean | '';
  class?: string;
  id?: string;
  style?: string;
};

declare global {
  interface HTMLElementTagNameMap {
    'passeport-lecture': PasseportLecture;
  }
  interface HTMLElementEventMap {
    'passeport-page': CustomEvent<PasseportPageDetail>;
  }
  /** Lets Astro check <passeport-lecture …> in .astro files. */
  namespace astroHTML.JSX {
    interface IntrinsicElements {
      'passeport-lecture': PasseportAttributes & Record<string, unknown>;
    }
  }
}
