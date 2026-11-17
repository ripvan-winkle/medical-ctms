/** Map known attachment records to the current checklist without inventing per-file status. */
export function applicationDocumentRows(checklist, application) {
  const records = Array.isArray(application?.applicationDocuments) ? application.applicationDocuments : null
  return checklist.map(item => {
    const record = records?.find(entry => entry.key === item.key)
    const uploaded = records ? !!record && (record.status === '已上传' || !!record.fileName) : null
    return {
      ...item, uploaded,
      fileName: uploaded ? record.fileName || '' : '',
      version: uploaded ? record.version || '' : '',
      uploader: uploaded ? record.uploader || record.uploadedBy || '' : '',
      updatedAt: uploaded ? record.updatedAt || record.uploadedAt || '' : ''
    }
  })
}
