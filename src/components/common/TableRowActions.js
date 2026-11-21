import { Comment, defineComponent, Fragment, h } from 'vue'
import { ElButton, ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus'
import { ArrowDown } from '@element-plus/icons-vue'

const active = value => value === '' || Boolean(value)

function visibleNodes(nodes) {
  return nodes.flatMap(node => {
    if (node.type === Comment || (typeof node.children === 'string' && !node.children.trim())) return []
    if (node.type === Fragment) return visibleNodes(node.children || [])
    return [node]
  })
}

export default defineComponent({
  name: 'TableRowActions',
  setup(_, { slots }) {
    return () => {
      const actions = visibleNodes(slots.default?.() || [])
      if (actions.length < 4 || actions.some(action => action.type !== ElButton)) return actions

      const [first, second, ...overflow] = actions
      return [first, second, h(ElDropdown, { trigger: 'click', class: 'ctms-row-more' }, {
        default: () => h(ElButton, { type: 'primary', text: true, 'aria-label': '更多操作' }, {
          default: () => ['更多', h(ArrowDown, { width: 12, height: 12, 'aria-hidden': 'true' })]
        }),
        dropdown: () => h(ElDropdownMenu, null, {
          default: () => overflow.map((action, index) => {
            const props = action.props || {}
            return h(ElDropdownItem, {
              key: action.key ?? index,
              disabled: active(props.disabled) || active(props.loading),
              icon: props.icon,
              title: props.title,
              'aria-label': props['aria-label'],
              onClick: props.onClick
            }, { default: () => action.children?.default?.() })
          })
        })
      })]
    }
  }
})
