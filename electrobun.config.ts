import type { ElectrobunConfig } from 'electrobun';
import { version } from './package.json';

const signMac = process.env.KEROUAC_SIGN_MACOS === '1';
export default {
 app: { name: 'kerouac', identifier: 'dev.kerouac.editor', version },
 build: {
  mainProcess: 'bun',
  bun: { entrypoint: 'src/bun/index.ts' },
  views: { main: { entrypoint: 'src/ui/main.ts' } },
  copy: {
   'src/ui/index.html': 'views/main/index.html',
   'src/ui/style.css': 'views/main/style.css'
  },
  mac: {
   icons: 'assets/kerouac.iconset',
   bundleMode: 'expanded',
   createDmg: true,
   codesign: signMac,
   notarize: signMac
  },
  win: { icon: 'assets/kerouac-windows.png' }
 },
 // Initial releases are downloaded manually. Enable updates once hosting is chosen.
 release: { updateAuthority: 'none', generatePatch: false },
 runtime: { exitOnLastWindowClosed: true }
} satisfies ElectrobunConfig;
