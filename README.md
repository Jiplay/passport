# passeport-lecture

`<passeport-lecture>` : un passeport de lecture en web component, sans dépendance. Il s'ouvre
seul la première fois qu'il est vu ; une double page par auteur — sa page d'identité face à ses
tampons —, un tampon par livre lu, dont la forme dit le genre. Un tampon dont le livre a un avis
l'ouvre à la place des tampons.

Fait pour tech trotter (phare), utilisable partout : il prend les couleurs et les polices du
site qui l'accueille, et ses données dans un JSON.

```
src/regles.js             les règles : sceau, genres, inclinaison, lignes machine, doubles pages
src/passeport-lecture.js  l'élément (Shadow DOM)
src/index.js              l'entrée : enregistre <passeport-lecture>
src/classe.js             la classe seule, pour un autre nom de balise
dist/passeport-lecture.js tout en un fichier (npm run build) — c'est lui qu'on installe
types/                    les types TypeScript, balise et données comprises
exemple/                  un passeport d'exemple et ses photos
demo/                     index.html avec les tokens de phare ; ailleurs.html sans eux
```

## Essayer

```bash
npm run serve
```

Puis http://localhost:4321/. Le bouton « Nuit » bascule `data-theme` comme sur le site ;
« Le même composant hors de tech trotter » montre un autre thème et des données en ligne.

```bash
npm test
```

Les tests vérifient les règles, que le fichier construit se charge sans DOM (comme pendant un
build Astro) et que `dist/` est à jour avec `src/`.

## Utiliser

```html
<script type="module" src="passeport-lecture.js"></script>
<passeport-lecture src="passeport.json"></passeport-lecture>
```

| Attribut | Rôle |
| --- | --- |
| `src` | URL du JSON. Les photos qu'il cite se lisent par rapport à lui. Sans `src`, un enfant `<script type="application/json">` est lu, ou la propriété `donnees`. |
| `ouvert` | Ouvert d'emblée, sans animation. |
| `auteur` | L'`id` de l'auteur sur lequel ouvrir. |
| `titre` | Le nom sur la couverture ; sinon le `titre` du JSON. |

L'événement `passeport-page` (`{ auteur, index, total }`) part à chaque page tournée.

Pour une autre balise :

```js
import { PasseportLecture } from 'passeport-lecture/classe';
customElements.define('mon-passeport', class extends PasseportLecture {});
```

### Couleurs et polices

