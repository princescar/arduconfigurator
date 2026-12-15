import type { WebSerialTransportOptions } from '@arduconfig/transport'

export type SerialSignalSetting = 'default' | 'low' | 'high'

export interface SerialConnectionSettings {
  baudRate: number
  dataBits: 7 | 8
  stopBits: 1 | 2
  parity: 'none' | 'even' | 'odd'
  flowControl: 'none' | 'hardware'
  dtr: SerialSignalSetting
  rts: SerialSignalSetting
  autoDetect: boolean
  heartbeatTimeoutMs: number
}

export const DEFAULT_SERIAL_SETTINGS: Readonly<SerialConnectionSettings> = {
  baudRate: 115200, dataBits: 8, stopBits: 1, parity: 'none', flowControl: 'none',
  dtr: 'default', rts: 'default', autoDetect: true, heartbeatTimeoutMs: 5000
}

const signalSetting = (value: unknown): SerialSignalSetting =>
  value === 'low' || value === 'high' ? value : 'default'

/** Sanitize saved preferences; the legacy profile is used only for migration. */
export function parseSerialConnectionSettings(value: unknown, legacyProfile?: string | null): SerialConnectionSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return legacyProfile === 'elrs'
      ? { ...DEFAULT_SERIAL_SETTINGS, baudRate: 460800, dtr: 'low', rts: 'low', autoDetect: false, heartbeatTimeoutMs: 12000 }
      : { ...DEFAULT_SERIAL_SETTINGS }
  }
  const saved = value as Record<string, unknown>
  return {
    baudRate: typeof saved.baudRate === 'number' && Number.isInteger(saved.baudRate) && saved.baudRate > 0 && saved.baudRate <= 0xffffffff
      ? saved.baudRate : DEFAULT_SERIAL_SETTINGS.baudRate,
    dataBits: saved.dataBits === 7 ? 7 : 8,
    stopBits: saved.stopBits === 2 ? 2 : 1,
    parity: saved.parity === 'even' || saved.parity === 'odd' ? saved.parity : 'none',
    flowControl: saved.flowControl === 'hardware' ? 'hardware' : 'none',
    dtr: signalSetting(saved.dtr),
    rts: signalSetting(saved.rts),
    autoDetect: typeof saved.autoDetect === 'boolean' ? saved.autoDetect : DEFAULT_SERIAL_SETTINGS.autoDetect,
    heartbeatTimeoutMs: typeof saved.heartbeatTimeoutMs === 'number' && Number.isInteger(saved.heartbeatTimeoutMs) &&
      saved.heartbeatTimeoutMs >= 1000 && saved.heartbeatTimeoutMs <= 60000
      ? saved.heartbeatTimeoutMs : DEFAULT_SERIAL_SETTINGS.heartbeatTimeoutMs
  }
}

/** Omit unchanged signals, and let hardware flow control own RTS. */
export function serialTransportSettings(settings: SerialConnectionSettings): Pick<WebSerialTransportOptions,
  'baudRate' | 'dataBits' | 'stopBits' | 'parity' | 'flowControl' | 'signals'> {
  const signals: NonNullable<WebSerialTransportOptions['signals']> = {}
  if (settings.dtr !== 'default') signals.dataTerminalReady = settings.dtr === 'high'
  if (settings.flowControl !== 'hardware' && settings.rts !== 'default') signals.requestToSend = settings.rts === 'high'
  return {
    baudRate: settings.baudRate, dataBits: settings.dataBits, stopBits: settings.stopBits,
    parity: settings.parity, flowControl: settings.flowControl,
    ...(Object.keys(signals).length > 0 ? { signals } : {})
  }
}
