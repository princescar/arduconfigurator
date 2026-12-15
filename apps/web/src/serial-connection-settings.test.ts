import { afterEach, describe, expect, it, vi } from 'vitest'

import { createRuntime } from './runtime-factory'
import { parseSerialConnectionProfile } from './serial-connection-settings'

afterEach(() => vi.unstubAllGlobals())

describe('serial connection profiles', () => {
  it('restores ELRS and falls back to USB for invalid stored preferences', () => {
    expect(parseSerialConnectionProfile('elrs')).toBe('elrs')
    for (const value of [null, undefined, '', 'unknown', {}]) {
      expect(parseSerialConnectionProfile(value)).toBe('usb')
    }
  })

  it.each(['usb', 'elrs'] as const)('opens the runtime with the %s profile before sending its GCS heartbeat', async (profile) => {
    vi.stubGlobal('navigator', {})
    const events: unknown[] = []
    const port = {
      readable: new ReadableStream<Uint8Array>(),
      writable: new WritableStream<Uint8Array>({ write: () => { events.push('write') } }),
      open: async (options: unknown) => { events.push(options) },
      setSignals: async (signals: unknown) => { events.push(signals) },
      close: async () => {}
    }
    const runtime = createRuntime('web-serial', '', '', '', port, undefined, undefined, undefined, profile)
    try {
      await runtime.connect()
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(events[0]).toMatchObject({ baudRate: profile === 'elrs' ? 460800 : 115200 })
      if (profile === 'elrs') {
        expect(events[1]).toEqual({ dataTerminalReady: false, requestToSend: false })
        expect(events[2]).toBe('write')
      } else {
        expect(events[1]).toBe('write')
      }
    } finally {
      await runtime.disconnect()
      runtime.destroy()
    }
  })
})
