// Real dataset for KTRU 26.60.12.132-00000036
// «Система ультразвуковой визуализации универсальная, с питанием от сети» (206 characteristics)

export type SectionId = 'basic' | 'probes' | 'software' | 'storage' | 'accessories';

export type FieldControlType = 'single' | 'multi' | 'toggle';

export type FieldStatus = 'empty' | 'manual' | 'ai_draft' | 'conflict';

export interface KtruOption {
  value: string;
  label: string;
  onlyForConstructive?: ('Стационарный' | 'Лаптоп' | 'Планшет')[];
}

export interface KtruFieldDef {
  id: string;
  section: SectionId;
  probeId?: string; // if belongs to one of 16 probe slots
  name: string;
  hint?: string;
  required?: boolean;
  control: FieldControlType;
  unit?: string;
  options?: KtruOption[];
  dependsOnField?: string; // e.g., ecg_cable depends on ecg_port
}

export interface ProbeSlotDef {
  id: string;
  name: string;
  shortName: string;
  group: 'Конвексные' | 'Линейные' | 'Секторные фазированные' | 'Микроконвексные' | 'Чреспищеводные' | 'Дополнительные';
}

export const KTRU_META = {
  code: '26.60.12.132-00000036',
  okpd2: '26.60.12.132',
  nkmi: '260250',
  version: '12',
  shortTitle: 'Аппарат УЗИ универсальный (1 шт.)',
  fullTitle: 'Система ультразвуковой визуализации универсальная, с питанием от сети',
  totalCharacteristics: 206,
  requiredCount: 17,
};

// All 16 mandatory probe slots from KTRU 26.60.12.132-00000036
export const PROBE_SLOTS: ProbeSlotDef[] = [
  { id: 'convex_1', name: 'Датчик конвексный №1', shortName: 'Конвексный №1', group: 'Конвексные' },
  { id: 'convex_2', name: 'Датчик конвексный №2', shortName: 'Конвексный №2', group: 'Конвексные' },
  { id: 'linear_1', name: 'Датчик линейный №1', shortName: 'Линейный №1', group: 'Линейные' },
  { id: 'linear_2', name: 'Датчик линейный №2', shortName: 'Линейный №2', group: 'Линейные' },
  { id: 'linear_3', name: 'Датчик линейный №3', shortName: 'Линейный №3', group: 'Линейные' },
  { id: 'sector_1', name: 'Датчик секторный фазированный №1', shortName: 'Секторный фазированный №1', group: 'Секторные фазированные' },
  { id: 'sector_2', name: 'Датчик секторный фазированный №2', shortName: 'Секторный фазированный №2', group: 'Секторные фазированные' },
  { id: 'sector_3', name: 'Датчик секторный фазированный №3', shortName: 'Секторный фазированный №3', group: 'Секторные фазированные' },
  { id: 'microconvex_1', name: 'Датчик микроконвексный №1', shortName: 'Микроконвексный №1', group: 'Микроконвексные' },
  { id: 'microconvex_2', name: 'Датчик микроконвексный №2', shortName: 'Микроконвексный №2', group: 'Микроконвексные' },
  { id: 'tee_1', name: 'Датчик чреспищеводный №1', shortName: 'Чреспищеводный №1', group: 'Чреспищеводные' },
  { id: 'tee_2', name: 'Датчик чреспищеводный №2', shortName: 'Чреспищеводный №2', group: 'Чреспищеводные' },
  { id: 'extra_1', name: 'Датчик дополнительный №1', shortName: 'Дополнительный №1', group: 'Дополнительные' },
  { id: 'extra_2', name: 'Датчик дополнительный №2', shortName: 'Дополнительный №2', group: 'Дополнительные' },
  { id: 'extra_3', name: 'Датчик дополнительный №3', shortName: 'Дополнительный №3', group: 'Дополнительные' },
  { id: 'extra_4', name: 'Датчик дополнительный №4', shortName: 'Дополнительный №4', group: 'Дополнительные' },
];

