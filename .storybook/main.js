const custom = require('./webpack.config.js');

module.exports = {
  staticDirs: ['./public'],
  stories: [
    "../src/**/*.stories.mdx",
    "../src/**/*.stories.@(js|jsx|ts|tsx)"
  ],
  addons: [],
  framework: {
    name: "@storybook/react-webpack5",
    options: {}
  },
  typescript: {
    reactDocgen: false,
  },
  webpackFinal: (config) => {
    return {
      ...config,
      module: {
        ...config.module,
        rules: [
          // storybook's ESM files import extensionless paths such as
          // react-dom/test-utils, which react 16 only provides as a .js file
          { test: /\.m?js$/, resolve: { fullySpecified: false } },
          ...custom.module.rules,
        ],
      },
      resolve: {
        ...config.resolve,
        ...custom.resolve,
        // keep the aliases added by storybook (e.g. the react 16 dom shim)
        alias: {
          ...(config.resolve && config.resolve.alias),
          ...custom.resolve.alias,
        },
      }
    };
  },
};
