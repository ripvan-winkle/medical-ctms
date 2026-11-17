import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import '../styles/ui-contract/tokens.css'
import '../styles/ctms-theme.css'
import '../styles/ui-contract/components.css'
import StyleguideApp from './StyleguideApp.vue'

createApp(StyleguideApp).use(ElementPlus, { locale: zhCn }).mount('#styleguide')
