// Memory only: no personal API data is persisted in localStorage.
const entries = new Map()
const versions = new Map()
let sessionVersion = 0
const clone = value => structuredClone(value)
const keyFor = (group, key) => `${group}:${key}`
export const queryVersion = group => `${sessionVersion}:${versions.get(group) || 0}`

export function clearQueryCache() {
  sessionVersion++
  entries.clear()
  versions.clear()
}

export function invalidateQueries(group) {
  versions.set(group, (versions.get(group) || 0) + 1)
  for (const [key, entry] of entries) if (entry.group === group) entries.delete(key)
}

export function peekQuery(group, key) {
  const entry = entries.get(keyFor(group, key))
  return entry?.ready && entry.expires > Date.now() ? clone(entry.value) : undefined
}

export async function cachedQuery(group, key, loader, { ttl = Infinity } = {}) {
  const fullKey = keyFor(group, key)
  const existing = entries.get(fullKey)
  if (existing?.ready && existing.expires > Date.now()) return clone(existing.value)
  if (existing?.promise) {
    const version = queryVersion(group)
    const value = await existing.promise
    if (version !== queryVersion(group)) throw new DOMException('Data changed; discard the old response', 'AbortError')
    return clone(value)
  }
  const version = queryVersion(group)
  const entry = { group, ready: false }
  entry.promise = Promise.resolve().then(loader).then(value => {
    if (version !== queryVersion(group)) throw new DOMException('Data changed; discard the old response', 'AbortError')
    entry.value = clone(value)
    entry.ready = true
    entry.expires = Date.now() + ttl
    return value
  }).catch(error => {
    if ([401, 403].includes(error.status)) clearQueryCache()
    if (entries.get(fullKey) === entry) entries.delete(fullKey)
    throw error
  }).finally(() => { entry.promise = null })
  entries.set(fullKey, entry)
  if (entries.size > 128) {
    for (const [oldKey, old] of entries) {
      if (oldKey !== fullKey && !old.promise) { entries.delete(oldKey); break }
    }
  }
  const value = await entry.promise
  if (version !== queryVersion(group)) throw new DOMException('Data changed; discard the old response', 'AbortError')
  return clone(value)
}
