import { ApiError, NO_RESPONSE } from './api'
import type { TKey } from './i18n'

/** A message the reader can act on, in their language where we know the cause. */
export function describeError(error: Error, t: (key: TKey) => string): string {
  if (error instanceof ApiError) {
    if (error.status === NO_RESPONSE) return t('error.noResponse')
    if (error.status === 429) return t('error.tooMany')
    if (error.status === 503) return t('error.notReady')
    if (error.status >= 500) return t('error.server')
  }
  return error.message
}
