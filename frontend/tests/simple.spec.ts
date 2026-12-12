import { test, expect, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  if (process.env.GLAS_TEST_LITELLM === '1') return
  await page.route('**/api/health', (route) =>
    route.fulfill({ json: { gateway: true, moonshineAvailable: true } }),
  )
  await page.route('**/api/recognize', async (route) => {
    const clip = await page.evaluate(() => document.body.dataset.clip || 'drink')
    const words: Record<string, string> = {
      doctor: 'Повикај лекар',
      water: 'Сакам вода',
      drink: 'Вода',
      pain: 'Болка',
      wantWater: 'Сакам вода',
      noWater: 'Не сакам вода',
    }
    await route.fulfill({
      json: { transcript: words[clip], provider: 'vezilka', speech_detected: true },
    })
  })
  await page.route('**/api/tts', (route) =>
    route.fulfill({
      path: 'tests/fixtures/audio/drink.wav',
      contentType: 'audio/wav',
      headers: { 'X-Glas-Provider': 'local' },
    }),
  )
})

const nav = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Главна навигација' })
    .getByRole('button', { name, exact: true })
    .click()

test('old presentation settings cannot enable simulated recognition', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('glas_demo_progress_v1', '{"testedTts":true}')
    localStorage.setItem(
      'glas_settings_v1',
      JSON.stringify({
        highContrast: true,
        speechRate: 0.85,
        demoModeEnabled: true,
      }),
    )
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const removed = /демо|симулирај|хакатон|интерактивен приказ/i
  await expect(page.locator('body')).not.toContainText(removed)
  await nav(page, 'Поставки')
  await expect(page.locator('body')).not.toContainText(removed)
  await expect(page.getByRole('slider')).toHaveValue('0.85')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Отвори мени' }).click()
  await page
    .getByRole('navigation', { name: 'Мобилна навигација' })
    .getByRole('button', { name: 'Комуникација' })
    .click()
  await expect(page.getByRole('button', { name: 'Оди на Обука' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Започни снимање говор' })).toBeDisabled()
  await expect(page.locator('textarea')).toHaveValue('')
  await expect(page.locator('body')).not.toContainText(removed)
  const saved = await page.evaluate(() => ({
    settings: JSON.parse(localStorage.getItem('glas_settings_v1')!),
    progress: localStorage.getItem('glas_demo_progress_v1'),
  }))
  expect(saved).toEqual({ settings: { highContrast: true, speechRate: 0.85 }, progress: null })
})

test('original profile, training, recognition and Macedonian voice', async ({ page }) => {
  test.setTimeout(65000)
  await page.addInitScript(() => {
    speechSynthesis.getVoices = () => [
      { lang: 'bg-BG', name: 'bg', voiceURI: 'bg', default: true, localService: true },
    ]
    localStorage.setItem('glas_settings_v1', JSON.stringify({ preferredVoiceURI: 'bg' }))
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext()
      const target = ctx.createMediaStreamDestination()
      const source = ctx.createBufferSource()
      const clip = document.body.dataset.clip || 'drink'
      source.buffer =
        clip === 'silence'
          ? ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
          : await ctx.decodeAudioData(await (await fetch('/audio/' + clip + '.wav')).arrayBuffer())
      source.connect(target)
      source.start(ctx.currentTime + 0.25)
      setTimeout(() => ctx.close(), 5000)
      return target.stream
    }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener('playing', () => {
        document.body.dataset.played = this.src
      }, { once: true })
      return play.call(this)
    }
  })
  const health = page.waitForResponse('**/api/health')
  await page.goto('/')
  const backend = await health.then((r) => r.json()).catch(() => null)
  await nav(page, 'Мој профил')
  await page.getByPlaceholder('Внеси име на профил').fill('Ана')
  await page.getByText('Креирај профил', { exact: true }).click()
  await nav(page, 'Обука на говор')
  await page
    .getByRole('button', { name: /Вода.*0 \/ 3/ })
    .first()
    .click()
  await page.getByText('Сними „Вода“', { exact: true }).click()
  await page.waitForTimeout(1500)
  await page.getByText('Запри и зачувај снимка').click()
  await expect(page.getByText('Зачувани снимки за „Вода“ (1)')).toBeVisible({ timeout: 20000 })
  await nav(page, 'Комуникација')
  await page.getByRole('button', { name: 'Започни снимање говор' }).click()
  await page.waitForTimeout(1500)
  const recognition = backend?.moonshineAvailable && page.waitForResponse('**/api/recognize')
  await page.getByRole('button', { name: 'Прекини снимање говор' }).click()
  if (recognition) {
    const result = await (await recognition).json()
    expect(result.transcript).toBeTruthy()
    console.log('Moonshine', result.transcript)
  }
  await expect(page.locator('textarea')).toHaveValue('Вода', { timeout: 15000 })
  await expect(page.getByRole('button', { name: 'Болка', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Прочитај на глас' }).first().click()
  await expect(page.locator('body')).toHaveAttribute('data-played', /drink\.wav$/, { timeout: 35000 })
  for (const clip of ['pain', 'silence', 'drink']) {
    await page.evaluate((name) => {
      document.body.dataset.clip = name
    }, clip)
    await page.getByRole('button', { name: 'Започни снимање говор' }).click()
    await expect(page.locator('textarea')).toHaveValue('')
    await page.waitForTimeout(1500)
    await page.getByRole('button', { name: 'Прекини снимање говор' }).click()
    if (clip === 'drink') {
      await expect(page.locator('textarea')).toHaveValue('Вода', { timeout: 15000 })
      await expect(page.getByText(/Те молам, повтори/)).toHaveCount(0)
    } else {
      await expect(page.getByText(/Те молам, повтори/)).toBeVisible({ timeout: 15000 })
      await expect(page.locator('textarea')).toHaveValue('')
      await expect(page.getByRole('button', { name: 'Прочитај на глас' }).first()).toBeDisabled()
    }
  }

  await nav(page, 'Обука на говор')
  await page.getByPlaceholder('На пр. Гладен сум').fill('Сакам вода')
  await page.getByRole('button', { name: 'Додај', exact: true }).click()
  await page.getByRole('button', { name: /Сакам вода.*0 \/ 3/ }).click()
  await page.evaluate(() => {
    document.body.dataset.clip = 'wantWater'
  })
  await page.getByText('Сними „Сакам вода“', { exact: true }).click()
  await page.waitForTimeout(1900)
  await page.getByText('Запри и зачувај снимка').click()
  await expect(page.getByText('Зачувани снимки за „Сакам вода“ (1)')).toBeVisible({ timeout: 15000 })
  await nav(page, 'Комуникација')
  for (const clip of ['wantWater', 'noWater']) {
    await page.evaluate((name) => {
      document.body.dataset.clip = name
    }, clip)
    await page.getByRole('button', { name: 'Започни снимање говор' }).click()
    await page.waitForTimeout(1900)
    await page.getByRole('button', { name: 'Прекини снимање говор' }).click()
    if (clip === 'wantWater') {
      await expect(page.locator('textarea')).toHaveValue('Сакам вода', { timeout: 15000 })
    } else {
      await expect(page.getByText(/Те молам, повтори/)).toBeVisible({ timeout: 15000 })
      await expect(page.locator('textarea')).toHaveValue('')
    }
  }
})

test('reopen a newer profile and use its recording after reload', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Главна навигација' })).toBeVisible()
  await page.evaluate(async () => {
    const audio = await (await fetch('/audio/drink.wav')).blob()
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('glas', 1)
      open.onsuccess = () => {
        const tx = open.result.transaction('personal', 'readwrite')
        tx.objectStore('personal').put(
          {
            profile: { name: 'Ана', id: 'test', createdAt: Date.now() },
            labels: [
              { id: 'drink', text: 'Вода' },
              { id: 'my', text: 'Моја фраза', custom: true },
            ],
            examples: [{ id: 'sample', labelId: 'drink', createdAt: Date.now(), audio }],
          },
          'profile',
        )
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      }
    })
  })
  for (let i = 0; i < 2; i++) {
    await page.reload()
    await nav(page, 'Мој профил')
    await expect(page.getByPlaceholder('Внеси име на профил')).toHaveValue('Ана')
    await expect(page.getByText('Моја фраза', { exact: true })).toBeVisible()
    await nav(page, 'Обука на говор')
    await page
      .getByRole('button', { name: /Вода.*1 \/ 3/ })
      .first()
      .click()
    await expect(page.getByText('Зачувани снимки за „Вода“ (1)')).toBeVisible()
  }

  await nav(page, 'Поставки')
  await page.getByText('Избриши ги сите локални податоци').click()
  await page.getByText('Потврди бришење').click()
  await expect(page.getByText('Податоците се ресетирани')).toBeVisible()
  await page.reload()
  await nav(page, 'Мој профил')
  await expect(page.getByPlaceholder('Внеси име на профил')).toHaveValue('')
  await expect(page.getByText('Моја фраза', { exact: true })).toHaveCount(0)
})