Chaque valeur se cherche dans cet ordre : `--passeport-x`, puis `--x` (les tokens de la page —
c'est ainsi que tech trotter le colore, jour et nuit, sans rien écrire), puis la valeur du
passeport.

| Propriété | Sinon | Par défaut |
| --- | --- | --- |
| `--passeport-surface` | `--surface` | `#fbf8f2` le papier |
| `--passeport-ink` | `--ink` | `#1c1915` l'encre |
| `--passeport-ink-rgb` | `--ink-rgb` | `28 25 21` l'encre en canaux, pour les trames |
| `--passeport-ink-soft` | `--ink-soft` | `#4f4941` |
| `--passeport-muted` | `--muted` | `#6b645a` |
| `--passeport-accent` | `--accent` | `#a94c14` le livre en cours |
| `--passeport-hatch-a`, `-b` | `--hatch-a`, `-b` | les hachures du portrait vide |
| `--passeport-serif` | `--serif` | Bodoni Moda, Georgia |
| `--passeport-mono` | `--mono` | IBM Plex Mono, monospace du système |
| `--passeport-sans` | `--sans` | Work Sans, Helvetica : biographies et avis |
| `--passeport-couverture` | — | `#1c1915` le cuir, le même jour et nuit |
| `--passeport-dorure` | — | `#e08a4a` la dorure |

Le composant ne charge pas de police : la page fournit Bodoni Moda, IBM Plex Mono et Work Sans,
sinon il retombe sur Georgia, la monospace du système et Helvetica. Les parties `couverture`, `page`, `commandes`,
`bouton` et `etat` se stylent avec `::part()`.

## Dans tech trotter

phare se construit dans Docker : le paquet doit venir d'un endroit que ce build atteint.

1. **Installer.** Une fois ce dépôt sur GitHub :

   ```bash
   npm install github:Jiplay/passeport-lecture
   ```

   `dist/` est versionné, rien n'est à construire à l'installation. Si le dépôt est privé, le
   build Docker de phare aura besoin d'un jeton pour le cloner. En attendant, ou sans GitHub,
   copier `dist/passeport-lecture.js` dans `public/passeport/` et le charger avec
   `<script type="module" src="/passeport/passeport-lecture.js">`. (`npm install
   ../passeport-lecture` marche en local mais pas dans Docker, qui ne voit pas le dossier.)

2. **Les données.** `exemple/passeport.json` et `exemple/assets/` vont dans
   `public/passeport/` ; c'est phare qui les tient à jour désormais, ce dépôt n'en garde qu'un
   exemple.

3. **La page**, par exemple `src/pages/passeport.astro` :

   ```astro
   <passeport-lecture src="/passeport/passeport.json"></passeport-lecture>
   <script>
     import 'passeport-lecture';
   </script>
   ```

   Astro regroupe le module avec le reste ; les types déclarent la balise, `astro check` la
   connaît. Rien à styler : les tokens de `src/styles/tokens.css` suffisent.

Pour une nouvelle version : modifier `src/`, `npm run build`, `npm test`, monter la version
dans `package.json`, pousser ; dans phare, `npm update passeport-lecture`.

## Les données

```jsonc
{
  "titre": "tech trotter",           // sur la couverture
  "emetteur": "TTR",                 // trois lettres pour les lignes machine (« LEC » sinon)
  "numero": "001",
  "annee": 2026,
  "auteurs": [
    {
      "id": "bouvier",
      "prenom": "Nicolas", "nom": "Bouvier",
      "ville": "Genève",               // la ville qu'on associe à l'auteur, sinon sa naissance
      "continent": "Europe", "lon": 6.14, "lat": 46.2,   // le sceau
      "naissance": 1929, "mort": 1998, "langue": "Français",
      "portrait": "…",                 // facultatif : sinon une case hachurée « Portrait »
      "photo": "assets/geneve-rhone-1870.jpg",           // sa ville, en filigrane de sa page
      "bio": "Parti de Genève en 1953…",                 // 250 signes environ
      "faits": [{ "nom": "Métier", "valeur": "Iconographe" }],   // deux, courts
      "note": "…",                     // une phrase à soi, montrée s'il n'y a pas de bio
      "livres": [
        {
          "titre": "Le Poisson-scorpion", "annee": 1981,
          "genre": "voyage",           // voyage essai memoires histoire roman polar sf poesie bd
          "etat": "lu",                // lu, cours (un seul à la fois), alire
          "lieu": "Kandy",             // où il a été fini
          "date": "2026-11-11", "jour": 263,                 // le Jour n du carnet
          "decor": "Galle, Ceylan",    // où il se passe
          "photo": "assets/ceylan-plage-1890.jpg",           // son décor, en filigrane des tampons
          "avis": {                    // facultatif : avec lui, le tampon s'ouvre
            "texte": "…",              // 600 signes environ, 500 avec une citation ; au-delà, il défile
            "citation": "…",           // facultatif, une phrase du livre
            "lien": "/carnet/…"        // facultatif : « Lire la suite », relatif à la page hôte
          }
        }
      ]
    }
  ]
}
```

Le type complet est `Passeport` dans `types/index.d.ts`.

## Les règles

- **Ordre.** Les auteurs entrent dans l'ordre de leur premier tampon ; les livres, par date, le
  livre en cours en dernier.
- **Sceau.** Un cran par livre lu, un polygone selon le continent de sa ville, tourné de sa
  longitude, un axe à sa latitude (l'algorithme du sceau de phare). Couleur d'accent tant
  qu'un de ses livres est en cours.
- **Forme.** Elle suit le genre : le réel a des angles, l'imaginaire est rond, la BD est
  dentelée. Un genre inconnu est tamponné comme un roman.
- **Encre.** Encre pour un livre lu, accent en pointillés pour le livre en cours. Un livre à
  lire n'a pas de tampon, seulement un carré vide dans la réglette.
- **Inclinaison.** Le n-ième tampon d'une page tourne de −5°, 4°, −2°, 6°, −3° puis 2°.
- **Mise en page.** Trois tampons par page, à 90 %. Au-delà, seule la page de droite
  tourne : l'auteur reste à gauche. Sous 560 px de large, une page à la fois.
- **Avis.** Il prend la page de droite, l'auteur reste à gauche. Échap ou « Retour aux tampons »
  le referme. Sans avis, le tampon ne se clique pas.
- **Photos.** En noir et blanc, à 10 %, fondues vers le papier.

## Crédits des photos d'exemple

- « Genève et le Mont-Blanc », vers 1870, Rijksmuseum RP-F-F00885-B, CC0.
- « KB012C - Palm beach of Ceylon », années 1890, Wikimedia Commons, domaine public.
- « Théâtre romain à Lillebonne », 1893, Émile-André Letellier et Paul Dujardin, BnF
  (btv1b100527925), domaine public.
- « Av. de las Delicias », Santiago, revue En Viaje, novembre 1933, domaine public.
- « Nichigeki-1952 », Tokyo, 1952, domaine public.
- « Enugu », 2006, Martin Kudr, versée au domaine public.

Les cinq dernières viennent de Wikimedia Commons.

## Reste à faire

- L'export Instagram (1080 × 1350) depuis les mêmes données ; le design est sur le canvas.
- Les textes de l'interface sont en français seulement.
