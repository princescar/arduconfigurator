import type { WebSerialTransportOptions } from '@arduconfig/transport'

export type SerialConnectionProfile = 'usb' | 'elrs'
export type SerialConnectionSettings = Pick<WebSerialTransportOptions, 'baudRate' | 'signals'>

export function serialConnectionSettings(profile: SerialConnectionProfile): SerialConnectionSettings {
  if (profile === 'elrs') {
    return {
      baudRate: 460800,
      signals: { dataTerminalReady: false, requestToSend: false }
    }
  }
  return { baudRate: 115200 }
}

export function parseSerialConnectionProfile(value: unknown): SerialConnectionProfile {
  return value === 'elrs' ? 'elrs' : 'usb'
}