// The probes are separate, slower OmniVoice syntheses, not the enrollment audio.
test('recognize other takes of existing phrases after upgrading a saved browser profile', async ({
  page,
}) => {
  const { readFileSync } = await import('node:fs')
  const wav = (path: string) => 'data:audio/wav;base64,' + readFileSync(path).toString('base64')
  const saved = [
    ['doctor', 'Повикај лекар'],
    ['drink', 'Вода'],
    ['water', 'Сакам вода'],
    ['wantBread', 'Сакам леб'],
  ].map(([id, text]) => ({ id, text, audio: wav('tests/fixtures/audio/' + id + '.wav') }))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate((items) => {
    localStorage.setItem(
      'glas_phrases_v1',
      JSON.stringify(
        items.map(({ id, text }) => ({
          id,
          text,
          category: 'custom',
          isDefault: false,
          createdAt: new Date().toISOString(),
        })),
      ),
    )
    localStorage.setItem(
      'glas_samples_v1',
      JSON.stringify(
        items.map(({ id, audio }) => ({
          id,
          phraseId: id,
          durationMs: 1000,
          mimeType: 'audio/wav',
          audioDataUrl: audio,
          createdAt: new Date().toISOString(),
          fingerprint: { frames: [[1, 0]], peakEnergy: 0.1, activeDurationMs: 300 },
        })),
      ),
    )
  }, saved)
  let uploads = 0
  page.on('request', (r) => {
    if (r.url().endsWith('/api/recognize')) uploads++
  })
  await page.reload()
  await nav(page, 'Комуникација')
  expect(uploads).toBe(0)
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.glas_samples_v1).map((s: { audioDataUrl: string }) => s.audioDataUrl),
    ),
  ).toEqual(saved.map((i) => i.audio))
  for (const [key, label] of [
    ['doctor', 'Повикај лекар'],
    ['water', 'Сакам вода'],
  ]) {
    await page.evaluate((key) => {
      document.body.dataset.clip = key
    }, key)
    await page.evaluate(
      (audio) => {
        navigator.mediaDevices.getUserMedia = async () => {
          const ctx = new AudioContext()
          const target = ctx.createMediaStreamDestination()
          const source = ctx.createBufferSource()
          source.buffer = await ctx.decodeAudioData(await (await fetch(audio)).arrayBuffer())
          source.connect(target)
          source.start(ctx.currentTime + 0.2)
          setTimeout(() => ctx.close(), 4000)
          return target.stream
        }
      },
      wav('tests/fixtures/' + key + '-slow.wav'),
    )
    await page.getByRole('button', { name: 'Започни снимање говор' }).click()
    await page.getByRole('button', { name: 'Прекини снимање говор' }).waitFor()
    await page.waitForTimeout(1850)
    await page.getByRole('button', { name: 'Прекини снимање говор' }).click()
    await expect(page.locator('textarea')).toHaveValue(label, { timeout: 10000 })
  }
})

