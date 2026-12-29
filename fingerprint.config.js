/** Native inputs only: scripts in package.json and the generated ios/ folder do not need a rebuild. */
module.exports = {
  sourceSkips: ['PackageJsonScriptsAll'],
  // The widget's code; the plugin copies it into ios/.
  extraSources: [{ type: 'dir', filePath: 'targets', reasons: ['widget'] }],
  ignorePaths: ['ios/**', 'android/**', '.tools/**', 'src/**', 'tests/**', 'docs/**'],
};
