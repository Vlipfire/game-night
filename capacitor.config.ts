import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vlipfire.gamenight.hd',
  appName: 'Game Night HD',
  webDir: 'dist-web',
  android: {
    backgroundColor: '#121016',
    allowMixedContent: true,
  },
};

export default config;
