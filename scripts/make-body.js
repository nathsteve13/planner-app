/* global __dirname, Buffer */
// Makes src/ui/three/body-data.ts from design/source/model.js. The phone cannot unzip it, and the app file is zipped anyway.
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { gunzipSync } = require('node:zlib');

const root = join(__dirname, '..');
const zipped = readFileSync(join(root, 'design/source/model.js'), 'utf8').match(/"([^"]+)"/)[1];
const text = gunzipSync(Buffer.from(zipped, 'base64')).toString('base64');
const note = `// Made by scripts/make-body.js. BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0. Changed: reduced, joined and coloured.`;
writeFileSync(join(root, 'src/ui/three/body-data.ts'), `${note}\nexport const BODY =\n  '${text}';\n`);
