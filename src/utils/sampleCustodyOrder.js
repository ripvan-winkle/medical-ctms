/** 同一分钟的记录没有秒级时间，按样本分组并将该样本后追加的记录置前。 */
export function compareSampleCustodyRows(a, b) {
  return String(b.time || '').localeCompare(String(a.time || '')) ||
    String(a.sampleId || '').localeCompare(String(b.sampleId || '')) ||
    (Number(b.custodyIndex) || 0) - (Number(a.custodyIndex) || 0)
}
