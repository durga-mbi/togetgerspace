import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.togetherspace.app',
  appName: 'TogetherSpace',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SystemBars: {
      style: 'LIGHT',
      insetsHandling: 'native',
    },
    SplashScreen: {
      launchShowDuration: 400,
      launchAutoHide: true,
      backgroundColor: '#FBFAF8',
      showSpinner: false,
    },
  },
};

export default config;
