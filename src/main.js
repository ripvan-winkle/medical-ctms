import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import './styles/theme-entry.js'
import App from './App.vue'
import router from './router/index.js'

createApp(App).use(router).use(ElementPlus, { locale: zhCn }).mount('#app')
