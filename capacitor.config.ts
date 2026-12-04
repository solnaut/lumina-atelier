import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.solnaut.luminaatelier',
  appName: '拾光画册工坊',
  webDir: 'dist',
  plugins: {
    CapacitorHttp: { enabled: true },
    SystemBars: { style: 'DARK' },
  },
};

export default config;
