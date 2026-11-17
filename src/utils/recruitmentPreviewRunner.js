/** A cancelled or stale preview must never publish a result or an audit entry. */
export function createRecruitmentPreviewRunner({ schedule, cancel, isValid, onProgress, onComplete, onInvalid }) {
  let timer = null
  let generation = 0
  function stop() {
    generation++
    if (timer !== null) cancel(timer)
    timer = null
  }
  function start() {
    stop()
    const run = generation
    let progress = 0
    timer = schedule(() => {
      if (run !== generation) return
      if (!isValid()) { stop(); onInvalid(); return }
      progress = Math.min(100, progress + 16)
      onProgress(progress)
      if (progress === 100) { stop(); onComplete() }
    }, 260)
  }
  return { start, stop }
}