export const BASE_FIELDS: KtruFieldDef[] = [
  // Section 1: Basic
  {
    id: 'constructive',
    section: 'basic',
    name: 'Конструктивное исполнение',
    hint: 'Влияет на доступные диагонали экрана и число портов для датчиков',
    required: true,
    control: 'single',
    options: [
      { value: 'Стационарный', label: 'Стационарный (без отделения базы)' },
      { value: 'Лаптоп', label: 'Лаптоп (с отделением базы)' },
      { value: 'Планшет', label: 'Планшет (с отделением базы)' },
    ],
  },
  {
    id: 'screen_diagonal',
    section: 'basic',
    name: 'Диагональ экрана, дюйм',
    hint: 'Варианты фильтруются автоматически под выбранное конструктивное исполнение',
    control: 'single',
    unit: 'дюйм',
    options: [
      { value: '≥ 10', label: '≥ 10 (планшет)', onlyForConstructive: ['Планшет'] },
      { value: '≥ 12', label: '≥ 12 (лаптоп)', onlyForConstructive: ['Лаптоп', 'Планшет'] },
      { value: '≥ 15', label: '≥ 15 дюймов', onlyForConstructive: ['Лаптоп', 'Стационарный'] },
      { value: '≥ 17', label: '≥ 17 дюймов', onlyForConstructive: ['Стационарный'] },
      { value: '≥ 19', label: '≥ 19 дюймов', onlyForConstructive: ['Стационарный'] },
      { value: '≥ 21', label: '≥ 21 дюйм', onlyForConstructive: ['Стационарный'] },
    ],
  },
  {
    id: 'ports_count',
    section: 'basic',
    name: 'Количество портов для подключения датчиков, шт',
    hint: 'Без учёта порта для карандашного датчика',
    control: 'single',
    unit: 'шт',
    options: [
      { value: '≥ 1', label: '≥ 1 шт' },
      { value: '≥ 2', label: '≥ 2 шт' },
      { value: '≥ 3', label: '≥ 3 шт' },
      { value: '≥ 4', label: '≥ 4 шт (стационарный)', onlyForConstructive: ['Стационарный'] },
    ],
  },
  {
    id: 'touch_panel',
    section: 'basic',
    name: 'Сенсорная панель управления',
    hint: 'Доступно для стационарного аппарата и лаптопа',
    control: 'toggle',
  },
  {
    id: 'ecg_port',
    section: 'basic',
    name: 'Порт ввода ЭКГ-сигнала',
    hint: 'Необходим для синхронизации кардиологических исследований с ЭКГ',
    control: 'toggle',
  },
  {
    id: 'ecg_cable',
    section: 'basic',
    name: 'Кабель ЭКГ и(или) кабель сопряжения с ЭКГ-сигналом',
    hint: 'Доступно только при включённом «Порте ввода ЭКГ-сигнала»',
    control: 'toggle',
    dependsOnField: 'ecg_port',
  },

  // Section 3: Software & Clinical modes
  {
    id: 'clinical_packages',
    section: 'software',
    name: 'Пакеты программ и расчётов',
    hint: 'Множественный выбор клинических областей (12 вариантов в КТРУ)',
    control: 'multi',
    options: [
      { value: 'Абдоминальные исследования', label: 'Абдоминальные исследования' },
      { value: 'Ангиология', label: 'Ангиология (сосуды)' },
      { value: 'Кардиология', label: 'Кардиология' },
      { value: 'Акушерство', label: 'Акушерство' },
      { value: 'Гинекология', label: 'Гинекология' },
      { value: 'Поверхностные органы', label: 'Поверхностные органы' },
      { value: 'Педиатрия', label: 'Педиатрия' },
      { value: 'Урология', label: 'Урология' },
      { value: 'Эндокринология', label: 'Эндокринология' },
      { value: 'Маммология', label: 'Маммология' },
    ],
  },
  {
    id: 'general_modes',
    section: 'software',
    name: 'Специализированные режимы для общих исследований',
    hint: 'Множественный выбор расчётов и визуализации',
    control: 'multi',
    options: [
      { value: 'Эластография', label: 'Эластография' },
      { value: 'Оценка стеатоза печени', label: 'Оценка стеатоза печени' },
      { value: 'TI-RADS / BI-RADS', label: 'Расчёты TI-RADS / BI-RADS' },
      { value: 'Улучшенная визуализация иглы', label: 'Улучшенная визуализация биопсийной иглы' },
    ],
  },
  {
    id: 'cardio_modes',
    section: 'software',
    name: 'Специализированные режимы для оценки сердца',
    hint: 'Множественный выбор для взрослых, детей и новорождённых',
    control: 'multi',
    options: [
      { value: 'ЭКГ-синхронизация', label: 'ЭКГ-синхронизация' },
      { value: 'Анатомический М-режим', label: 'Анатомический М-режим' },
      { value: 'Стресс-эхокардиография', label: 'Стресс-эхокардиография' },
      { value: 'Спекл-трекинг (Strain)', label: 'Спекл-трекинг (Strain)' },
    ],
  },
  {
    id: 'postprocessing',
    section: 'software',
    name: 'Изменение параметров визуализации (постпроцессинг) на замороженном изображении',
    control: 'toggle',
  },

  // Section 4: Storage & DICOM
  {
    id: 'dicom_worklist',
    section: 'storage',
    name: 'Функционал DICOM Worklist',
    hint: 'Интеграция с больничной МИС и PACS-архивом',
    control: 'toggle',
  },
  {
    id: 'archive_ssd',
    section: 'storage',
    name: 'Архивация изображений на встроенный жёсткий диск или SSD',
    control: 'toggle',
  },
  {
    id: 'archive_usb',
    section: 'storage',
    name: 'Архивация изображений на внешние носители через порт USB',
    control: 'toggle',
  },
  {
    id: 'service_functions',
    section: 'storage',
    name: 'Сервисные функции',
    hint: 'Множественный выбор встроенных сервисных возможностей',
    control: 'multi',
    options: [
      { value: 'Отчёты на русском языке', label: 'Отчёты на русском языке' },
      { value: 'Автооптимизация изображения', label: 'Автооптимизация изображения' },
      { value: 'Архив пациентов и кинопетля', label: 'Архив пациентов и кинопетля' },
      { value: 'Конфигуратор протоколов', label: 'Конфигуратор протоколов' },
    ],
  },

  // Section 5: Accessories & Ergonomics
  {
    id: 'printer',
    section: 'accessories',
    name: 'Принтер (термопринтер для печати эхограмм)',
    control: 'toggle',
  },
  {
    id: 'gel_warmer',
    section: 'accessories',
    name: 'Подогреватель геля',
    control: 'toggle',
  },
  {
    id: 'ups',
    section: 'accessories',
    name: 'Источник бесперебойного питания (ИБП)',
    control: 'toggle',
  },
  {
    id: 'foot_switch',
    section: 'accessories',
    name: 'Ножной переключатель',
    control: 'toggle',
  },
  {
    id: 'panel_adjust',
    section: 'accessories',
    name: 'Регулировка панели управления',
    control: 'multi',
    options: [
      { value: 'В вертикальной плоскости', label: 'В вертикальной плоскости' },
      { value: 'В горизонтальной плоскости', label: 'В горизонтальной плоскости' },
    ],
  },
];

