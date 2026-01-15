// module.exports = function (api) {
//   api.cache(true);
//   return {
//     presets: [require.resolve('babel-preset-expo')],
//     plugins: [
//       require.resolve('expo-router/babel'),
//       require.resolve('nativewind/babel'),
//     ],
//   };
// };
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
      'nativewind/babel',
    ],
    plugins: ['expo-router/babel'],
  };
};
