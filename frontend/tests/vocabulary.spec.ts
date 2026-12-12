import { test, expect } from '@playwright/test'
import {
  matchAgainstPersonalizedProfile as match,
  registeredPhrases,
} from '../src/services/acousticMatcher'
import type { AcousticFingerprint, AudioSample, Phrase } from '../src/types'

const water: Phrase = {
  id: 'water',
  text: 'Сакам вода',
  createdAt: '',
  category: 'custom',
  isDefault: false,
}
const other: Phrase = {
  id: 'pain',
  text: 'Болка',
  createdAt: '',
  category: 'essential',
  isDefault: true,
}
const phrases = [water, other]
const query: AcousticFingerprint = {
  activeDurationMs: 750,
  peakEnergy: 0.13,
  frames: [
    [1, 0],
    [0.8, 0.2],
    [1, 0],
  ],
}
const sample: AudioSample = {
  id: 'clip',
  phraseId: water.id,
  fingerprint: query,
  mimeType: 'audio/wav',
  audioDataUrl: '',
  createdAt: '',
  durationMs: 760,
  asrTranscript: 'сака ода',
}

test('only enrolled phrases with usable recordings can be returned', () => {
  const transcript = 'Сакам вода.'
  expect(match(query, phrases, [], { transcript })).toBeNull()
  expect(match(query, [other], [sample], { transcript })).toBeNull()
  expect(
    registeredPhrases(phrases, [sample, { ...sample, phraseId: other.id, fingerprint: undefined }]),
  ).toEqual([water])
  expect(match(query, phrases, [sample], { transcript: 'Болка' })).toBeNull()
})

test('recognition returns the saved whole phrase, including for learned pronunciation', () => {
  for (const transcript of ['САКАМ  вода!', 'Сака ода.']) {
    expect(match(query, phrases, [sample], { transcript })).toEqual(water)
  }
  for (const transcript of ['Вода', 'Не сакам вода.', 'Сакам водка', 'Друго', '', null]) {
    expect(match(query, phrases, [sample], { transcript })).toBeNull()
  }
})

test('silence, unrelated sounds and competing labels require a retry, including offline', () => {
  expect(match(query, phrases, [sample])).toEqual(water)
  const transcript = water.text
  expect(match(query, phrases, [sample], { transcript, speech_detected: false })).toBeNull()
  for (const response of [null, { transcript }]) {
    for (const patch of [
      { frames: [] },
      { peakEnergy: 0 },
      { activeDurationMs: 50 },
      { frames: [[0, 1]] },
    ]) {
      expect(match({ ...query, ...patch }, phrases, [sample], response)).toBeNull()
    }
    const duplicate = { ...sample, id: 'another' }
    expect(match(query, phrases, [sample, duplicate], response)).toEqual(water)
    expect(match(query, phrases, [sample, { ...duplicate, phraseId: other.id }], response)).toBeNull()
  }
})

test('a registered word survives a repeated transcription, without dropping negation', () => {
  const single = { ...water, text: 'Помош' }
  const response = { confidence: 0.91, transcript: 'Помош помош. Помош.' }
  expect(match(query, [single], [sample], response)).toEqual(single)
  expect(match(query, [single], [sample], { ...response, transcript: 'Повикај помош' })).toBeNull()
  expect(match(query, phrases, [sample], { confidence: 0.45, transcript: 'Не сакам вода.' })).toBeNull()
  expect(match(query, phrases, [sample], { speech_detected: true, transcript: null })).toEqual(water)
})

test('allow a missing sound or substitution with acoustic support, but preserve meaning', () => {
  const slower = { ...query, activeDurationMs: 2100 }
  expect(match(slower, phrases, [sample], { transcript: water.text })).toEqual(water)
  for (const transcript of ['Сакам ода', 'Сакан вода', 'Сака вода']) {
    expect(match(query, phrases, [sample], { transcript })).toEqual(water)
  }
  for (const transcript of ['Не сакам вода', 'Сакам', 'Сакам вода и леб', 'Сакам леб']) {
    expect(match(query, phrases, [sample], { transcript })).toBeNull()
  }
  const unrelated = { ...query, frames: [[0, 1]] }
  expect(match(unrelated, phrases, [sample], { transcript: 'Сакам ода' })).toBeNull()
})
