import React, { useEffect, useMemo, useState } from 'react';
import {
  BASE_FIELDS,
  DEMO_DOCTOR_REQUEST_TEXT,
  KTRU_META,
  KtruFieldDef,
  PROBE_SLOTS,
  SectionId,
  getProbeFields,
} from './data/ktruDataset';
import { Badge, Button, Chip, ProgressPill, SegmentedTabs, Toggle } from './components/Atoms';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconPlus,
  IconSearch,
  IconSparkles,
  IconUpload,
} from './components/Icons';
import { FieldValueState, PreviewScreen } from './components/PreviewScreen';

type SliceFilter = 'all' | 'required' | 'ai' | 'attention';

interface PendingDiff {
  userPrompt: string;
  changes: {
    fieldId: string;
    fieldName: string;
    before: string;
    after: string;
    nextValue: string | string[] | boolean;
  }[];
}

export const App: React.FC = () => {
  const [screen, setScreen] = useState<'workbench' | 'preview'>('workbench');
  const [activeSection, setActiveSection] = useState<SectionId>('basic');
  const [sliceFilter, setSliceFilter] = useState<SliceFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [rightTab, setRightTab] = useState<'audit' | 'ai'>('ai');

  // Form state
  const [fields, setFields] = useState<Record<string, FieldValueState>>({});
  const [probes, setProbes] = useState<Record<string, 'yes' | 'no' | null>>(() =>
    Object.fromEntries(PROBE_SLOTS.map((p) => [p.id, null]))
  );

  // AI & UI state
  const [importedDocName, setImportedDocName] = useState<string | null>(null);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteText, setPasteText] = useState(DEMO_DOCTOR_REQUEST_TEXT);
  const [showPublishedModal, setShowPublishedModal] = useState(false);
  const [showAddProbe, setShowAddProbe] = useState(false);
  const [showRemainingProbes, setShowRemainingProbes] = useState(false);
  const [validationTriggered, setValidationTriggered] = useState(false);
  const [dismissedAuditIds, setDismissedAuditIds] = useState<string[]>([]);
  const [aiInput, setAiInput] = useState('');
  const [pendingDiff, setPendingDiff] = useState<PendingDiff | null>(null);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [flashedFieldId, setFlashedFieldId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  };

  // Derived counters
  const activeProbes = useMemo(
    () => PROBE_SLOTS.filter((p) => probes[p.id] === 'yes'),
    [probes]
  );
  const inactiveProbes = useMemo(
    () => PROBE_SLOTS.filter((p) => probes[p.id] === 'no'),
    [probes]
  );
  const unsetProbes = useMemo(
    () => PROBE_SLOTS.filter((p) => probes[p.id] === null),
    [probes]
  );

  const requiredProbesFilled = activeProbes.length + inactiveProbes.length;
  const constructiveFilled = Boolean(fields.constructive?.value);
  const requiredFilled = (constructiveFilled ? 1 : 0) + requiredProbesFilled;
  const hasBlockingErrors = validationTriggered && requiredFilled < KTRU_META.requiredCount;

  const allFieldStates = Object.values(fields);
  const aiDraftCount = allFieldStates.filter((f) => f.status === 'ai_draft').length;
  const conflictCount = allFieldStates.filter((f) => f.status === 'conflict').length;

  const constructiveValue = (fields.constructive?.value as 'Стационарный' | 'Лаптоп' | 'Планшет' | undefined) || null;
  const ecgPortOn = fields.ecg_port?.value === true;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [screen]);

  // Dynamic audit issues
  const auditIssues = useMemo(() => {
    const list: {
      id: string;
      severity: 'error' | 'warning' | 'ai';
      badge: string;
      title: string;
      description: string;
      fixLabel?: string;
      onFix?: () => void;
      onJump?: () => void;
    }[] = [];

    if (validationTriggered && !constructiveFilled) {
      list.push({
        id: 'req_constructive',
        severity: 'error',
        badge: 'Ошибка КТРУ',
        title: 'Не выбрано конструктивное исполнение',
        description: 'Обязательная характеристика КТРУ. Без неё ЕИС не позволит опубликовать извещение.',
        fixLabel: 'Перейти к полю',
        onJump: () => jumpToField('basic', 'constructive'),
      });
    }

    if (validationTriggered && unsetProbes.length > 0) {
      list.push({
        id: 'req_probes',
        severity: 'error',
        badge: 'Ошибка КТРУ',
        title: `Не закрыты ${unsetProbes.length} слотов датчиков`,
        description: 'По правилам КТРУ нужно указать «Да» или «Нет» для каждого из 16 обязательных датчиков.',
        fixLabel: `Проставить «Нет» (${unsetProbes.length})`,
        onFix: () => {
          setProbes((prev) => {
            const next = { ...prev };
            for (const p of PROBE_SLOTS) if (next[p.id] === null) next[p.id] = 'no';
            return next;
          });
          showToast('Для всех невыбранных датчиков зафиксировано «Нет»');
        },
      });
    }

    // Conflict: 3+ probes on <= 2 ports
    const portsVal = fields.ports_count?.value;
    if (
      activeProbes.length >= 3 &&
      (portsVal === '≥ 1' || portsVal === '≥ 2') &&
      !dismissedAuditIds.includes('ports_conflict')
    ) {
      list.push({
        id: 'ports_conflict',
        severity: 'warning',
        badge: 'Конфликт',
        title: `Конфликт: ${activeProbes.length} датчика на ${portsVal} порта`,
        description: 'Врачу придётся перетыкать датчики во время приёма. Рекомендуем увеличить порты до ≥ 3 шт.',
        fixLabel: 'Исправить на ≥ 3',
        onFix: () => {
          setFieldValue('ports_count', '≥ 3', 'manual');
          showToast('Количество портов обновлено на ≥ 3 шт');
        },
      });
    }

    // Conflict field: linear_1 min freq
    if (fields.linear_1__freq_min?.status === 'conflict') {
      list.push({
        id: 'linear_freq_conflict',
        severity: 'warning',
        badge: 'Уточнить вручную',
        title: 'Спорная частота у линейного датчика №1',
        description: 'В заявке врача указано 3 МГц, но в КТРУ доступны только ≤ 2 МГц или ≤ 4 МГц.',
        fixLabel: 'Перейти к полю',
        onJump: () => jumpToField('probes', 'linear_1__freq_min'),
      });
    }

    // Missed printer from doctor's request
    if (importedDocName && fields.printer?.value !== true && !dismissedAuditIds.includes('missed_printer')) {
      list.push({
        id: 'missed_printer',
        severity: 'ai',
        badge: 'Пропуск из заявки',
        title: 'В заявке врача указан принтер',
        description: 'В п. 4.2 заявки упомянут термопринтер, но в разделе «Комплектация» он сейчас не выбран.',
        fixLabel: 'Включить принтер',
        onFix: () => {
          setFieldValue('printer', true, 'manual');
          showToast('Термопринтер добавлен в раздел «Комплектация»');
        },
      });
    }

    // Legal guard PP RF 145 / 1875 (brand Mindray skipped)
    if (importedDocName && !dismissedAuditIds.includes('pp1875_brand')) {
      list.push({
        id: 'pp1875_brand',
        severity: 'ai',
        badge: 'Защита, ПП РФ № 1875',
        title: 'Защита по ПП РФ № 145 / 1875',
        description:
          'Упоминание бренда «Mindray» из заявки пропущено автоматически: для поз. 314 доп. характеристики сверх КТРУ запрещены.',
      });
    }

    return list;
  }, [validationTriggered, constructiveFilled, unsetProbes, activeProbes, fields, importedDocName, dismissedAuditIds]);

  const attentionTotal = conflictCount + auditIssues.filter((i) => i.severity === 'error' || i.severity === 'warning').length;

  function setFieldValue(id: string, value: string | string[] | boolean | null, status: FieldValueState['status'] = 'manual', source?: string) {
    setFields((prev) => {
      const next = { ...prev, [id]: { value, status, source } };
      // Smart dependency: changing constructive resets incompatible screen diagonal / ports
      if (id === 'constructive' && typeof value === 'string') {
        const curDiag = prev.screen_diagonal?.value as string | undefined;
        const diagDef = BASE_FIELDS.find((f) => f.id === 'screen_diagonal');
        const diagOpt = diagDef?.options?.find((o) => o.value === curDiag);
        if (diagOpt?.onlyForConstructive && !diagOpt.onlyForConstructive.includes(value as any)) {
          delete next.screen_diagonal;
          showToast('Диагональ экрана сброшена из-за смены конструктива');
        }
        if (value !== 'Стационарный' && prev.ports_count?.value === '≥ 4') {
          delete next.ports_count;
        }
        if (value === 'Планшет' && prev.touch_panel?.value === true) {
          next.touch_panel = { value: false, status: 'empty' };
        }
      }
      // Smart dependency: turning off ECG port disables & clears ECG cable
      if (id === 'ecg_port' && value === false && prev.ecg_cable?.value === true) {
        next.ecg_cable = { value: false, status: 'empty' };
      }
      return next;
    });
  }

  function jumpToField(section: SectionId, fieldId: string) {
    setActiveSection(section);
    setSliceFilter('all');
    setSearchQuery('');
    setFlashedFieldId(fieldId);
    window.setTimeout(() => {
      const el = document.getElementById(`field-${fieldId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    window.setTimeout(() => setFlashedFieldId(null), 2000);
  }

  // Simulate AI parsing of doctor's request (Human-in-the-loop)
  function runAiDoctorImport(docLabel: string) {
    setImportedDocName(docLabel);
    setDismissedAuditIds([]);
    setPendingDiff(null);
    setAiAnswer(null);

    const nextProbes: Record<string, 'yes' | 'no' | null> = {};
    for (const p of PROBE_SLOTS) {
      nextProbes[p.id] = p.id === 'convex_1' || p.id === 'linear_1' || p.id === 'sector_1' ? 'yes' : 'no';
    }
    setProbes(nextProbes);

    setFields({
      constructive: { value: 'Стационарный', status: 'ai_draft', source: 'Заявка врача, п. 1: «Стационарный аппарат на колёсной базе»' },
      screen_diagonal: { value: '≥ 21', status: 'ai_draft', source: 'Заявка врача, п. 1: «экран не менее 21 дюйма»' },
      ports_count: { value: '≥ 2', status: 'ai_draft', source: 'Заявка врача, п. 1: «минимум 2 активных порта»' },
      linear_1__aperture: { value: '27–46 мм', status: 'ai_draft', source: 'Заявка врача, п. 2.1: «линейный датчик со средней апертурой ~38 мм»' },
      linear_1__freq_min: {
        value: null,
        status: 'conflict',
        source: 'В заявке указано 3 МГц, но в КТРУ доступны только диапазоны ≤ 2 МГц или ≤ 4 МГц. Выберите точный вариант:',
      },
      linear_1__freq_max: { value: '≥ 12 МГц', status: 'manual' },
      linear_1__depth: { value: '≥ 120 мм', status: 'ai_draft', source: 'Заявка врача, п. 2.1: «глубина не менее 120 мм»' },
      convex_1__depth: { value: '≥ 300 мм', status: 'ai_draft', source: 'Заявка врача, п. 2.2: «глубина от 300 мм»' },
      convex_1__freq_min: { value: '≤ 1 МГц', status: 'ai_draft', source: 'Заявка врача, п. 2.2: «частота от 1 до 6 МГц»' },
      convex_1__freq_max: { value: '≥ 6 МГц', status: 'ai_draft', source: 'Заявка врача, п. 2.2: «частота от 1 до 6 МГц»' },
      sector_1__aperture: { value: '18–24 мм', status: 'ai_draft', source: 'Заявка врача, п. 2.3: «апертура 18–24 мм»' },
      sector_1__mode3d: { value: true, status: 'ai_draft', source: 'Заявка врача, п. 2.3: «с поддержкой 3D»' },
      clinical_packages: { value: ['Абдоминальные исследования', 'Ангиология'], status: 'ai_draft', source: 'Заявка врача, п. 3: «абдоминальные и ангиология»' },
      dicom_worklist: { value: true, status: 'manual' },
      archive_ssd: { value: true, status: 'manual' },
      archive_usb: { value: true, status: 'manual' },
      gel_warmer: { value: true, status: 'manual' },
      ups: { value: true, status: 'manual' },
    });

    setActiveSection('probes');
    setRightTab('audit');
    setShowPasteModal(false);
    showToast('ИИ разобрал заявку: 11 полей предложено, 1 спорное требует выбора');
  }

  function confirmAllAiDrafts() {
    setFields((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(next)) {
        if (v.status === 'ai_draft') next[k] = { ...v, status: 'manual' };
      }
      return next;
    });
    showToast('Все предложения ИИ подтверждены');
  }

  function resetDraft() {
    setFields({});
    setProbes(Object.fromEntries(PROBE_SLOTS.map((p) => [p.id, null])));
    setImportedDocName(null);
    setPendingDiff(null);
    setValidationTriggered(false);
    setDismissedAuditIds([]);
    setActiveSection('basic');
    setRightTab('ai');
    showToast('Черновик сброшен');
  }

  // Handle AI assistant commands with explicit diff preview
  function triggerAiCommand(rawText: string) {
    const q = rawText.trim();
    if (!q) return;
    setAiInput('');
    setRightTab('ai');
    const lower = q.toLowerCase();

    if (lower.includes('1875') || lower.includes('ограничен')) {
      setPendingDiff(null);
      setAiAnswer(
        'Код ОКПД2 26.60.12.132 (УЗИ-аппараты) входит в поз. 314 Приложения № 2 к ПП РФ № 1875. По пп. «а» п. 5 Правил КТРУ (ПП РФ № 145) действует жёсткий запрет на добавление дополнительных характеристик сверх каталога, даже с обоснованием.'
      );
      return;
    }

    if (lower.includes('нет') && lower.includes('датчик')) {
      const unset = PROBE_SLOTS.filter((p) => probes[p.id] === null);
      if (unset.length === 0) {
        setPendingDiff(null);
        setAiAnswer('Все 16 обязательных слотов датчиков уже закрыты.');
        return;
      }
      setProbes((prev) => {
        const next = { ...prev };
        for (const p of unset) next[p.id] = 'no';
        return next;
      });
      setAiAnswer(`Зафиксировал «Нет» для ${unset.length} невыбранных слотов датчиков. Обязательные поля закрыты.`);
      showToast(`Проставлено «Нет» для ${unset.length} датчиков`);
      return;
    }

    if (lower.includes('поликлиник') || (lower.includes('базов') && !lower.includes('кардио') && !lower.includes('экг'))) {
      runAiDoctorImport('Пресет: Базовый УЗИ для поликлиники');
      return;
    }

    // Default / Cardio + ECG diff preview (matches Screen 3 in Figma!)
    setAiAnswer(null);
    const curPkgs = (fields.clinical_packages?.value as string[] | undefined) || [];
    const nextPkgs = curPkgs.includes('Кардиология') ? curPkgs : [...curPkgs, 'Кардиология'];
    setActiveSection('basic');
    setPendingDiff({
      userPrompt: q,
      changes: [
        {
          fieldId: 'clinical_packages',
          fieldName: 'Пакеты программ и расчётов',
          before: curPkgs.length ? curPkgs.join(', ') : 'Не выбрано',
          after: '+ Кардиология',
          nextValue: nextPkgs,
        },
        {
          fieldId: 'ecg_port',
          fieldName: 'Порт ввода ЭКГ-сигнала',
          before: fields.ecg_port?.value ? 'Да' : 'Не указано',
          after: 'Да',
          nextValue: true,
        },
        {
          fieldId: 'ecg_cable',
          fieldName: 'Кабель ЭКГ (зависимое поле)',
          before: ecgPortOn ? 'Не указано' : 'Заблокировано',
          after: 'Да',
          nextValue: true,
        },
      ],
    });
  }

  function applyPendingDiff() {
    if (!pendingDiff) return;
    setFields((prev) => {
      const next = { ...prev };
      for (const ch of pendingDiff.changes) {
        next[ch.fieldId] = { value: ch.nextValue, status: 'manual' };
      }
      return next;
    });
    setPendingDiff(null);
    showToast('Изменения ИИ применены к форме');
  }

  function handleSaveClick() {
    setValidationTriggered(true);
    if (requiredFilled < KTRU_META.requiredCount) {
      setRightTab('audit');
      showToast(`Заполните оставшиеся обязательные поля (${requiredFilled}/${KTRU_META.requiredCount})`);
      return;
    }
    setScreen('preview');
  }

  function handleDownloadSummary() {
    const lines = [
      `ТЕХНИЧЕСКОЕ ЗАДАНИЕ ПО КТРУ ${KTRU_META.code}`,
      `${KTRU_META.fullTitle} (1 шт., НКМИ ${KTRU_META.nkmi})`,
      '',
      'ОБЯЗАТЕЛЬНЫЕ ХАРАКТЕРИСТИКИ (17/17):',
      `- Конструктивное исполнение: ${fields.constructive?.value || 'Не указано'}`,
      ...PROBE_SLOTS.map((p) => `- ${p.name}: ${probes[p.id] === 'yes' ? 'Да' : probes[p.id] === 'no' ? 'Нет' : 'Не указано'}`),
      '',
      'ДОПОЛНИТЕЛЬНЫЕ ХАРАКТЕРИСТИКИ ИЗ КТРУ:',
      ...BASE_FIELDS.filter((f) => f.id !== 'constructive' && fields[f.id]?.value)
        .map((f) => `- ${f.name}: ${fields[f.id].value === true ? 'Да' : Array.isArray(fields[f.id].value) ? (fields[f.id].value as string[]).join(', ') : fields[f.id].value}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KTRU_${KTRU_META.code}_TZ.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Файл ТЗ скачан');
  }

  // Section filled counts for Sidebar (strict X/Y format)
  const countSectionFilled = (sec: SectionId) => {
    const list = BASE_FIELDS.filter((f) => f.section === sec);
    const filled = list.filter((f) => {
      const v = fields[f.id]?.value;
      if (v === true) return true;
      if (Array.isArray(v)) return v.length > 0;
      return typeof v === 'string' && v.length > 0;
    }).length;
    return `${filled}/${list.length}`;
  };

  // Search & Slice filtering helper
  const matchesFilters = (f: KtruFieldDef) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!f.name.toLowerCase().includes(q) && !(f.hint || '').toLowerCase().includes(q)) return false;
    }
    const st = fields[f.id];
    if (sliceFilter === 'required') return Boolean(f.required);
    if (sliceFilter === 'ai') return st?.status === 'ai_draft';
    if (sliceFilter === 'attention') return st?.status === 'conflict' || (validationTriggered && f.required && !st?.value);
    return true;
  };

  // Render a single KTRU Field Row
  const renderFieldRow = (f: KtruFieldDef, inProbeCard = false) => {
    const st = fields[f.id] || { value: null, status: 'empty' as const };
    const isError = validationTriggered && f.required && !st.value;
    const rowStatus = isError ? 'error' : st.status === 'ai_draft' ? 'ai_draft' : st.status === 'conflict' ? 'conflict' : 'default';
    const isColoredRow = rowStatus !== 'default';
    const isTabletTouchBlocked = f.id === 'touch_panel' && constructiveValue === 'Планшет';
    const isDependentDisabled = Boolean(f.dependsOnField && fields[f.dependsOnField]?.value !== true) || isTabletTouchBlocked;
    const isPendingAiPreview = Boolean(pendingDiff?.changes.some((c) => c.fieldId === f.id));

    return (
      <div
        key={f.id}
        id={`field-${f.id}`}
        className={`ktru-row ktru-row--${isPendingAiPreview ? 'ai_draft' : rowStatus} ${flashedFieldId === f.id ? 'ktru-row--flash' : ''}`}
        style={inProbeCard && rowStatus === 'default' && !isPendingAiPreview ? { background: 'var(--bg-surface)' } : undefined}
      >
        {isPendingAiPreview && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <Badge tone="ai" onWhite icon={<IconSparkles size={14} />}>
              Превью ИИ, ещё не применено
            </Badge>
            <span className="t-caption" style={{ color: 'var(--text-ai)' }}>
              Применится после нажатия справа
            </span>
          </div>
        )}

        <div className="ktru-row__head">
          <span className="t-body-m-med">{f.name}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isError ? (
              <Badge tone="danger" onWhite>Не заполнено</Badge>
            ) : st.status === 'ai_draft' ? (
              <Badge tone="ai" onWhite>Предложено ИИ</Badge>
            ) : st.status === 'conflict' ? (
              <Badge tone="warning" onWhite>Уточнить вручную</Badge>
            ) : f.required && st.value ? (
              <Badge tone="success">Обязательная</Badge>
            ) : f.required ? (
              <Badge tone="required">Обязательная, 1 значение</Badge>
            ) : st.status === 'manual' && st.value ? (
              <Badge tone="neutral">Подтверждено</Badge>
            ) : (
              <Badge tone="neutral">Необязательная</Badge>
            )}
          </div>
        </div>

        {(st.source || f.hint) && (
          <span
            className="t-caption"
            style={{
              color:
                st.status === 'ai_draft'
                  ? 'var(--text-ai)'
                  : st.status === 'conflict'
                    ? 'var(--text-warning)'
                    : 'var(--text-secondary)',
            }}
          >
            {st.source || f.hint}
          </span>
        )}

        <div className="ktru-row__controls">
          {f.control === 'single' && f.options && (
            <div className="chip-group">
              {f.options.map((opt) => {
                const blockedByConstructive =
                  Boolean(constructiveValue && opt.onlyForConstructive && !opt.onlyForConstructive.includes(constructiveValue));
                const isSelected = st.value === opt.value;
                const chipState = blockedByConstructive
                  ? 'disabled'
                  : isSelected && st.status === 'ai_draft'
                    ? 'ai'
                    : isSelected
                      ? 'selected'
                      : 'default';
                return (
                  <Chip
                    key={opt.value}
                    state={chipState}
                    onWhite={isColoredRow}
                    title={blockedByConstructive ? `Доступно только для: ${opt.onlyForConstructive?.join(', ')}` : undefined}
                    onClick={() => setFieldValue(f.id, isSelected && !f.required ? null : opt.value, 'manual')}
                  >
                    {opt.label}
                    {isSelected && st.status === 'ai_draft' ? ' (ИИ)' : ''}
                  </Chip>
                );
              })}
            </div>
          )}

          {f.control === 'multi' && f.options && (
            <div className="chip-group">
              {f.options.map((opt) => {
                const arr = (st.value as string[] | undefined) || [];
                const isSelected = arr.includes(opt.value);
                const chipState = isSelected && st.status === 'ai_draft' ? 'ai' : isSelected ? 'selected' : 'default';
                return (
                  <Chip
                    key={opt.value}
                    state={chipState}
                    onWhite={isColoredRow}
                    onClick={() => {
                      const next = isSelected ? arr.filter((x) => x !== opt.value) : [...arr, opt.value];
                      setFieldValue(f.id, next, next.length ? 'manual' : 'empty');
                    }}
                  >
                    {opt.label}
                  </Chip>
                );
              })}
            </div>
          )}

          {f.control === 'toggle' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <span className="t-body-s" style={{ color: isDependentDisabled ? 'var(--text-tertiary)' : 'var(--text-secondary)' }}>
                {isPendingAiPreview
                  ? 'Будет включено («Да»)'
                  : isTabletTouchBlocked
                    ? 'Недоступно для планшетного аппарата'
                    : isDependentDisabled
                      ? 'Сначала включите «Порт ввода ЭКГ-сигнала»'
                      : st.value === true
                        ? 'Включено в ТЗ («Да»)'
                        : 'Не включено'}
              </span>
              <Toggle
                checked={st.value === true}
                disabled={isDependentDisabled && !isPendingAiPreview}
                aiPreview={isPendingAiPreview}
                ariaLabel={f.name}
                onChange={(next) => setFieldValue(f.id, next, next ? 'manual' : 'empty')}
              />
            </div>
          )}

          {st.status === 'ai_draft' && (
            <Button
              tone="secondary"
              size="s"
              onClick={() => setFieldValue(f.id, st.value, 'manual')}
            >
              Подтвердить
            </Button>
          )}
        </div>
      </div>
    );
  };

  if (screen === 'preview') {
    return (
      <>
        <PreviewScreen
          fields={fields}
          probes={probes}
          requiredFilled={requiredFilled}
          unconfirmedAiCount={aiDraftCount}
          conflictsCount={conflictCount}
          onBack={() => setScreen('workbench')}
          onEditSection={(sec) => {
            setActiveSection(sec);
            setScreen('workbench');
          }}
          onPublish={() => setShowPublishedModal(true)}
          onDownload={handleDownloadSummary}
        />
        {showPublishedModal && (
          <div className="modal-backdrop" onClick={() => setShowPublishedModal(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <Badge tone="success" icon={<IconCheck size={14} />}>Передано в ЕИС</Badge>
              <h2 className="t-h2">Характеристики позиции сохранены в извещение</h2>
              <p className="t-body-m" style={{ color: 'var(--text-secondary)', margin: 0 }}>
                Позиция КТРУ {KTRU_META.code} (1 шт.) прошла проверку 17/17 обязательных характеристик и передана в проект извещения и цифрового контракта.
              </p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <Button tone="secondary" size="m" onClick={handleDownloadSummary}>
                  Скачать копию ТЗ
                </Button>
                <Button tone="primary" size="m" onClick={() => setShowPublishedModal(false)}>
                  Готово
                </Button>
              </div>
            </div>
          </div>
        )}
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  // Visible fields for current section (or across all sections when searching/filtering!)
  const isGlobalFilterActive = Boolean(searchQuery.trim()) || sliceFilter !== 'all';
  const visibleBaseFields = BASE_FIELDS.filter((f) =>
    isGlobalFilterActive ? matchesFilters(f) : f.section === activeSection && matchesFilters(f)
  );

  return (
    <div className="app-shell">
      {/* WORKBENCH HEADER (64px, unified 32px height) */}
      <header className="wb-header">
        <div className="wb-header__left">
          <Button
            tone="secondary"
            size="s"
            icon={<IconArrowLeft size={16} />}
            onClick={() => showToast('Возврат к карточке закупки № 412 (демо-прототип)')}
          >
            К закупке
          </Button>
          <button
            type="button"
            className="code-pill t-mono"
            title="Скопировать код КТРУ"
            onClick={() => {
              navigator.clipboard?.writeText(KTRU_META.code);
              showToast(`Код КТРУ ${KTRU_META.code} скопирован`);
            }}
          >
            {KTRU_META.code}
          </button>
          <h1 className="t-h3">{KTRU_META.shortTitle}</h1>
        </div>

        <div className="wb-header__right">
          <ProgressPill
            filled={requiredFilled}
            total={KTRU_META.requiredCount}
            hasErrors={hasBlockingErrors}
            onClick={() => setRightTab('audit')}
          />
          <Button tone="secondary" size="s" onClick={() => setScreen('preview')}>
            Предпросмотр ТЗ
          </Button>
          <Button tone="primary" size="s" onClick={handleSaveClick}>
            Сохранить
          </Button>
        </div>
      </header>

      {/* 3-COLUMN WORKBENCH */}
      <div className="wb-body">
        {/* LEFT SIDEBAR ORGANISM */}
        <aside className="wb-sidebar">
          <div className="search-box">
            <IconSearch size={16} />
            <input
              type="text"
              className="search-box__input"
              placeholder="Поиск характеристик..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="nav-group">
            <span className="nav-group__label t-caption">Разделы КТРУ</span>
            {[
              { id: 'basic' as const, label: 'Основное', count: countSectionFilled('basic') },
              { id: 'probes' as const, label: 'Датчики', count: `${activeProbes.length}/16` },
              { id: 'software' as const, label: 'Режимы и ПО', count: countSectionFilled('software') },
              { id: 'storage' as const, label: 'Хранение и DICOM', count: countSectionFilled('storage') },
              { id: 'accessories' as const, label: 'Комплектация', count: countSectionFilled('accessories') },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                className={`nav-item ${!isGlobalFilterActive && activeSection === s.id ? 'nav-item--active' : ''}`}
                onClick={() => {
                  setActiveSection(s.id);
                  setSliceFilter('all');
                  setSearchQuery('');
                }}
              >
                <span className="t-body-s">{s.label}</span>
                <span className="t-mono" style={{ opacity: 0.8 }}>{s.count}</span>
              </button>
            ))}
          </div>

          <div className="nav-group">
            <span className="nav-group__label t-caption">Срезы</span>
            {[
              { id: 'all' as const, label: 'Все характеристики', count: String(KTRU_META.totalCharacteristics), dot: null },
              { id: 'required' as const, label: 'Обязательные КТРУ', count: String(KTRU_META.requiredCount), dot: null },
              { id: 'ai' as const, label: 'Предложено ИИ', count: String(aiDraftCount), dot: aiDraftCount > 0 ? 'ai' : null },
              { id: 'attention' as const, label: 'Требуют внимания', count: String(attentionTotal), dot: attentionTotal > 0 ? 'warning' : null },
            ].map((fl) => (
              <button
                key={fl.id}
                type="button"
                className={`nav-item nav-item--filter ${sliceFilter === fl.id && fl.id !== 'all' ? 'nav-item--filter-active' : ''}`}
                onClick={() => setSliceFilter(fl.id)}
              >
                <span className="nav-item__left">
                  {fl.dot && <span className={`dot dot--${fl.dot}`} />}
                  <span className="t-body-s">{fl.label}</span>
                </span>
                <span className="t-mono" style={{ color: 'var(--text-tertiary)' }}>{fl.count}</span>
              </button>
            ))}
          </div>

          <div className="ktru-rule-banner">
            <span className="t-caption" style={{ color: 'var(--text-primary)' }}>
              Режим КТРУ ({KTRU_META.totalCharacteristics} строк)
            </span>
            <span className="t-caption" style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>
              Поз. 314 ПП РФ № 1875: доп. характеристики сверх КТРУ запрещены.
            </span>
          </div>
        </aside>

        {/* CENTER WORKSPACE */}
        <main className="wb-center">
          {/* AI Quick Start OR Imported Doc Bar */}
          {!importedDocName ? (
            <section className="ai-quick-start">
              <div className="ai-quick-start__top">
                <Badge tone="ai" onWhite icon={<IconSparkles size={14} />}>
                  ИИ-черновик, Human-in-the-loop
                </Badge>
                <span className="t-mono" style={{ color: 'var(--text-ai)' }}>
                  Экономит ~35 минут
                </span>
              </div>
              <h2 className="t-h2">Загрузите заявку врача: ИИ разложит требования по полям КТРУ</h2>
              <p className="t-body-m" style={{ color: 'var(--text-secondary)', margin: 0 }}>
                Каждое предложенное значение будет помечено источником из документа. Вы сможете подтвердить, исправить или отклонить любое поле, либо сразу заполнять форму ниже вручную.
              </p>
              <div className="ai-quick-start__actions">
                <Button
                  tone="ai"
                  size="m"
                  icon={<IconUpload size={18} />}
                  onClick={() => runAiDoctorImport('Заявка_УЗИ_диагностика.docx')}
                >
                  Загрузить Word / PDF
                </Button>
                <Button tone="secondary" size="m" onClick={() => setShowPasteModal(true)}>
                  Вставить текст
                </Button>
                <Button
                  tone="ghost"
                  size="m"
                  onClick={() => jumpToField('basic', 'constructive')}
                >
                  Заполнять вручную
                </Button>
              </div>
            </section>
          ) : (
            <section className="imported-doc-bar">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="t-body-s-med" style={{ color: 'var(--text-ai)' }}>
                  {importedDocName}: {aiDraftCount > 0 ? `осталось подтвердить ${aiDraftCount} полей ИИ` : 'все предложения ИИ проверены'}
                  {conflictCount > 0 ? ` (${conflictCount} спорное)` : ''}
                </span>
                <span className="t-caption" style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>
                  Из 206 строк КТРУ скрыты {inactiveProbes.length * 10} параметров невыбранных датчиков
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {aiDraftCount > 0 && (
                  <Button tone="ai" size="s" icon={<IconCheck size={16} />} onClick={confirmAllAiDrafts}>
                    Подтвердить все ({aiDraftCount})
                  </Button>
                )}
                <Button tone="ghost" size="s" onClick={resetDraft}>
                  Сбросить
                </Button>
              </div>
            </section>
          )}

          {/* PROBE CONFIGURATOR SECTION */}
          {(activeSection === 'probes' || (isGlobalFilterActive && (sliceFilter === 'required' || sliceFilter === 'ai' || sliceFilter === 'attention' || searchQuery.toLowerCase().includes('датчик') || searchQuery.toLowerCase().includes('частот') || searchQuery.toLowerCase().includes('аперт')))) && (
            <section className="section-card">
              <div className="section-card__head">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <h2 className="t-h2">2. Конфигуратор датчиков (16 обязательных слотов)</h2>
                  <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>
                    Выбрано {activeProbes.length} датчиков («Да»), для {inactiveProbes.length} зафиксировано «Нет»
                    {unsetProbes.length > 0 ? `, ещё ${unsetProbes.length} не указано` : ''}
                  </span>
                </div>
                <Badge tone={requiredProbesFilled === 16 ? 'success' : 'required'}>
                  {requiredProbesFilled}/16 закрыты
                </Badge>
              </div>

              <div className="chip-group">
                {activeProbes.map((p) => (
                  <Chip
                    key={p.id}
                    state="selected"
                    title="Нажмите, чтобы отключить датчик"
                    onClick={() => setProbes((prev) => ({ ...prev, [p.id]: 'no' }))}
                  >
                    ✓ {p.shortName}
                  </Chip>
                ))}
                <Button
                  tone="secondary"
                  size="s"
                  icon={<IconPlus size={16} />}
                  onClick={() => setShowAddProbe((v) => !v)}
                >
                  Добавить датчик
                </Button>
                {unsetProbes.length > 0 && (
                  <Button
                    tone="ai"
                    size="s"
                    icon={<IconSparkles size={16} />}
                    onClick={() => {
                      setProbes((prev) => {
                        const next = { ...prev };
                        for (const p of PROBE_SLOTS) if (next[p.id] === null) next[p.id] = 'no';
                        return next;
                      });
                      showToast(`Для ${unsetProbes.length} остальных слотов проставлено «Нет»`);
                    }}
                  >
                    Проставить «Нет» остальным ({unsetProbes.length})
                  </Button>
                )}
              </div>

              {showAddProbe && (
                <div className="probe-picker">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="t-body-s-med">Выберите датчик для включения в комплект («Да»)</span>
                    <Button tone="ghost" size="s" onClick={() => setShowAddProbe(false)}>Закрыть</Button>
                  </div>
                  <div className="chip-group">
                    {PROBE_SLOTS.filter((p) => probes[p.id] !== 'yes').map((p) => (
                      <Chip
                        key={p.id}
                        state="default"
                        onWhite
                        onClick={() => {
                          setProbes((prev) => ({ ...prev, [p.id]: 'yes' }));
                          showToast(`Добавлен ${p.name}`);
                        }}
                      >
                        + {p.shortName}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}

              {/* Remaining inactive slots bar with high-contrast Expand button */}
              {inactiveProbes.length > 0 && (
                <div className="probe-rest-bar">
                  <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>
                    Остальные {inactiveProbes.length} обязательных слотов датчиков: зафиксировано «Нет»
                  </span>
                  <button
                    type="button"
                    className="expand-btn"
                    onClick={() => setShowRemainingProbes((v) => !v)}
                  >
                    <span>{showRemainingProbes ? 'Свернуть' : `Показать все ${inactiveProbes.length}`}</span>
                    <span className={`expand-btn__chevron ${showRemainingProbes ? 'expand-btn__chevron--open' : ''}`}>
                      <IconChevronDown size={16} />
                    </span>
                  </button>
                </div>
              )}

              {showRemainingProbes && inactiveProbes.length > 0 && (
                <div className="probe-picker">
                  <div className="chip-group">
                    {inactiveProbes.map((p) => (
                      <Chip
                        key={p.id}
                        state="default"
                        onWhite
                        title="Нажмите, чтобы включить датчик («Да»)"
                        onClick={() => setProbes((prev) => ({ ...prev, [p.id]: 'yes' }))}
                      >
                        {p.shortName}: Нет
                      </Chip>
                    ))}
                  </div>
                </div>
              )}

              {/* Expanded parameter cards ONLY for enabled probes */}
              {activeProbes.map((probe) => {
                const pFields = getProbeFields(probe.id).filter(matchesFilters);
                if (isGlobalFilterActive && pFields.length === 0) return null;
                const configuredCount = getProbeFields(probe.id).filter((pf) => Boolean(fields[pf.id]?.value)).length;
                const aiCnt = getProbeFields(probe.id).filter((pf) => fields[pf.id]?.status === 'ai_draft').length;
                const confCnt = getProbeFields(probe.id).filter((pf) => fields[pf.id]?.status === 'conflict').length;

                return (
                  <div key={probe.id} className="probe-card">
                    <div className="probe-card__head">
                      <span className="t-h3">
                        {probe.name} ({configuredCount}/{getProbeFields(probe.id).length} настроено)
                      </span>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        {(aiCnt > 0 || confCnt > 0) && (
                          <Badge tone="ai" onWhite>
                            {aiCnt > 0 ? `${aiCnt} от ИИ` : ''}{aiCnt > 0 && confCnt > 0 ? ', ' : ''}{confCnt > 0 ? `${confCnt} спорное` : ''}
                          </Badge>
                        )}
                        <Button
                          tone="ghost"
                          size="s"
                          onClick={() => setProbes((prev) => ({ ...prev, [probe.id]: 'no' }))}
                        >
                          Убрать
                        </Button>
                      </div>
                    </div>
                    {pFields.map((pf) => renderFieldRow(pf, true))}
                  </div>
                );
              })}
            </section>
          )}

          {/* STANDARD SECTION CARDS */}
          {visibleBaseFields.length > 0 && (
            <section className="section-card">
              <div className="section-card__head">
                <h2 className="t-h2">
                  {isGlobalFilterActive
                    ? `Результаты фильтра (${visibleBaseFields.length})`
                    : activeSection === 'basic'
                      ? '1. Базовая конфигурация аппарата'
                      : activeSection === 'software'
                        ? '3. Клинические пакеты и режимы ПО'
                        : activeSection === 'storage'
                          ? '4. Хранение данных, DICOM и сервис'
                          : '5. Комплектация и эргономика'}
                </h2>
                <span className="t-mono" style={{ color: 'var(--text-tertiary)' }}>
                  {visibleBaseFields.length} параметров
                </span>
              </div>
              {visibleBaseFields.map((f) => renderFieldRow(f))}
            </section>
          )}
        </main>

        {/* RIGHT PANEL: DOUBLE AUDIT & AI ASSISTANT */}
        <aside className="wb-right">
          <SegmentedTabs
            value={rightTab}
            onChange={setRightTab}
            options={[
              { id: 'audit', label: `Проверка (${auditIssues.length})` },
              { id: 'ai', label: 'ИИ-ассистент' },
            ]}
          />

          {rightTab === 'audit' ? (
            <>
              <div className={`audit-summary ${requiredFilled === KTRU_META.requiredCount ? 'audit-summary--ok' : 'audit-summary--err'}`}>
                <span className="t-body-s-med">
                  Правила КТРУ: {requiredFilled}/{KTRU_META.requiredCount} заполнено
                </span>
                <span className="t-mono">
                  {requiredFilled === KTRU_META.requiredCount ? '0 ошибок' : `${KTRU_META.requiredCount - requiredFilled} не заполнено`}
                </span>
              </div>

              {auditIssues.length === 0 ? (
                <div className="ktru-rule-banner">
                  <span className="t-body-s-med">Замечаний нет</span>
                  <span className="t-body-s" style={{ color: 'var(--text-secondary)' }}>
                    {requiredFilled === KTRU_META.requiredCount
                      ? 'Позиция готова к предпросмотру и передаче в ЕИС.'
                      : 'Загрузите заявку врача или заполните 17 обязательных полей, чтобы запустить полный аудит.'}
                  </span>
                </div>
              ) : (
                auditIssues.map((issue) => (
                  <div key={issue.id} className={`audit-card audit-card--${issue.severity}`}>
                    <div>
                      <Badge
                        tone={issue.severity === 'error' ? 'danger' : issue.severity === 'warning' ? 'warning' : 'ai'}
                        onWhite
                      >
                        {issue.badge}
                      </Badge>
                    </div>
                    <h3 className="t-h3">{issue.title}</h3>
                    <p className="t-body-s" style={{ color: 'var(--text-secondary)', margin: 0 }}>
                      {issue.description}
                    </p>
                    <div className="audit-card__actions">
                      {issue.onFix && (
                        <Button
                          tone={issue.severity === 'ai' ? 'ai' : 'primary'}
                          size="s"
                          icon={issue.severity === 'ai' ? <IconSparkles size={16} /> : undefined}
                          onClick={issue.onFix}
                        >
                          {issue.fixLabel}
                        </Button>
                      )}
                      {issue.onJump && (
                        <Button tone="primary" size="s" onClick={issue.onJump}>
                          {issue.fixLabel}
                        </Button>
                      )}
                      {issue.severity !== 'error' && (
                        <Button
                          tone="ghost"
                          size="s"
                          onClick={() => setDismissedAuditIds((prev) => [...prev, issue.id])}
                        >
                          Пропустить
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </>
          ) : (
            <>
              {!pendingDiff && (
                <div className="ai-welcome">
                  <h3 className="t-h3" style={{ color: 'var(--text-ai)' }}>ИИ-ассистент по КТРУ</h3>
                  <p className="t-body-s" style={{ color: 'var(--text-secondary)', margin: 0 }}>
                    Помогу перенести заявку врача, закрыть ненужные датчики, объяснить ограничения ПП РФ № 1875 и внести изменения с превью.
                  </p>
                </div>
              )}

              {pendingDiff && (
                <>
                  <div className="chat-bubble t-body-s">{pendingDiff.userPrompt}</div>
                  <div className="diff-card">
                    <div>
                      <Badge tone="ai" onWhite icon={<IconSparkles size={14} />}>
                        Превью изменений ({pendingDiff.changes.length} поля)
                      </Badge>
                    </div>
                    <span className="t-caption" style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>
                      Проверьте изменения перед применением к форме:
                    </span>
                    {pendingDiff.changes.map((ch) => (
                      <div key={ch.fieldId} className="diff-item">
                        <span className="t-caption" style={{ color: 'var(--text-primary)' }}>{ch.fieldName}</span>
                        <span className="t-mono" style={{ color: 'var(--text-ai)' }}>
                          {ch.before} → {ch.after}
                        </span>
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button tone="ai" size="s" icon={<IconCheck size={16} />} onClick={applyPendingDiff}>
                        Применить ({pendingDiff.changes.length})
                      </Button>
                      <Button tone="ghost" size="s" onClick={() => setPendingDiff(null)}>
                        Отмена
                      </Button>
                    </div>
                  </div>
                </>
              )}

              {aiAnswer && (
                <div className="diff-card">
                  <Badge tone="ai" onWhite icon={<IconSparkles size={14} />}>Ответ по КТРУ</Badge>
                  <p className="t-body-s" style={{ margin: 0, color: 'var(--text-primary)' }}>{aiAnswer}</p>
                </div>
              )}

              {!pendingDiff && (
                <>
                  <span className="t-caption" style={{ color: 'var(--text-tertiary)' }}>Быстрые сценарии</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {[
                      'Добавь базовый кардиопакет и включи порт + кабель ЭКГ',
                      'Подобрать базовый УЗИ для поликлиники (3 датчика)',
                      'Проставить «Нет» всем невыбранным датчикам',
                      'Какие ограничения по ПП РФ № 1875 действуют?',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="prompt-btn"
                        onClick={() => triggerAiCommand(prompt)}
                      >
                        <span className="prompt-btn__left">
                          <span className="prompt-btn__spark"><IconSparkles size={16} /></span>
                          <span className="t-body-s-med">{prompt}</span>
                        </span>
                        <span className="prompt-btn__arrow"><IconArrowRight size={16} /></span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <form
                className="ai-input-bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  triggerAiCommand(aiInput);
                }}
              >
                <input
                  type="text"
                  className="ai-input-bar__input"
                  placeholder="Дать команду ИИ..."
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                />
                <button type="submit" className="ai-input-bar__send" aria-label="Отправить команду ИИ">
                  <IconArrowRight size={18} />
                </button>
              </form>
            </>
          )}
        </aside>
      </div>

      {/* PASTE DOCTOR REQUEST MODAL */}
      {showPasteModal && (
        <div className="modal-backdrop" onClick={() => setShowPasteModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h2 className="t-h2">Текст заявки от врача</h2>
            <p className="t-body-s" style={{ color: 'var(--text-secondary)', margin: 0 }}>
              Вставьте описание УЗИ-аппарата из письма или Word. ИИ перенесёт параметры в поля КТРУ с цитатами-источниками и пометит спорные места.
            </p>
            <textarea
              className="modal-textarea"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <Button tone="ghost" size="m" onClick={() => setShowPasteModal(false)}>Отмена</Button>
              <Button
                tone="ai"
                size="m"
                icon={<IconSparkles size={18} />}
                onClick={() => runAiDoctorImport('Текст заявки врача')}
              >
                Разобрать с ИИ
              </Button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
