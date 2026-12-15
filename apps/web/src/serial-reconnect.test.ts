import { afterEach, describe, expect, it, vi } from 'vitest'
import { attemptSerialPortReconnect } from './serial-reconnect'

afterEach(() => vi.unstubAllGlobals())

const radioInfo = { usbVendorId: 0x10c4, usbProductId: 0xea60 }
const port = (info = radioInfo) => ({
  readable: null,
  writable: null,
  open: async () => {},
  close: async () => {},
  getInfo: () => info
})

describe('ELRS reconnect selection', () => {
  it('does not fall back to another flight controller when the radio is unplugged', async () => {
    vi.stubGlobal('navigator', { serial: { getPorts: async () => [port({ usbVendorId: 0x1209, usbProductId: 0x5741 })] } })
    const connect = vi.fn()
    const connected = await attemptSerialPortReconnect({
      runtime: { connect, disconnect: vi.fn(), waitForVehicle: vi.fn(), requestParameterList: vi.fn() },
      targetInfo: radioInfo,
      setActivePort: vi.fn(), rememberPort: vi.fn(), isCancelled: () => false,
      fresh: false, allowPortScan: false
    })
    expect(connected).toBe(false)
    expect(connect).not.toHaveBeenCalled()
  })

  it('keeps the selected radio when several identical USB adapters are authorized', async () => {
    const first = port()
    const chosen = port()
    vi.stubGlobal('navigator', { serial: { getPorts: async () => [first, chosen] } })
    const setActivePort = vi.fn()
    const waitForVehicle = vi.fn()
    const connected = await attemptSerialPortReconnect({
      runtime: { connect: vi.fn(), disconnect: vi.fn(), waitForVehicle, requestParameterList: vi.fn() },
      targetInfo: radioInfo,
      setActivePort, rememberPort: vi.fn(), isCancelled: () => false,
      fresh: false, allowPortScan: false, preferredPort: chosen, heartbeatTimeoutMs: 12000
    })
    expect(connected).toBe(true)
    expect(setActivePort).toHaveBeenCalledExactlyOnceWith(chosen)
    expect(waitForVehicle).toHaveBeenCalledWith({ timeoutMs: 12000 })
  })

  it('requires selection again when a lost handle cannot distinguish identical adapters', async () => {
    vi.stubGlobal('navigator', { serial: { getPorts: async () => [port(), port()] } })
    const connect = vi.fn()
    const connected = await attemptSerialPortReconnect({
      runtime: { connect, disconnect: vi.fn(), waitForVehicle: vi.fn(), requestParameterList: vi.fn() },
      targetInfo: radioInfo,
      setActivePort: vi.fn(), rememberPort: vi.fn(), isCancelled: () => false,
      fresh: false, allowPortScan: false, preferredPort: port()
    })
    expect(connected).toBe(false)
    expect(connect).not.toHaveBeenCalled()
  })
})