test('recognition uses LiteLLM while common phrases play locally', async ({ page }) => {
  test.setTimeout(60000)
  const { readFileSync } = await import('node:fs')
  const clip =
    'data:audio/wav;base64,' + readFileSync('tests/fixtures/audio/drink.wav').toString('base64')
  await page.addInitScript((audio) => {
    localStorage.setItem('glas_settings_v1', JSON.stringify({ useLiteLLM: false }))
    localStorage.setItem(
      'glas_samples_v1',
      JSON.stringify([
        {
          id: 'test',
          phraseId: 'phrase-voda',
          mimeType: 'audio/wav',
          createdAt: new Date().toISOString(),
          durationMs: 900,
          audioDataUrl: audio,
        },
      ]),
    )
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext()
      const out = ctx.createMediaStreamDestination()
      const source = ctx.createBufferSource()
      source.buffer = await ctx.decodeAudioData(await (await fetch(audio)).arrayBuffer())
      source.connect(out)
      source.start(ctx.currentTime + 0.2)
      setTimeout(() => ctx.close(), 4000)
      return out.stream
    }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener('playing', () => {
        document.body.dataset.played = this.src
      }, { once: true })
      return play.call(this)
    }
  }, clip)
  await page.goto('/')
  await nav(page, 'Поставки')
  const toggle = page.getByRole('switch', { name: 'VEZILKA LiteLLM' })
  await expect(toggle).toHaveCount(0)
  await nav(page, 'Комуникација')
  await page.getByRole('button', { name: 'Започни снимање говор' }).click()
  await page.waitForTimeout(1500)
  const stt = page.waitForResponse('**/api/recognize')
  await page.getByRole('button', { name: 'Прекини снимање говор' }).click()
  expect((await (await stt).json()).provider).toBe('vezilka')
  await expect(page.locator('textarea')).toHaveValue('Вода')
  let ttsCalls = 0
  page.on('request', (r) => {
    if (r.url().endsWith('/api/tts')) ttsCalls++
  })
  await page.getByRole('button', { name: 'Прочитај на глас' }).first().click()
  expect(ttsCalls).toBe(0)
  await expect(page.locator('body')).toHaveAttribute('data-played', /drink\.wav$/)
  await page.route('**/api/recognize', (route) => route.fulfill({ status: 502 }))
  await page.getByRole('button', { name: 'Започни снимање говор' }).click()
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Прекини снимање говор' }).click()
  await expect(page.getByText(/Препознавањето преку LiteLLM е недостапно/)).toBeVisible()
  await expect(page.locator('textarea')).toHaveValue('')
  await page.getByRole('button', { name: 'Вода', exact: true }).click()
  await page.getByRole('button', { name: 'Прочитај на глас' }).first().click()
  await expect(page.getByRole('button', { name: 'Пауза' })).toBeVisible()
  expect(ttsCalls).toBe(0)
})