// Generate real KTRU parameters for any enabled probe slot
export function getProbeFields(probeId: string): KtruFieldDef[] {
  if (probeId.startsWith('linear')) {
    return [
      {
        id: `${probeId}__aperture`,
        section: 'probes',
        probeId,
        name: 'Апертура (макс. размер сканирующей поверхности), мм',
        control: 'single',
        unit: 'мм',
        options: [
          { value: '≤ 27 мм', label: '≤ 27 мм' },
          { value: '27–46 мм', label: '27–46 мм' },
          { value: '≥ 46 мм', label: '≥ 46 мм' },
        ],
      },
      {
        id: `${probeId}__freq_min`,
        section: 'probes',
        probeId,
        name: 'Минимальная частота сканирования, Мегагерц',
        control: 'single',
        unit: 'МГц',
        options: [
          { value: '≤ 2 МГц', label: '≤ 2 МГц' },
          { value: '≤ 4 МГц', label: '≤ 4 МГц' },
          { value: '≤ 6 МГц', label: '≤ 6 МГц' },
          { value: '≤ 8 МГц', label: '≤ 8 МГц' },
        ],
      },
      {
        id: `${probeId}__freq_max`,
        section: 'probes',
        probeId,
        name: 'Максимальная частота сканирования, Мегагерц',
        control: 'single',
        unit: 'МГц',
        options: [
          { value: '≥ 9 МГц', label: '≥ 9 МГц' },
          { value: '≥ 12 МГц', label: '≥ 12 МГц' },
          { value: '≥ 16 МГц', label: '≥ 16 МГц' },
          { value: '≥ 19 МГц', label: '≥ 19 МГц' },
        ],
      },
      {
        id: `${probeId}__depth`,
        section: 'probes',
        probeId,
        name: 'Глубина сканирования, мм',
        control: 'single',
        unit: 'мм',
        options: [
          { value: '≥ 60 мм', label: '≥ 60 мм' },
          { value: '≥ 120 мм', label: '≥ 120 мм' },
          { value: '≥ 160 мм', label: '≥ 160 мм' },
        ],
      },
      {
        id: `${probeId}__biopsy`,
        section: 'probes',
        probeId,
        name: 'Биопсийная насадка (одноразовая или многоразовая)',
        control: 'toggle',
      },
    ];
  }

  if (probeId.startsWith('convex')) {
    return [
      {
        id: `${probeId}__depth`,
        section: 'probes',
        probeId,
        name: 'Глубина сканирования, мм',
        control: 'single',
        unit: 'мм',
        options: [
          { value: '≥ 180 мм', label: '≥ 180 мм' },
          { value: '≥ 240 мм', label: '≥ 240 мм' },
          { value: '≥ 300 мм', label: '≥ 300 мм' },
          { value: '≥ 360 мм', label: '≥ 360 мм' },
        ],
      },
      {
        id: `${probeId}__freq_min`,
        section: 'probes',
        probeId,
        name: 'Минимальная частота сканирования, МГц',
        control: 'single',
        unit: 'МГц',
        options: [
          { value: '≤ 1 МГц', label: '≤ 1 МГц' },
          { value: '≤ 2 МГц', label: '≤ 2 МГц' },
          { value: '≤ 3 МГц', label: '≤ 3 МГц' },
        ],
      },
      {
        id: `${probeId}__freq_max`,
        section: 'probes',
        probeId,
        name: 'Максимальная частота сканирования, МГц',
        control: 'single',
        unit: 'МГц',
        options: [
          { value: '≥ 5 МГц', label: '≥ 5 МГц' },
          { value: '≥ 6 МГц', label: '≥ 6 МГц' },
          { value: '≥ 8 МГц', label: '≥ 8 МГц' },
        ],
      },
      {
        id: `${probeId}__monocrystal`,
        section: 'probes',
        probeId,
        name: 'Монокристальная технология изготовления датчика',
        control: 'toggle',
      },
    ];
  }

  if (probeId.startsWith('sector')) {
    return [
      {
        id: `${probeId}__aperture`,
        section: 'probes',
        probeId,
        name: 'Апертура (макс. размер сканирующей поверхности), мм',
        control: 'single',
        unit: 'мм',
        options: [
          { value: '≤ 18 мм', label: '≤ 18 мм' },
          { value: '18–24 мм', label: '18–24 мм' },
          { value: '≥ 24 мм', label: '≥ 24 мм' },
        ],
      },
      {
        id: `${probeId}__depth`,
        section: 'probes',
        probeId,
        name: 'Глубина сканирования, мм',
        control: 'single',
        unit: 'мм',
        options: [
          { value: '≥ 120 мм', label: '≥ 120 мм' },
          { value: '≥ 150 мм', label: '≥ 150 мм' },
          { value: '≥ 300 мм', label: '≥ 300 мм' },
        ],
      },
      {
        id: `${probeId}__mode3d`,
        section: 'probes',
        probeId,
        name: 'Режим сканирования 3D',
        control: 'toggle',
      },
    ];
  }

  // Microconvex / TEE / Extra
  return [
    {
      id: `${probeId}__sterilization`,
      section: 'probes',
      probeId,
      name: 'Возможность стерилизации датчика',
      control: 'toggle',
    },
    {
      id: `${probeId}__multifreq`,
      section: 'probes',
      probeId,
      name: 'Мультичастотная технология датчика',
      control: 'toggle',
    },
  ];
}

export const DEMO_DOCTOR_REQUEST_TEXT = `Заявка отделения функциональной диагностики ГБУЗ «Городская больница № 4»
Предмет: универсальный УЗИ-аппарат (аналог Mindray DC-70 или эквивалент), 1 шт.

1. Стационарный аппарат на колёсной базе, экран не менее 21 дюйма, минимум 2 активных порта для датчиков.
2. Комплектация датчиками (3 шт.):
   2.1. Линейный датчик со средней апертурой ~38 мм, диапазон частот 3–12 МГц, глубина не менее 120 мм.
   2.2. Конвексный датчик для абдоминальных исследований, глубина от 300 мм, частота от 1 до 6 МГц.
   2.3. Секторный фазированный датчик (апертура 18–24 мм) с поддержкой 3D.
3. Пакеты расчётов: абдоминальные исследования и ангиология (сосуды).
4. Интеграция: DICOM Worklist, архивация на встроенный SSD и через USB.
4.2. Дополнительно: термопринтер для печати эхограмм, подогреватель геля и ИБП.`;
