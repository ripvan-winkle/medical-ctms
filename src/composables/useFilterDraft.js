import { reactive, unref, watch } from 'vue'

/** Keep edits local until confirmed while honoring filters restored by page navigation. */
export function useFilterDraft(applied) {
  const keys = Object.keys(applied)
  const snapshot = () => Object.fromEntries(keys.map(key => [key, unref(applied[key])]))
  const draft = reactive(snapshot())
  const sync = () => Object.assign(draft, snapshot())

  watch(snapshot, sync)

  function apply() {
    for (const key of keys) applied[key].value = draft[key]
  }

  return { draft, apply, sync }
}
