import { buildSync } from 'esbuild'
import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { expectNoViewportOverflow } from './support/overflow'

const fakeRadioScript = buildSync({
  entryPoints: [resolve('tests/e2e/support/fake-elrs-serial.ts')],
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'iife'
}).outputFiles[0].text

test.beforeEach(async ({ page }) => {
  await page.addInitScript({ content: fakeRadioScript })
})

test('ELRS profile is shared by landing and header, persists, and fits a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByTestId('landing-serial-profile-select')).toHaveValue('usb')
  await page.getByTestId('landing-serial-profile-select').selectOption('elrs')
  await expect(page.getByTestId('landing-elrs-hint')).toContainText('DTR and RTS are held low')
  await expect(page.getByTestId('serial-profile-select')).toHaveValue('elrs')
  await page.reload()
  await expect(page.getByTestId('landing-serial-profile-select')).toHaveValue('elrs')
  await expectNoViewportOverflow(page, 'ELRS connection on a phone')
  await page.getByTestId('header-more-toggle').click()
  await page.getByTestId('serial-profile-select').selectOption('usb')
  await expect(page.getByTestId('landing-serial-profile-select')).toHaveValue('usb')
  await expect(page.getByTestId('landing-elrs-hint')).toHaveCount(0)
})

test('ELRS connects from its GCS heartbeat, syncs fragmented parameters, repairs a missing reply and reconnects', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('landing-serial-profile-select').selectOption('elrs')
  await page.getByTestId('choose-serial-port-button').click()
  await expect(page.getByTestId('session-vehicle-name')).toHaveText('ArduCopter')
  await expect(page.getByTestId('session-parameter-summary')).toHaveText(/^(\d+ params|Params \d+)$/, { timeout: 30_000 })
  await expect(page.getByTestId('serial-profile-select')).toBeDisabled()
  const readStats = () => page.evaluate(() => (window as unknown as { __elrsSerial: {
    baudRates: number[]; signals: unknown[]; otherPortOpens: number; firstOutbound: string[];
    omittedParameters: number; parameterReads: number; parameterWrites: number
  } }).__elrsSerial)
  let stats = await readStats()
  expect(stats.baudRates).toEqual([460800])
  expect(stats.signals).toEqual([{ dataTerminalReady: false, requestToSend: false }])
  expect(stats.firstOutbound).toEqual(['HEARTBEAT'])
  expect(stats.otherPortOpens).toBe(0)
  expect(stats.omittedParameters).toBe(1)
  expect(stats.parameterReads).toBeGreaterThan(0)
  expect(stats.parameterWrites).toBe(0)

  await page.getByTestId('disconnect-button').click()
  await expect(page.getByTestId('landing-serial-profile-select')).toHaveValue('elrs')
  await page.getByTestId('landing-connect-button').click()
  await expect(page.getByTestId('session-vehicle-name')).toHaveText('ArduCopter')
  stats = await readStats()
  expect(stats.baudRates).toEqual([460800, 460800])
  expect(stats.signals).toHaveLength(2)
  expect(stats.firstOutbound).toEqual(['HEARTBEAT', 'HEARTBEAT'])
  expect(stats.otherPortOpens).toBe(0)
  expect(stats.parameterWrites).toBe(0)
})
