import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  createMission,
  transitionMission,
  type MissionTemplate,
  type NewMission,
} from './missionService'

const categories = [
  'daily',
  'weekly',
  'monthly',
  'one_time',
  'household',
  'romantic',
  'care',
  'date',
  'surprise',
  'limited_time_challenge',
  'couple',
  'personal',
  'wish',
  'relationship_improvement',
  'fun',
  'custom',
]
const difficulties = ['easy', 'normal', 'hard', 'epic', 'legendary', 'custom']
const priorities = ['low', 'normal', 'high', 'urgent']

function localDate(daysFromToday = 0) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromToday)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}

export function MissionCreateForm({
  client,
  partnerUserId,
  templates,
  busy,
  setBusy,
  onCreated,
}: {
  client: SupabaseClient
  partnerUserId: string
  templates: MissionTemplate[]
  busy: boolean
  setBusy: (busy: boolean) => void
  onCreated: (taskId: string, published: boolean) => Promise<void>
}) {
  const { t } = useTranslation()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('one_time')
  const [difficulty, setDifficulty] = useState('normal')
  const [customDifficulty, setCustomDifficulty] = useState('')
  const [priority, setPriority] = useState('normal')
  const [startsOn, setStartsOn] = useState(localDate())
  const [dueOn, setDueOn] = useState(localDate(7))
  const [baseReward, setBaseReward] = useState('20')
  const [bonusReward, setBonusReward] = useState('0')
  const [checklistText, setChecklistText] = useState('')
  const [requirements, setRequirements] = useState('')
  const [error, setError] = useState('')
  const [savedId, setSavedId] = useState<string | null>(null)
  const [published, setPublished] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const lock = useRef(false)

  function chooseTemplate(template: MissionTemplate) {
    setTitle(t(`missions.templates.${template.id}`))
    setCategory(template.category)
    setDifficulty(template.difficulty)
    setBaseReward(String(template.base_reward))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || lock.current || savedId || uncertain) return
    lock.current = true
    setBusy(true)
    setError('')
    const draftOnly = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('data-draft') === 'true'
    const mission: NewMission = {
      assignedUserId: partnerUserId,
      title: title.trim(),
      description: description.trim(),
      category,
      difficulty,
      customDifficulty:
        difficulty === 'custom' ? customDifficulty.trim() : null,
      priority,
      startsOn,
      dueOn,
      baseReward: Number(baseReward),
      bonusReward: Number(bonusReward),
      completionRequirements: requirements.trim(),
      checklist: checklistText
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean),
    }
    try {
      const taskId = await createMission(client, mission)
      setSavedId(taskId)
      if (!draftOnly) {
        try {
          await transitionMission(client, taskId, 'publish')
          setPublished(true)
        } catch {
          setError(t('missions.quick.publishUncertain'))
          await onCreated(taskId, false)
          return
        }
      }
      await onCreated(taskId, !draftOnly)
    } catch {
      setUncertain(true)
      setError(t('missions.quick.saveUncertain'))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <form
      className="settings-card couple-card mission-form"
      onSubmit={(event) => void submit(event)}
      onInvalidCapture={(event) => {
        if (event.target instanceof HTMLElement) {
          const details = event.target.closest('details')
          if (details) details.open = true
        }
      }}
    >
      <h2>{t('missions.createTitle')}</h2>
      <p>{t('missions.quick.createHint')}</p>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <label>
        {t('missions.titleLabel')}
        <input
          required
          maxLength={120}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <div className="love-quick-reward">
        <div className="love-quick-options" role="group" aria-label={t('missions.rewardLabel')}>
          {[5, 10, 20, 50].map((amount) => (
            <button key={amount} type="button" className="love-quick-chip"
              aria-pressed={Number(baseReward) === amount} disabled={busy}
              onClick={() => setBaseReward(String(amount))}>{amount} LC</button>
          ))}
        </div>
        <label>
          {t('missions.rewardLabel')}
          <input
            type="number"
            min={0}
            max={10000}
            required
            value={baseReward}
            onChange={(event) => setBaseReward(event.target.value)}
          />
        </label>
      </div>
      <details className="mission-templates love-quick-advanced">
        <summary>{t('missions.quick.advanced')}</summary>
        <div className="love-quick-fields">
      <details className="mission-templates">
        <summary>{t('missions.templateLibrary')}</summary>
        <p>{t('missions.templateHint')}</p>
        <div className="mission-template-grid">
          {templates.map((template) => (
            <button
              className="mission-template"
              key={template.id}
              onClick={() => chooseTemplate(template)}
              type="button"
            >
              <span>{t(`missions.templates.${template.id}`)}</span>
              <small>
                {t(`missions.categories.${template.category}`)} ·{' '}
                {t(`missions.difficulties.${template.difficulty}`)}
              </small>
            </button>
          ))}
        </div>
      </details>
      <label>
        {t('missions.descriptionLabel')}
        <textarea
          maxLength={2000}
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <div className="mission-form-grid">
        <label>
          {t('missions.categoryLabel')}
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {categories.map((value) => (
              <option value={value} key={value}>
                {t(`missions.categories.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('missions.difficultyLabel')}
          <select
            value={difficulty}
            onChange={(event) => setDifficulty(event.target.value)}
          >
            {difficulties.map((value) => (
              <option value={value} key={value}>
                {t(`missions.difficulties.${value}`)}
              </option>
            ))}
          </select>
        </label>
        {difficulty === 'custom' && (
          <label>
            {t('missions.customDifficultyLabel')}
            <input
              required
              maxLength={40}
              value={customDifficulty}
              onChange={(event) => setCustomDifficulty(event.target.value)}
            />
          </label>
        )}
        <label>
          {t('missions.priorityLabel')}
          <select
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
          >
            {priorities.map((value) => (
              <option value={value} key={value}>
                {t(`missions.priorities.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('missions.startsLabel')}
          <input
            type="date"
            required
            min={localDate()}
            value={startsOn}
            onChange={(event) => setStartsOn(event.target.value)}
          />
        </label>
        <label>
          {t('missions.dueLabel')}
          <input
            type="date"
            required
            min={startsOn || localDate()}
            value={dueOn}
            onChange={(event) => setDueOn(event.target.value)}
          />
        </label>
        <label>
          {t('missions.bonusLabel')}
          <input
            type="number"
            min={0}
            max={10000}
            required
            value={bonusReward}
            onChange={(event) => setBonusReward(event.target.value)}
          />
        </label>
      </div>
      <p className="mission-note">{t('missions.rewardNote')}</p>
      <label>
        {t('missions.checklistLabel')}
        <textarea
          maxLength={4829}
          rows={4}
          value={checklistText}
          onChange={(event) => setChecklistText(event.target.value)}
        />
        <small>{t('missions.checklistHint')}</small>
      </label>
      <label>
        {t('missions.requirementsLabel')}
        <textarea
          maxLength={2000}
          rows={3}
          value={requirements}
          onChange={(event) => setRequirements(event.target.value)}
        />
      </label>
        </div>
      </details>
      <p className="love-quick-hint">{t('missions.quick.dueDefault')}</p>
      <button className="auth-submit" disabled={busy || !!savedId || uncertain || !title.trim()} type="submit">
        {busy ? t('missions.loading') : t('missions.quick.send')}
      </button>
      <button className="auth-link-button" disabled={busy || !!savedId || uncertain || !title.trim()} data-draft="true" type="submit">
        {t('missions.createDraft')}
      </button>
      {savedId && <p role="status">{t(published ? 'missions.quick.sent' : 'missions.quick.publishUncertain')}</p>}
    </form>
  )
}
