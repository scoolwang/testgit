import { createApp } from 'vue'
import App from './App.vue'

createApp(App).mount('#app')
// [platform-inject:inspector] start — 平台注入，请勿手动修改，导出时自动剥离
import('../.platform/inspector.js').then(() => {
  console.log('[Main] Inspector loaded successfully');
}).catch(err => {
  console.error('[Main] Failed to load inspector:', err);
});
// [platform-inject:inspector] end
