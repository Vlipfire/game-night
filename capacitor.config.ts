import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vlipfire.gamenight',
  appName: 'Game Night',
  webDir: 'dist-web',
  android: {
    backgroundColor: '#121016',
    allowMixedContent: true,
  },
};

export default config;
