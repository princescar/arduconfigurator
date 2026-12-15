import { buildSync } from 'esbuild'
import { resolve } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { expectNoViewportOverflow } from './support/overflow'

const fakeRadioScript = buildSync({
  entryPoints: [resolve('tests/e2e/support/fake-elrs-serial.ts')],
  bundle: true, write: false, platform: 'browser', format: 'iife'
}).outputFiles[0].text

test.beforeEach(async ({ page }) => {
  await page.addInitScript({ content: fakeRadioScript })
})

async function openOptions(page: Page, location: 'landing' | 'header' = 'landing') {
  const options = page.getByTestId(`${location}-serial-options`)
  if (!(await options.evaluate((element) => (element as HTMLDetailsElement).open))) {
    await options.locator('summary').click()
  }
  return options
}

async function configureRadio(page: Page) {
  await openOptions(page)
  await page.getByTestId('landing-serial-baud').selectOption('460800')
  await page.getByTestId('landing-serial-dtr').selectOption('low')
  await page.getByTestId('landing-serial-rts').selectOption('low')
  await page.getByTestId('landing-serial-auto-detect').uncheck()
  await page.getByTestId('landing-serial-timeout').fill('12')
  await page.getByTestId('landing-serial-timeout').blur()
}

test('generic serial settings persist, stay shared between landing and header, and fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await openOptions(page)
  await expect(page.getByTestId('landing-serial-baud')).toHaveValue('115200')
  await expect(page.getByTestId('landing-serial-dtr')).toHaveValue('default')
  await page.getByTestId('landing-serial-baud').selectOption('custom')
  await page.getByTestId('landing-serial-custom-baud').fill('123456')
  await page.getByTestId('landing-serial-custom-baud').blur()
  await page.getByTestId('landing-serial-data-bits').selectOption('7')
  await page.getByTestId('landing-serial-stop-bits').selectOption('2')
  await page.getByTestId('landing-serial-parity').selectOption('even')
  await page.getByTestId('landing-serial-dtr').selectOption('high')
  await page.getByTestId('landing-serial-rts').selectOption('low')
  await page.getByTestId('landing-serial-flow-control').selectOption('hardware')
  await expect(page.getByTestId('landing-serial-rts')).toBeDisabled()
  await page.getByTestId('landing-serial-auto-detect').uncheck()
  await page.reload()
  await openOptions(page)
  await expect(page.getByTestId('landing-serial-custom-baud')).toHaveValue('123456')
  await expect(page.getByTestId('landing-serial-data-bits')).toHaveValue('7')
  await expect(page.getByTestId('landing-serial-stop-bits')).toHaveValue('2')
  await expect(page.getByTestId('landing-serial-parity')).toHaveValue('even')
  await expect(page.getByTestId('landing-serial-dtr')).toHaveValue('high')
  await expect(page.getByTestId('landing-serial-auto-detect')).not.toBeChecked()
  await expectNoViewportOverflow(page, 'Generic serial options on a phone')
  await page.getByTestId('header-more-toggle').click()
  await openOptions(page, 'header')
  await expectNoViewportOverflow(page, 'Header serial options on a phone')
  await expect(page.getByTestId('header-serial-custom-baud')).toHaveValue('123456')
  await expect(page.getByTestId('header-serial-flow-control')).toHaveValue('hardware')
  await expect(page.getByTestId('header-serial-rts')).toBeDisabled()
  await page.getByTestId('header-serial-flow-control').selectOption('none')
  await page.getByTestId('header-serial-dtr').selectOption('low')
  await expect(page.getByTestId('landing-serial-flow-control')).toHaveValue('none')
  await expect(page.getByTestId('landing-serial-dtr')).toHaveValue('low')
  await expect(page.getByTestId('landing-serial-rts')).toBeEnabled()
})

test('migrates saved ELRS preferences without a profile selector', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('arduconfig:serial-settings')) localStorage.setItem('arduconfig:serial-profile', 'elrs')
  })
  await page.goto('/')
  await openOptions(page)
  await expect(page.getByTestId('landing-serial-baud')).toHaveValue('460800')
  await expect(page.getByTestId('landing-serial-dtr')).toHaveValue('low')
  await expect(page.getByTestId('landing-serial-rts')).toHaveValue('low')
  await expect(page.getByTestId('landing-serial-timeout')).toHaveValue('12')
  await expect(page.getByTestId('landing-serial-auto-detect')).not.toBeChecked()
  await expect(page.getByTestId('landing-serial-profile-select')).toHaveCount(0)
  await page.getByTestId('landing-serial-baud').selectOption('57600')
  await page.reload()
  await openOptions(page)
  await expect(page.getByTestId('landing-serial-baud')).toHaveValue('57600')
})

test('generic serial options connect ELRS, repair fragmented parameters and apply on every reconnect', async ({ page }) => {
  await page.goto('/')
  await configureRadio(page)
  await page.getByTestId('choose-serial-port-button').click()
  await expect(page.getByTestId('session-vehicle-name')).toHaveText('ArduCopter')
  await expect(page.getByTestId('session-parameter-summary')).toHaveText(/^(\d+ params|Params \d+)$/, { timeout: 30_000 })
  await openOptions(page, 'header')
  await expect(page.getByTestId('header-serial-baud')).toBeDisabled()
  await expect(page.getByTestId('header-serial-dtr')).toBeDisabled()
  await expect(page.getByTestId('header-serial-auto-detect')).toBeDisabled()
  const readStats = () => page.evaluate(() => (window as unknown as { __elrsSerial: {
    baudRates: number[]; signals: unknown[]; openOptions: unknown[]; otherPortOpens: number; firstOutbound: string[];
    omittedParameters: number; parameterReads: number; parameterWrites: number
  } }).__elrsSerial)
  let stats = await readStats()
  expect(stats.baudRates).toEqual([460800])
  expect(stats.openOptions[0]).toMatchObject({ baudRate: 460800, dataBits: 8, stopBits: 1, parity: 'none', flowControl: 'none' })
  expect(stats.signals).toEqual([{ dataTerminalReady: false, requestToSend: false }])
  expect(stats.firstOutbound).toEqual(['HEARTBEAT'])
  expect(stats.otherPortOpens).toBe(0)
  expect(stats.omittedParameters).toBe(1)
  expect(stats.parameterReads).toBeGreaterThan(0)
  expect(stats.parameterWrites).toBe(0)
  await page.getByTestId('header-serial-options').locator('summary').click()
  await page.getByTestId('disconnect-button').click()
  await openOptions(page)
  await expect(page.getByTestId('landing-serial-baud')).toHaveValue('460800')
  await page.getByTestId('landing-connect-button').click()
  await expect(page.getByTestId('session-vehicle-name')).toHaveText('ArduCopter')
  stats = await readStats()
  expect(stats.baudRates).toEqual([460800, 460800])
  expect(stats.signals).toHaveLength(2)
  expect(stats.firstOutbound).toEqual(['HEARTBEAT', 'HEARTBEAT'])
  expect(stats.otherPortOpens).toBe(0)
  expect(stats.parameterWrites).toBe(0)
})
