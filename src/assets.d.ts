/** Assets of the app that Metro bundles as files (see metro.config.js): it gives them a number, expo-asset finds the file. */
declare module '*.data' {
  const asset: number;
  export default asset;
}
