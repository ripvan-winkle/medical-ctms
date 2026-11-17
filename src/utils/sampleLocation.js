export function formatSampleLocation(sample = {}) {
  const parts = [sample.location, sample.box, sample.position]
    .map(value => String(value ?? '').trim())
    .filter(value => value && value !== '—' && value !== '-')
  return parts.join(' / ') || '—'
}
