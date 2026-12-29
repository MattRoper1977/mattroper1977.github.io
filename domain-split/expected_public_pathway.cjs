'use strict';

// Independent expectation for visible catalogue text. Stored identifiers,
// file names and filter values must still use the record keys.
const PUBLIC = Object.freeze({BUILD: 'BASE', GROW: 'TRACK', LAUNCH: 'SUMMIT'});
module.exports = text => String(text ?? '').replace(
  /(^|[^A-Za-z0-9_\/.=\-])(BUILD|GROW|LAUNCH)(?![A-Za-z0-9_\-])/g,
  (_, lead, key) => lead + PUBLIC[key]
);
