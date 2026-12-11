import React, { useState } from 'react';
import {
  BASE_FIELDS,
  KTRU_META,
  PROBE_SLOTS,
  SectionId,
  getProbeFields,
} from '../data/ktruDataset';
import { Badge, Button, SegmentedTabs } from './Atoms';
import { IconArrowLeft, IconCheck } from './Icons';

export interface FieldValueState {
  value: string | string[] | boolean | null;
  status: 'empty' | 'manual' | 'ai_draft' | 'conflict';
  source?: string;
}

interface PreviewScreenProps {
  fields: Record<string, FieldValueState>;
  probes: Record<string, 'yes' | 'no' | null>;
  requiredFilled: number;
  unconfirmedAiCount: number;
  conflictsCount: number;
  onBack: () => void;
  onEditSection: (sec: SectionId) => void;
  onPublish: () => void;
  onDownload: () => void;
}

export const PreviewScreen: React.FC<PreviewScreenProps> = ({
  fields,
  probes,
  requiredFilled,
  unconfirmedAiCount,
  conflictsCount,
  onBack,
  onEditSection,
  onPublish,
  onDownload,
}) => {
  const [viewMode, setViewMode] = useState<'sections' | 'eis'>('sections');

  const isReady = requiredFilled === KTRU_META.requiredCount && conflictsCount === 0;

  const formatVal = (val: string | string[] | boolean | null | undefined): string => {
    if (val === true) return 'Да';
    if (Array.isArray(val)) return val.join(', ');
    if (typeof val === 'string' && val.length > 0) return val;
    return 'Не указано';
  };

  const activeProbes = PROBE_SLOTS.filter((p) => probes[p.id] === 'yes');
  const inactiveProbes = PROBE_SLOTS.filter((p) => probes[p.id] === 'no');

  const filledBaseBySection = (secs: SectionId[]) =>
    BASE_FIELDS.filter((f) => {
      if (!secs.includes(f.section)) return false;
      const st = fields[f.id];
      if (!st || st.value === null || st.value === false) return false;
      if (Array.isArray(st.value) && st.value.length === 0) return false;
      return true;
    });

  const basicRows = filledBaseBySection(['basic']);
  const otherRows = filledBaseBySection(['software', 'storage', 'accessories']);

  // Build flat EIS list of all filled characteristics (including all 17 mandatory)
  const flatEisRows: { name: string; value: string; required: boolean }[] = [];
  flatEisRows.push({
    name: 'Конструктивное исполнение',
    value: formatVal(fields.constructive?.value),
    required: true,
  });
  for (const p of PROBE_SLOTS) {
    flatEisRows.push({
      name: p.name,
      value: probes[p.id] === 'yes' ? 'Да' : probes[p.id] === 'no' ? 'Нет' : 'Не заполнено',
      required: true,
    });
  }
  for (const f of BASE_FIELDS) {
    if (f.id === 'constructive') continue;
    const st = fields[f.id];
    if (!st || st.value === null || st.value === false) continue;
    if (Array.isArray(st.value) && st.value.length === 0) continue;
    flatEisRows.push({ name: f.name, value: formatVal(st.value), required: false });
  }
  for (const p of activeProbes) {
    for (const pf of getProbeFields(p.id)) {
      const st = fields[pf.id];
      if (!st || st.value === null || st.value === false) continue;
      flatEisRows.push({
        name: `${pf.name} (${p.name} = Да)`,
        value: formatVal(st.value),
        required: false,
      });
    }
  }

  const hiddenEmptyCount = Math.max(0, KTRU_META.totalCharacteristics - flatEisRows.length);

  return (
    <div className="app-shell">
      <header className="wb-header">
        <div className="wb-header__left">
          <Button tone="secondary" size="s" icon={<IconArrowLeft size={16} />} onClick={onBack}>
            К редактированию
          </Button>
          <span className="code-pill t-mono">{KTRU_META.code}</span>
          <h1 className="t-h3">Предпросмотр итогового ТЗ (1 шт.)</h1>
        </div>
        <div className="wb-header__right">
          <Button tone="secondary" size="s" onClick={onDownload}>
            Скачать сводку (.txt)
          </Button>
          <Button
            tone="primary"
            size="s"
            icon={<IconCheck size={16} />}
            disabled={requiredFilled < KTRU_META.requiredCount}
            onClick={onPublish}
          >
            Сохранить и передать в извещение
          </Button>
        </div>
      </header>

      <main className="preview-body">
        <div className={`ready-banner ${isReady ? 'ready-banner--ok' : 'ready-banner--warn'}`}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 className="t-h3" style={{ color: isReady ? 'var(--text-success)' : 'var(--text-warning)' }}>
              {isReady
                ? 'Готово к передаче в ЕИС и цифровой контракт'
                : 'Перед передачей в ЕИС проверьте оставшиеся пункты'}
            </h2>
            <span className="t-body-s" style={{ color: 'var(--text-primary)' }}>
              {requiredFilled} из {KTRU_META.requiredCount} обязательных закрыты, {unconfirmedAiCount} неподтверждённых ИИ-полей, в ТЗ войдёт {flatEisRows.length} характеристик ({hiddenEmptyCount} пустых скрыты)
            </span>
          </div>
          <div style={{ width: 340 }}>
            <SegmentedTabs
              value={viewMode}
              onChange={setViewMode}
              options={[
                { id: 'sections', label: 'По разделам' },
                { id: 'eis', label: 'Плоский вид ЕИС' },
              ]}
            />
          </div>
        </div>

        {viewMode === 'sections' ? (
          <div className="summary-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <section className="section-card">
                <div className="section-card__head">
                  <h3 className="t-h3">1. Базовая конфигурация</h3>
                  <Button tone="ghost" size="s" onClick={() => onEditSection('basic')}>
                    Изменить
                  </Button>
                </div>
                {basicRows.length === 0 ? (
                  <div className="summary-row">
                    <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>
                      Базовые характеристики пока не заполнены
                    </span>
                  </div>
                ) : (
                  basicRows.map((f) => (
                    <div key={f.id} className="summary-row">
                      <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>{f.name}</span>
                      <div className="summary-row__right">
                        {f.required && <Badge tone="required">Обяз.</Badge>}
                        <span className="t-body-s-med">{formatVal(fields[f.id]?.value)}</span>
                      </div>
                    </div>
                  ))
                )}
              </section>

              <section className="section-card">
                <div className="section-card__head">
                  <h3 className="t-h3">3–5. ПО, DICOM и комплектация</h3>
                  <Button tone="ghost" size="s" onClick={() => onEditSection('software')}>
                    Изменить
                  </Button>
                </div>
                {otherRows.length === 0 ? (
                  <div className="summary-row">
                    <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>
                      Дополнительные опции не выбраны
                    </span>
                  </div>
                ) : (
                  otherRows.map((f) => (
                    <div key={f.id} className="summary-row">
                      <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>{f.name}</span>
                      <div className="summary-row__right">
                        <span className="t-body-s-med">{formatVal(fields[f.id]?.value)}</span>
                      </div>
                    </div>
                  ))
                )}
              </section>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <section className="section-card">
                <div className="section-card__head">
                  <h3 className="t-h3">2. Выбранные датчики ({activeProbes.length} шт., «Да»)</h3>
                  <Button tone="ghost" size="s" onClick={() => onEditSection('probes')}>
                    Изменить
                  </Button>
                </div>
                {activeProbes.length === 0 ? (
                  <div className="summary-row">
                    <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>
                      Датчики пока не выбраны
                    </span>
                  </div>
                ) : (
                  activeProbes.map((p) => {
                    const pSummary = getProbeFields(p.id)
                      .map((pf) => {
                        const v = fields[pf.id]?.value;
                        if (v === true) return pf.name;
                        if (typeof v === 'string' && v) return v;
                        return null;
                      })
                      .filter(Boolean)
                      .join(', ');
                    return (
                      <div key={p.id} className="summary-row">
                        <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>{p.name}</span>
                        <div className="summary-row__right">
                          <Badge tone="required">Обяз.</Badge>
                          <span className="t-body-s-med">{pSummary || 'Да (базовый)'}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </section>

              <section className="section-card">
                <div className="section-card__head">
                  <h3 className="t-h3">Неиспользуемые слоты датчиков ({inactiveProbes.length} шт., «Нет»)</h3>
                  <Button tone="ghost" size="s" onClick={() => onEditSection('probes')}>
                    Изменить
                  </Button>
                </div>
                {inactiveProbes.length === 0 ? (
                  <div className="summary-row">
                    <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>
                      Незаполненные слоты нужно закрыть значением «Нет»
                    </span>
                  </div>
                ) : (
                  <div className="summary-row">
                    <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>
                      {inactiveProbes.map((p) => p.shortName).join(', ')}
                    </span>
                    <div className="summary-row__right">
                      <Badge tone="required">Обяз.</Badge>
                      <span className="t-body-s-med">Нет</span>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        ) : (
          <section className="section-card">
            <div className="section-card__head">
              <h3 className="t-h3">Плоский список характеристик для ЕИС ({flatEisRows.length} из {KTRU_META.totalCharacteristics})</h3>
              <span className="t-mono" style={{ color: 'var(--text-tertiary)' }}>
                {hiddenEmptyCount} необязательных не включены в ТЗ
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {flatEisRows.map((row, idx) => (
                <div key={`${row.name}-${idx}`} className="summary-row">
                  <span className="t-body-s" style={{ color: 'var(--text-primary)' }}>
                    <span className="t-mono" style={{ color: 'var(--text-tertiary)', marginRight: 8 }}>
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {row.name}
                  </span>
                  <div className="summary-row__right">
                    {row.required && <Badge tone="required">Обязательная</Badge>}
                    <span className="t-body-s-med">{row.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
