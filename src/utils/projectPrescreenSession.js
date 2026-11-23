// A response can only update the draft that opened its request.
export function createTaskRequestGuard() {
  let active = null
  function cancel() {
    active?.abort()
    active = null
  }
  return {
    cancel,
    begin() {
      cancel()
      active = new AbortController()
      return active
    },
    current: request => request === active && !request.signal.aborted
  }
}
