import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // 앱인토스 콘솔에 등록하는 appName과 동일해야 하며, 등록 후에는 변경할 수 없다
  appName: 'jang-assistant',
  permissions: [],
  // next build (output: 'export') 결과물
  webBundleDir: 'out',
});
