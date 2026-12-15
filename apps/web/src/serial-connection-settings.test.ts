import { afterEach, describe, expect, it, vi } from 'vitest'

import { createRuntime } from './runtime-factory'
import { DEFAULT_SERIAL_SETTINGS, parseSerialConnectionSettings, serialTransportSettings } from './serial-connection-settings'

afterEach(() => vi.unstubAllGlobals())

describe('serial connection settings', () => {
  it('migrates the old USB and ELRS preferences to editable values', () => {
    expect(parseSerialConnectionSettings(undefined, 'usb')).toEqual(DEFAULT_SERIAL_SETTINGS)
    expect(parseSerialConnectionSettings(undefined, 'elrs')).toEqual({
      ...DEFAULT_SERIAL_SETTINGS, baudRate: 460800, dtr: 'low', rts: 'low', autoDetect: false, heartbeatTimeoutMs: 12000
    })
    expect(parseSerialConnectionSettings({ baudRate: 57600 }, 'elrs')).toEqual({ ...DEFAULT_SERIAL_SETTINGS, baudRate: 57600 })
  })

  it('preserves valid custom options and independently rejects malformed saved values', () => {
    const custom = { baudRate: 123456, dataBits: 7, stopBits: 2, parity: 'even', flowControl: 'hardware',
      dtr: 'high', rts: 'low', autoDetect: false, heartbeatTimeoutMs: 15000 } as const
    expect(parseSerialConnectionSettings(custom)).toEqual(custom)
    expect(parseSerialConnectionSettings({ baudRate: -1, dataBits: 9, stopBits: 3, parity: 'mark', flowControl: 'software',
      dtr: false, rts: 'bad', autoDetect: 'false', heartbeatTimeoutMs: 0 })).toEqual(DEFAULT_SERIAL_SETTINGS)
    for (const baudRate of [0, 1.5, NaN, Infinity, 0x100000000]) {
      expect(parseSerialConnectionSettings({ baudRate }).baudRate).toBe(115200)
    }
    for (const value of [null, undefined, [], 'elrs']) expect(parseSerialConnectionSettings(value)).toEqual(DEFAULT_SERIAL_SETTINGS)
  })

  it('leaves default control lines untouched and does not override hardware-managed RTS', () => {
    expect(serialTransportSettings(DEFAULT_SERIAL_SETTINGS).signals).toBeUndefined()
    expect(serialTransportSettings({ ...DEFAULT_SERIAL_SETTINGS, dtr: 'low', rts: 'high' }).signals)
      .toEqual({ dataTerminalReady: false, requestToSend: true })
    expect(serialTransportSettings({ ...DEFAULT_SERIAL_SETTINGS, dtr: 'high', rts: 'low', flowControl: 'hardware' }).signals)
      .toEqual({ dataTerminalReady: true })
    expect(serialTransportSettings({ ...DEFAULT_SERIAL_SETTINGS, rts: 'high', flowControl: 'hardware' }).signals).toBeUndefined()
  })

  it.each([false, true])('opens the runtime with all chosen serial options before its first heartbeat (custom=%s)', async (custom) => {
    vi.stubGlobal('navigator', {})
    const settings = custom ? { ...DEFAULT_SERIAL_SETTINGS, baudRate: 123456, dataBits: 7 as const, stopBits: 2 as const,
      parity: 'odd' as const, dtr: 'high' as const, rts: 'low' as const } : DEFAULT_SERIAL_SETTINGS
    const events: unknown[] = []
    const port = {
      readable: new ReadableStream<Uint8Array>(),
      writable: new WritableStream<Uint8Array>({ write: () => { events.push('write') } }),
      open: async (options: unknown) => { events.push(options) },
      setSignals: async (signals: unknown) => { events.push(signals) },
      close: async () => {}
    }
    const runtime = createRuntime('web-serial', '', '', '', port, undefined, undefined, undefined, settings)
    try {
      await runtime.connect()
      await new Promise((resolve) => setTimeout(resolve, 0))
      const { signals, ...openSettings } = serialTransportSettings(settings)
      expect(events[0]).toEqual({ ...openSettings, bufferSize: 256 * 1024 })
      expect(events.slice(1)).toEqual(custom ? [signals, 'write'] : ['write'])
    } finally {
      await runtime.disconnect()
      runtime.destroy()
    }
  })
})
