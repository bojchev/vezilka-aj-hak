import type { Phrase } from '../types';

export const MIN_SAMPLES_PER_PHRASE = 3;

export const DEFAULT_TRAINING_PHRASES: Omit<Phrase, 'createdAt'>[] = [
  {
    id: 'phrase-voda',
    text: 'Вода',
    category: 'essential',
    isDefault: true,
  },
  {
    id: 'phrase-pomosh',
    text: 'Помош',
    category: 'essential',
    isDefault: true,
  },
  {
    id: 'phrase-bolka',
    text: 'Болка',
    category: 'essential',
    isDefault: true,
  },
  {
    id: 'phrase-povikaj-lekar',
    text: 'Повикај лекар',
    category: 'essential',
    isDefault: true,
  },
  {
    id: 'phrase-da',
    text: 'Да',
    category: 'essential',
    isDefault: true,
  },
  {
    id: 'phrase-ne',
    text: 'Не',
    category: 'essential',
    isDefault: true,
  },
];

export interface EmergencyPhraseItem {
  id: string;
  text: string;
  description: string;
  priority: 'critical' | 'urgent';
}

export const EMERGENCY_PHRASES: EmergencyPhraseItem[] = [
  {
    id: 'emg-pomosh',
    text: 'ПОМОШ!',
    description: 'Итно барање помош од лицата во близина',
    priority: 'critical',
  },
  {
    id: 'emg-bolka',
    text: 'ИМАМ БОЛКА',
    description: 'Пријавување силна или ненадејна болка',
    priority: 'critical',
  },
  {
    id: 'emg-voda',
    text: 'САКАМ ВОДА',
    description: 'Барање вода за пиење',
    priority: 'urgent',
  },
  {
    id: 'emg-lekar',
    text: 'ПОВИКАЈ ЛЕКАР',
    description: 'Итен повик за медицинска помош',
    priority: 'critical',
  },
  {
    id: 'emg-losho',
    text: 'НЕ СЕ ЧУВСТВУВАМ ДОБРО',
    description: 'Информација за влошена општа состојба',
    priority: 'urgent',
  },
  {
    id: 'emg-treba-pomosh',
    text: 'МИ ТРЕБА ПОМОШ',
    description: 'Потребна асистенција при движење или комуникација',
    priority: 'urgent',
  },
];
