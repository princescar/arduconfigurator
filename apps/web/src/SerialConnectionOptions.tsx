import { useState } from 'react'
import type { SerialConnectionSettings } from './serial-connection-settings'
import './serial-connection-options.css'

interface SerialConnectionOptionsProps {
  settings: SerialConnectionSettings
  onChange: (settings: SerialConnectionSettings) => void
  disabled: boolean
  compact?: boolean
}

const BAUD_RATES = [9600, 19200, 38400, 57600, 115200, 230400, 460800, 500000, 921600, 1000000, 1500000, 2000000]

export function SerialConnectionOptions({ settings, onChange, disabled, compact = false }: SerialConnectionOptionsProps) {
  const [customBaud, setCustomBaud] = useState(false)
  const custom = customBaud || !BAUD_RATES.includes(settings.baudRate)
  const prefix = compact ? 'header' : 'landing'
  const update = <K extends keyof SerialConnectionSettings>(key: K, value: SerialConnectionSettings[K]) =>
    onChange({ ...settings, [key]: value })
  return (
    <details className={`serial-options${compact ? ' serial-options--compact' : ' landing__field--wide'}`} data-testid={`${prefix}-serial-options`}>
      <summary>Serial options · {settings.baudRate} baud</summary>
      <fieldset className="serial-options__fields" disabled={disabled}>
        <legend>Serial port settings</legend>
        <label>
          <span>Baud rate</span>
          <select data-testid={`${prefix}-serial-baud`} value={custom ? 'custom' : settings.baudRate}
            onChange={(event) => {
              setCustomBaud(event.target.value === 'custom')
              if (event.target.value !== 'custom') update('baudRate', Number(event.target.value))
            }}>
            {BAUD_RATES.map((rate) => <option key={rate} value={rate}>{rate}</option>)}
            <option value="custom">Custom…</option>
          </select>
          {custom ? <input aria-label="Custom baud rate" data-testid={`${prefix}-serial-custom-baud`} type="number"
            min="1" max="4294967295" step="1" defaultValue={settings.baudRate} key={settings.baudRate}
            onBlur={(event) => {
              const rate = event.currentTarget.valueAsNumber
              if (Number.isInteger(rate) && rate > 0 && rate <= 0xffffffff) update('baudRate', rate)
              else event.currentTarget.value = String(settings.baudRate)
            }} /> : null}
        </label>
        <label><span>Data bits</span><select data-testid={`${prefix}-serial-data-bits`} value={settings.dataBits}
          onChange={(event) => update('dataBits', Number(event.target.value) as 7 | 8)}>
          <option value="8">8</option><option value="7">7</option>
        </select></label>
        <label><span>Parity</span><select data-testid={`${prefix}-serial-parity`} value={settings.parity}
          onChange={(event) => update('parity', event.target.value as SerialConnectionSettings['parity'])}>
          <option value="none">None</option><option value="even">Even</option><option value="odd">Odd</option>
        </select></label>
        <label><span>Stop bits</span><select data-testid={`${prefix}-serial-stop-bits`} value={settings.stopBits}
          onChange={(event) => update('stopBits', Number(event.target.value) as 1 | 2)}>
          <option value="1">1</option><option value="2">2</option>
        </select></label>
        <label><span>Flow control</span><select data-testid={`${prefix}-serial-flow-control`} value={settings.flowControl}
          onChange={(event) => update('flowControl', event.target.value as SerialConnectionSettings['flowControl'])}>
          <option value="none">None</option><option value="hardware">Hardware (RTS/CTS)</option>
        </select></label>
        {(['dtr', 'rts'] as const).map((signal) => (
          <label key={signal}><span>{signal.toUpperCase()}{signal === 'rts' && settings.flowControl === 'hardware' ? ' · hardware controlled' : ''}</span>
            <select data-testid={`${prefix}-serial-${signal}`} value={settings[signal]}
              disabled={signal === 'rts' && settings.flowControl === 'hardware'}
              onChange={(event) => update(signal, event.target.value as SerialConnectionSettings[typeof signal])}>
              <option value="default">Browser default</option><option value="low">Low</option><option value="high">High</option>
            </select>
          </label>
        ))}
        <label><span>Heartbeat timeout (seconds)</span><input data-testid={`${prefix}-serial-timeout`} type="number"
          min="1" max="60" step="1" defaultValue={settings.heartbeatTimeoutMs / 1000} key={settings.heartbeatTimeoutMs}
          onBlur={(event) => {
            const seconds = event.currentTarget.valueAsNumber
            if (Number.isInteger(seconds) && seconds >= 1 && seconds <= 60) update('heartbeatTimeoutMs', seconds * 1000)
            else event.currentTarget.value = String(settings.heartbeatTimeoutMs / 1000)
          }} /></label>
        <label className="serial-options__scan"><input data-testid={`${prefix}-serial-auto-detect`} type="checkbox"
          checked={settings.autoDetect} onChange={(event) => update('autoDetect', event.target.checked)} />
          <span>Find MAVLink on other authorized ports</span>
        </label>
        <p>Port search helps with flight controllers that expose separate MAVLink and console ports. Turn it off to stay with the port you select.</p>
      </fieldset>
    </details>
  )
}
