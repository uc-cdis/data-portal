const path = require('path');
const basename = process.env.BASENAME || '/';
const webpack = require('webpack');

module.exports = {
  module: {
    rules: [
      {
        test: /\.js$|\.jsx?$|\.tsx?$/,
        exclude: /(node_modules\/(?!marked)|bower_component)/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env', '@babel/react'],
            // turns `import Icon from './icon.svg'` into a React component at build time
            plugins: [
              ['inline-react-svg', {
                svgo: {
                  plugins: [{ name: 'preset-default', params: { overrides: { removeViewBox: false } } }],
                },
              }],
            ],
          },
        },
      },
      {
        test: /\.less$/,
        use: [
          'style-loader',
          'css-loader',
          'less-loader',
        ],
      },
      {
        test: /\.css$/,
        use: [
          'style-loader',
          'css-loader',
        ],
      },
      {
        test: /\.(png|jpg|gif|woff|ttf|eot)$/,
        // webpack 5 asset modules: inline files under 8kb, emit larger ones as files.
        // (url-loader needs file-loader for the larger files, which is not installed)
        type: 'asset',
        parser: {
          dataUrlCondition: {
            maxSize: 8192,
          },
        },
      },
      {
        test: /\.flow$/,
        loader: 'ignore-loader',
      },
    ],
  },
  resolve: {
    alias: {
      graphql: path.resolve('./node_modules/graphql'),
      react: path.resolve('./node_modules/react'), // Same issue.
      // Force CJS builds — enhanced-resolve v4 picks .mjs (ESM) files first,
      // which webpack 4 can't handle when they re-export from CJS modules.
      'msw/node': path.resolve('./node_modules/msw/lib/node/index.js'),
      'msw/native': path.resolve('./node_modules/msw/lib/native/index.js'),
      'headers-polyfill': path.resolve('./node_modules/headers-polyfill/lib/index.cjs'),
      'outvariant': path.resolve('./node_modules/outvariant/lib/index.js'),
      'is-node-process': path.resolve('./node_modules/is-node-process/lib/index.js'),
    },
    extensions: ['.mjs', '.js', '.jsx', '.ts', '.tsx', '.json'],
  }
};
