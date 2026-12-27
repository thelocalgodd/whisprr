const path = require("path");
const dotenv = require("dotenv");
const { loadConfig } = require("./loadConfig");

dotenv.config({ path: path.join(__dirname, "../../.env"), quiet: true });

module.exports = loadConfig(process.env);
