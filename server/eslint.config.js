const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
  { ignores: ["coverage/", "uploads/"] },
  js.configs.recommended,
  {
    languageOptions: {
      sourceType: "commonjs",
      globals: globals.node,
    },
  },
  { files: ["tests/**"], languageOptions: { globals: globals.jest } },
];
