module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Drizzle migrations are bundled as raw .sql strings.
      ['inline-import', { extensions: ['.sql'] }],
    ],
  };
};
