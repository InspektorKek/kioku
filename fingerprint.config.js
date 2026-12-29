/** Native inputs only: scripts in package.json and the generated ios/ folder do not need a rebuild. */
module.exports = {
  sourceSkips: ['PackageJsonScriptsAll'],
  ignorePaths: ['ios/**', 'android/**', '.tools/**', 'src/**', 'tests/**', 'docs/**'],
};
