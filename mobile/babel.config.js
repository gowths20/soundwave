module.exports = function (api) {
  api.cache(true);
  return {
    // babel-preset-expo adds the Reanimated/worklets plugin itself (SDK 54+).
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }]],
  };
};
