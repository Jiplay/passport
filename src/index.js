// @ts-check
/**
 * The package's entry: registers <passeport-lecture> and exports the class and the rules.
 *
 * To use another tag name, import the class from `passeport-lecture/classe` and define a
 * subclass under that name instead: a constructor can only be registered once.
 */
import { PasseportLecture } from './passeport-lecture.js';

export * from './regles.js';
export { PasseportLecture };

if (globalThis.customElements && !customElements.get('passeport-lecture'))
  customElements.define('passeport-lecture', PasseportLecture);
