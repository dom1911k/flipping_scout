import type { CapacitorConfig } from '@capacitor/cli';

// NOTE: never change appId after the first install. Android treats a different id as a
// different app, so nothing you logged would carry over.
const config: CapacitorConfig = {
  appId: 'io.github.dom1911k.rack',
  appName: 'Rack',
  webDir: 'dist',
  android: {
    // The WebView origin (https://localhost) must stay the same between versions so the
    // database survives updates.
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      // Status bar icons follow the phone's light or dark mode, like the app does.
      style: 'DEFAULT',
    },
  },
};

export default config;
