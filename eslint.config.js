const expo = require('eslint-config-expo/flat');

module.exports = [
  ...expo,
  { files: ['test/pictures/take.js', 'plugins/*.js'], languageOptions: { globals: { __dirname: 'readonly' } } },
  { rules: { eqeqeq: ['error', 'always', { null: 'ignore' }] } },
];
