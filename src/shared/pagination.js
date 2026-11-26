export function chunkPage(rows, chunkOffset, pageOffset, pageSize = 10) {
  const start = pageOffset - chunkOffset
  return rows.slice(start, start + pageSize)
}

export function chunkPageNumbers(rows, chunkOffset, pageSize = 10) {
  const first = Math.floor(chunkOffset / pageSize) + 1
  return Array.from({ length: Math.ceil(rows.length / pageSize) }, (_, index) => first + index)
}
