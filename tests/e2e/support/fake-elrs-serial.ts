import { createArduCopterMockScenario, MavlinkV2Codec } from '../../../packages/protocol-mavlink/src/index'

// A radio that remains silent until a GCS heartbeat starts the RF link. It
// requires the real ELRS serial settings and splits MAVLink frames across
// serial reads. A missing parameter exercises the existing gap-fill path.
const scenario = createArduCopterMockScenario()
const stats = {
  baudRates: [] as number[],
  openOptions: [] as unknown[],
  signals: [] as Array<{ dataTerminalReady?: boolean; requestToSend?: boolean }>,
  otherPortOpens: 0,
  firstOutbound: [] as string[],
  parameterReads: 0,
  parameterWrites: 0,
  omittedParameters: 0
}
let controller: ReadableStreamDefaultController<Uint8Array> | undefined
let opened = false
let configured = false
let started = false
let droppedParameter = false
let outbound = new MavlinkV2Codec()
let queue: Uint8Array[] = []
let timer: ReturnType<typeof setTimeout> | undefined

function pump(): void {
  if (timer !== undefined || !opened || queue.length === 0) return
  timer = setTimeout(() => {
    timer = undefined
    const frame = queue.shift()
    if (!opened || !controller || !frame) return
    const middle = Math.max(1, Math.floor(frame.length / 2))
    controller.enqueue(frame.slice(0, middle))
    controller.enqueue(frame.slice(middle))
    pump()
  }, 2)
}

const radio = {
  readable: null as ReadableStream<Uint8Array> | null,
  writable: null as WritableStream<Uint8Array> | null,
  getInfo: () => ({ usbVendorId: 0x10c4, usbProductId: 0xea60 }),
  async open(options: { baudRate: number }) {
    if (opened) throw new Error('Serial port is already open')
    stats.baudRates.push(options.baudRate)
    stats.openOptions.push(options)
    if (options.baudRate !== 460800) throw new Error('ELRS requires 460800 baud')
    opened = true
    configured = false
    started = false
    outbound = new MavlinkV2Codec()
    queue = []
    this.readable = new ReadableStream<Uint8Array>({
      start(value) { controller = value },
      cancel() { controller = undefined }
    })
    this.writable = new WritableStream<Uint8Array>({
      write(frame) {
        if (!configured) throw new Error('MAVLink sent before DTR/RTS were low')
        const messages = outbound.push(frame)
        for (const { message } of messages) {
          if (!started) {
            stats.firstOutbound.push(message.type)
            if (message.type !== 'HEARTBEAT') throw new Error('Radio requires a GCS heartbeat to start')
            started = true
            queue.push(...scenario.initialFrames)
          }
          if (message.type === 'PARAM_REQUEST_READ') stats.parameterReads += 1
          if (message.type === 'PARAM_SET') stats.parameterWrites += 1
        }
        for (const reply of scenario.respondToOutbound(frame)) {
          const decoded = new MavlinkV2Codec().push(reply)[0]?.message
          if (!droppedParameter && decoded?.type === 'PARAM_VALUE' && decoded.paramIndex === 7) {
            droppedParameter = true
            stats.omittedParameters += 1
            continue
          }
          queue.push(reply)
        }
        pump()
      }
    })
  },
  async setSignals(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }) {
    stats.signals.push(signals)
    configured = signals.dataTerminalReady === false && signals.requestToSend === false
    if (!configured) throw new Error('ELRS requires DTR and RTS low')
  },
  async close() {
    opened = false
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    queue = []
    this.readable = null
    this.writable = null
  }
}

const otherPort = {
  readable: null,
  writable: null,
  getInfo: () => ({ usbVendorId: 0x1209, usbProductId: 0x5741 }),
  async open() { stats.otherPortOpens += 1; throw new Error('An unrelated flight controller must not be opened') },
  async close() {}
}

Object.defineProperty(navigator, 'serial', {
  configurable: true,
  value: {
    getPorts: async () => [otherPort, radio],
    requestPort: async () => radio,
    addEventListener() {},
    removeEventListener() {}
  }
})
Object.assign(window, { __elrsSerial: stats })
