/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
// Hyvo's home-screen widgets (iPhone). They read a small JSON snapshot the app writes
// to the shared App Group (see src/engine/widgetSync.ts).
module.exports = (config) => ({
  type: 'widget',
  name: 'HyvoWidgets',
  displayName: 'Hyvo',
  deploymentTarget: '17.0',
  colors: {
    $widgetBackground: '#1C1C1E',
    $accent: '#22C55E',
  },
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
