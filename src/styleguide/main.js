import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import '../styles/theme-entry.js'
import StyleguideApp from './StyleguideApp.vue'

createApp(StyleguideApp).use(ElementPlus, { locale: zhCn }).mount('#styleguide')
