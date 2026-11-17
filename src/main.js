import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import App from './App.vue'
import router from './router/index.js'
import './styles/ui-contract/tokens.css'
import './styles/global.css'
// CTMS aliases and Element Plus theme follow the shared tokens.
import './styles/ctms-theme.css'
import './styles/shell.css'
import './styles/ui-contract/components.css'

createApp(App).use(router).use(ElementPlus, { locale: zhCn }).mount('#app')
