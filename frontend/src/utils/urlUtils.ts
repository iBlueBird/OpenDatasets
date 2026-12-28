/** Accept only credential-free absolute HTTP(S) URLs used by the catalog. */
export function isValidHttpUrl(candidate: unknown): candidate is string {
  if (typeof candidate !== 'string' || !/^https?:\/\/[^/?#]/i.test(candidate)) {
    return false
  }
  if (/[\s\\]/.test(candidate)) return false
  for (const char of candidate) {
    const code = char.charCodeAt(0)
    if (code < 32 || code === 127) return false
  }

  try {
    const parsed = new URL(candidate)
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.hostname.length > 0 &&
      parsed.username === '' &&
      parsed.password === '' &&
      parsed.port !== '0'
    )
  } catch {
    return false
  }
}
