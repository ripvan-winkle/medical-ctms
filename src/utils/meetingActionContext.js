export function meetingEditingMatches(context, current) {
  return !!context && !!current && !!current.available && !!current.editable && !!current.mounted &&
    context.meeting === current.meeting && context.projectNo === current.projectNo && context.role === current.role
}

export function meetingActionMatches(context, current) {
  return meetingEditingMatches(context, current) && context.status === current.meeting?.status &&
    context.actualDate === (current.meeting?.actualDate || '')
}
