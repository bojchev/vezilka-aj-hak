import { expect, test } from '@playwright/test'

test('common phrases and emergency messages work with all API calls blocked', async ({ page }) => {
  let calls = 0
  await page.route('**/api/**', (r) => {
    if (r.request().url().endsWith('/tts')) calls++
    return r.abort()
  })
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Главна навигација' })
  await nav.getByRole('button', { name: 'Комуникација' }).click()
  await page.locator('textarea').fill('Сакам вода.')
  await page.getByRole('button', { name: 'Прочитај на глас' }).click()
  await expect(page.getByRole('button', { name: 'Пауза' })).toBeVisible()
  await page.getByRole('button', { name: 'Пауза' }).click()
  await page.getByRole('button', { name: 'Продолжи' }).click()
  await nav.getByRole('button', { name: 'Итна помош' }).click()
  await page.getByText('САКАМ ВОДА', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Запри говор' })).toBeVisible()
  expect(calls).toBe(0)
})

test('new text uses LiteLLM OmniVoice and plays actual WAV audio', async ({ page }) => {
  test.setTimeout(100000)
  await page.addInitScript(() => {
    speechSynthesis.getVoices = () => []
  })
  if (process.env.GLAS_TEST_LITELLM !== '1') {
    await page.route('**/api/tts', (r) =>
      r.fulfill({
        path: 'tests/fixtures/doctor-slow.wav',
        contentType: 'audio/wav',
        headers: { 'X-Glas-Provider': 'vezilka' },
      }),
    )
  }
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Главна навигација' })
    .getByRole('button', { name: 'Комуникација' })
    .click()
  await page.locator('textarea').fill('Добро утро, како си денес?')
  const response = page.waitForResponse('**/api/tts', { timeout: 90000 })
  await page.getByRole('button', { name: 'Прочитај на глас' }).click()
  const audio = await response
  expect(audio.request().postDataJSON().remote).toBe(true)
  expect(audio.headers()['x-glas-provider']).toBe('vezilka')
  expect((await audio.body()).length).toBeGreaterThan(1000)
  await expect(page.getByRole('button', { name: 'Пауза' })).toBeVisible()
})

test('only a Macedonian device voice can read custom text', async ({ page }) => {
  await page.addInitScript(() => {
    speechSynthesis.getVoices = () =>
      ['bg-BG', 'mk-MK'].map((lang) => ({
        lang,
        name: lang,
        voiceURI: lang,
        localService: true,
        default: lang === 'bg-BG',
      }))
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(public text: string) {}
      },
    })
    speechSynthesis.speak = (u) => {
      document.body.dataset.voice = u.voice?.lang
    }
  })
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Главна навигација' })
    .getByRole('button', { name: 'Поставки' })
    .click()
  await page.getByRole('button', { name: 'Тестирај глас' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-voice', 'mk-MK')
})
