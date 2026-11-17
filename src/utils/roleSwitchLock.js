// In-flight operations may require the current role to remain stable until their
// result has been applied. Each owner releases only its own lock.
const locks = new Set()

export function holdRoleSwitch() {
  const token = Symbol('role-switch-lock')
  locks.add(token)
  return () => locks.delete(token)
}

export function isRoleSwitchLocked() {
  return locks.size > 0
}
