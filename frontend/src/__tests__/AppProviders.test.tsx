import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { AppProviders } from '../providers/AppProviders'

afterEach(() => vi.restoreAllMocks())

it('still renders when the browser blocks storage', () => {
  const blocked = () => { throw new DOMException('blocked', 'SecurityError') }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  render(<AppProviders><p>content</p></AppProviders>)
  expect(screen.getByText('content')).toBeInTheDocument()
})
