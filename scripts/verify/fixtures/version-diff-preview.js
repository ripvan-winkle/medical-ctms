import { createApp, h, ref } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import '../../../src/styles/shell.css'
import VersionDiffDialog from '../../../src/components/common/VersionDiffDialog.vue'
const App = { setup() { const visible = ref(true); return () => h(VersionDiffDialog, { modelValue: visible.value, 'onUpdate:modelValue': value => { visible.value = value }, title: '版本对比测试', mode: 'fields', rows: [{ label: '状态', old: '草稿', next: '生效', dirty: true }], content: { old: '第一行\n原有内容', next: '第一行\n原有内容\n新增测试行' }, versions: [{ id: 'a', label: '旧版本 V1.0' }, { id: 'b', label: '新版本 V2.0' }], aId: 'a', bId: 'b' }) } }
createApp(App).use(ElementPlus).mount('#app')
