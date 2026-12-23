const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

/**
 * Shows "SN" in the iPhone share menu instead of the extension's target name ("expo-sharing-extension").
 * Must be listed BEFORE expo-sharing in app.json: config mods run last-to-first, and this one edits
 * the Info.plist that expo-sharing writes.
 */
module.exports = (config) =>
  withDangerousMod(config, ['ios', (cfg) => {
    const file = path.join(cfg.modRequest.platformProjectRoot, 'expo-sharing-extension', 'Info.plist');
    const before = fs.readFileSync(file, 'utf8');
    const after = before.replace(/(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*(<\/string>)/, (_, a, b) => a + cfg.name + b);
    if (after === before) throw new Error('withShareName: CFBundleDisplayName not found in the share extension');
    fs.writeFileSync(file, after);
    return cfg;
  }]);
