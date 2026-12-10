import { useEffect, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import { useRepair } from '../features/repair/useRepair'
import {
  approveRepairActivity,
  approveRepairProgram,
  completeRepairSession,
  createRepairActivity,
  createRepairActivityMission,
  createRepairProgram,
  createRepairSession,
  decideRepairSession,
  deleteRepairPerspective,
  saveRepairPerspective,
  withdrawRepairPerspective,
} from '../features/repair/repairService'
import {
  createAiMediationRequest,
  createRepairAiSuggestion,
  approveRepairAiSuggestion,
  createRepairAiMission,
  grantAiConsent,
  loadAiMediation,
  publishAiResult,
  reserveAiQuota,
  withdrawAiConsent,
  type AiRepairSuggestion,
  type AiConsent,
  type AiMediationRequest,
} from '../features/ai/aiService'
import { createOllamaProvider } from '../features/ai/provider'

const issueCategories = [
  'arguments',
  'cold_war',
  'misunderstandings',
  'emotional_distance',
  'communication',
  'companionship',
  'work_stress',
  'trust',
  'jealousy',
  'broken_promises',
  'financial',
  'loss_of_romance',
  'long_distance',
  'different_expectations',
  'personal_boundaries',
  'intimacy',
  'relationship_maintenance',
  'custom',
] as const

export function RepairCenterPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) {
    return (
      <section className="auth-page">
        <h1>{t('repairCenter.title')}</h1>
        <p role="status">{t('auth.unavailable')}</p>
      </section>
    )
  }
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('repairCenter.title')}</h1>
        <p>{t('repairCenter.signIn')}</p>
        <Link className="text-link" to="/account/sign-in">
          {t('auth.signIn')}
        </Link>
      </section>
    )
  }
  return <RepairWorkspace client={client} userId={session.user.id} />
}

function RepairWorkspace({
  client,
  userId,
}: {
  client: SupabaseClient
  userId: string
}) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const coupleQuery = useCouple()
  const couple = coupleQuery.data?.couple
  const repairQuery = useRepair(client, userId, couple?.id ?? null)
  const [creating, setCreating] = useState(false)
  const [perspectiveId, setPerspectiveId] = useState<string | null>(null)
  const [programSessionId, setProgramSessionId] = useState<string | null>(null)
  const [activityProgramId, setActivityProgramId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [aiRequests, setAiRequests] = useState<AiMediationRequest[]>([])
  const [aiConsents, setAiConsents] = useState<AiConsent[]>([])
  const [aiSuggestions, setAiSuggestions] = useState<AiRepairSuggestion[]>([])

  useEffect(() => {
    if (!couple?.id) return
    void loadAiMediation(client, couple.id)
      .then((value) => {
        setAiRequests(value.requests)
        setAiConsents(value.consents)
        setAiSuggestions(value.suggestions)
        setAiSuggestions(value.suggestions)
      })
      .catch(() => {
        setAiRequests([])
        setAiConsents([])
        setAiSuggestions([])
      })
  }, [client, couple?.id])

  if (coupleQuery.isPending || repairQuery.isPending) {
    return <p role="status">{t('auth.loading')}</p>
  }
  if (!couple) {
    return (
      <section className="auth-page couple-page">
        <h1>{t('repairCenter.title')}</h1>
        <p>{t('repairCenter.noCouple')}</p>
        <Link className="text-link" to="/couple/invite">
          {t('couple.open')}
        </Link>
      </section>
    )
  }
  if (coupleQuery.isError || repairQuery.isError || !repairQuery.data) {
    return <p role="alert">{t('repairCenter.loadError')}</p>
  }

  const activeCouple = couple
  const repairData = repairQuery.data

  async function refresh() {
    await queryClient.invalidateQueries({
      queryKey: ['love-repair', userId, activeCouple.id],
    })
  }

  async function refreshAi() {
    const value = await loadAiMediation(client, activeCouple.id)
    setAiRequests(value.requests)
    setAiConsents(value.consents)
  }

  async function run(action: () => Promise<void>, message: string) {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await action()
      await refresh()
      setSuccess(message)
    } catch (cause) {
      setError(
        typeof cause === 'object' && cause !== null && 'message' in cause
          ? String((cause as { message: unknown }).message)
          : t('repairCenter.actionError'),
      )
    } finally {
      setBusy(false)
    }
  }

  async function submitSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await run(
      async () => {
        await createRepairSession(
          client,
          String(form.get('topic') ?? ''),
          String(form.get('message') ?? ''),
          String(form.get('time') ?? ''),
          String(form.get('issueCategory') ?? 'custom'),
        )
        setCreating(false)
      },
      t('repairCenter.created'),
    )
  }

  async function submitPerspective(
    event: FormEvent<HTMLFormElement>,
    sessionId: string,
  ) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await run(
      () =>
        saveRepairPerspective(client, sessionId, {
          what: String(form.get('what') ?? ''),
          feelings: String(form.get('feelings') ?? ''),
          perspective: String(form.get('perspective') ?? ''),
          needs: String(form.get('needs') ?? ''),
          hope: String(form.get('hope') ?? ''),
          willing: String(form.get('willing') ?? ''),
          next: String(form.get('next') ?? ''),
          shared: form.get('shared') === 'on',
        }),
      t('repairCenter.perspectiveSaved'),
    )
    setPerspectiveId(null)
  }

  async function createAi(sessionId: string) {
    await run(
      async () => {
        await createAiMediationRequest(
          client,
          sessionId,
          'ollama-local',
          'qwen3:4b',
          crypto.randomUUID(),
        )
        await refreshAi()
      },
      t('repairCenter.aiCreated'),
    )
  }

  async function consentAi(requestId: string) {
    await run(
      async () => {
        await grantAiConsent(client, requestId)
        await refreshAi()
      },
      t('repairCenter.aiConsented'),
    )
  }

  async function withdrawAi(requestId: string) {
    await run(
      async () => {
        await withdrawAiConsent(client, requestId)
        await refreshAi()
      },
      t('repairCenter.aiWithdrawn'),
    )
  }

  async function runAi(request: AiMediationRequest) {
    await run(
      async () => {
        const provider = createOllamaProvider(request.model)
        const started = await reserveAiQuota(client, request.id)
        if (!started) throw new Error(t('repairCenter.aiQuota'))
        const result = await provider.analyze(request.canonical_content)
        await publishAiResult(client, request.id, result)
        await refreshAi()
      },
      t('repairCenter.aiCompleted'),
    )
  }

  async function submitProgram(
    event: FormEvent<HTMLFormElement>,
    sessionId: string,
  ) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const templateId = String(form.get('template') ?? '')
    const template = repairData.templates.find((item) => item.id === templateId)
    const lang = i18n.resolvedLanguage ?? i18n.language
    const title =
      template?.name_i18n[lang] ??
      template?.name_i18n.en ??
      String(form.get('title') ?? '')
    await run(
      async () => {
        await createRepairProgram(
          client,
          sessionId,
          templateId,
          title,
          template?.description_i18n[lang] ??
            template?.description_i18n.en ??
            '',
          template?.goal_i18n[lang] ?? template?.goal_i18n.en ?? '',
          String(form.get('startDate') ?? ''),
          Number(form.get('duration') ?? template?.duration_days ?? 7),
        )
      },
      t('repairCenter.programCreated'),
    )
    setProgramSessionId(null)
  }

  async function submitActivity(
    event: FormEvent<HTMLFormElement>,
    sessionId: string,
    programId: string,
  ) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await run(
      async () => {
        await createRepairActivity(
          client,
          sessionId,
          programId,
          '',
          String(form.get('title') ?? ''),
          String(form.get('description') ?? ''),
          Number(form.get('day') ?? 1),
          Number(form.get('duration') ?? 15),
          String(form.get('reflection') ?? ''),
        )
      },
      t('repairCenter.activityCreated'),
    )
    setActivityProgramId(null)
  }

  return (
    <section className="auth-page couple-page repair-center-page">
      <p className="eyebrow">LOVEOS · LOVE REPAIR</p>
      <header className="repair-heading">
        <div>
          <h1>{t('repairCenter.title')}</h1>
          <p className="page-intro">{t('repairCenter.intro')}</p>
        </div>
        <button
          className="auth-submit"
          disabled={busy}
          onClick={() => setCreating((current) => !current)}
          type="button"
        >
          {t(creating ? 'repairCenter.cancel' : 'repairCenter.create')}
        </button>
      </header>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {success && <p className="wallet-success" role="status">{success}</p>}

      {creating && (
        <form className="settings-card repair-form" onSubmit={submitSession}>
          <label>
            {t('repairCenter.topic')}
            <input name="topic" required maxLength={120} />
          </label>
          <label>
            {t('repairCenter.issueCategory')}
            <select name="issueCategory">
              {issueCategories.map((category) => (
                <option value={category} key={category}>
                  {t(`repairCenter.categories.${category}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('repairCenter.message')}
            <textarea name="message" maxLength={2000} />
          </label>
          <label>
            {t('repairCenter.time')}
            <input name="time" maxLength={500} />
          </label>
          <button className="auth-submit" disabled={busy} type="submit">
            {t('repairCenter.send')}
          </button>
        </form>
      )}

      {repairData.sessions.length === 0 ? (
        <p className="settings-card reward-empty">{t('repairCenter.empty')}</p>
      ) : (
        <div className="repair-session-list">
          {repairData.sessions.map((repairSession) => (
            <article className="settings-card couple-card repair-session-card" key={repairSession.id}>
              <header>
                <div>
                  <span className="phase-pill">
                    {t(`repairCenter.states.${repairSession.state}`)}
                  </span>
                  <h2>{repairSession.topic}</h2>
                </div>
              </header>
              {repairSession.message && <p>{repairSession.message}</p>}
              <div className="repair-actions">
                {repairSession.recipient_user_id === userId &&
                  repairSession.state === 'pending' && (
                    <>
                      <button
                        className="auth-submit"
                        disabled={busy}
                        onClick={() =>
                          void run(
                            () => decideRepairSession(client, repairSession.id, 'accepted'),
                            t('repairCenter.accepted'),
                          )
                        }
                        type="button"
                      >
                        {t('repairCenter.accept')}
                      </button>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() =>
                          void run(
                            () => decideRepairSession(client, repairSession.id, 'declined'),
                            t('repairCenter.declined'),
                          )
                        }
                        type="button"
                      >
                        {t('repairCenter.decline')}
                      </button>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() =>
                          void run(
                            () => decideRepairSession(client, repairSession.id, 'need_more_time'),
                            t('repairCenter.needTimeSuccess'),
                          )
                        }
                        type="button"
                      >
                        {t('repairCenter.needTime')}
                      </button>
                    </>
                  )}
                {repairSession.initiator_user_id === userId &&
                  ['pending', 'accepted', 'active', 'need_more_time', 'paused'].includes(repairSession.state) && (
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () => decideRepairSession(client, repairSession.id, 'withdrawn'),
                          t('repairCenter.withdrawn'),
                        )
                      }
                      type="button"
                    >
                      {t('repairCenter.withdraw')}
                    </button>
                  )}
                {['accepted', 'active', 'need_more_time'].includes(repairSession.state) && (
                  <>
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={() => setPerspectiveId(repairSession.id)}
                      type="button"
                    >
                      {t('repairCenter.perspective')}
                    </button>
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={() => setProgramSessionId(repairSession.id)}
                      type="button"
                    >
                      {t('repairCenter.addProgram')}
                    </button>
                  </>
                )}
                {['accepted', 'active'].includes(repairSession.state) && (
                  <button
                    className="auth-submit"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => completeRepairSession(client, repairSession.id),
                        t('repairCenter.completed'),
                      )
                    }
                    type="button"
                  >
                    {t('repairCenter.complete')}
                  </button>
                )}
              </div>

              {['accepted', 'active', 'need_more_time'].includes(repairSession.state) && (
                <section className="repair-ai-section">
                  <h3>{t('repairCenter.aiTitle')}</h3>
                  <p>{t('repairCenter.aiNotice')}</p>
                  {aiRequests.filter((request) => request.session_id === repairSession.id).length === 0 ? (
                    <button
                      className="secondary-button"
                      disabled={!import.meta.env.DEV || busy}
                      onClick={() => void createAi(repairSession.id)}
                      type="button"
                    >
                      {t('repairCenter.createAi')}
                    </button>
                  ) : (
                    aiRequests
                      .filter((request) => request.session_id === repairSession.id)
                      .slice(0, 1)
                      .map((request) => {
                        const consents =
                          aiConsents.filter(
                            (consent) =>
                              consent.request_id === request.id &&
                              consent.withdrawn_at === null,
                          ).length
                        return (
                          <div className="repair-ai-request" key={request.id}>
                            <span className="phase-pill">
                              {t(`repairCenter.aiStates.${request.state}`)}
                            </span>
                            <p>
                              {t('repairCenter.aiContentHash')}: {request.content_hash.slice(0, 12)}
                            </p>
                            {request.state === 'awaiting_consent' && (
                              <div className="repair-actions">
                                <button
                                  className="auth-submit"
                                  disabled={busy}
                                  onClick={() => void consentAi(request.id)}
                                  type="button"
                                >
                                  {t('repairCenter.aiConsent')}
                                </button>
                              </div>
                            )}
                            {['awaiting_consent', 'authorized', 'processing', 'completed'].includes(request.state) && (
                              <button
                                className="secondary-button"
                                disabled={busy}
                                onClick={() => void withdrawAi(request.id)}
                                type="button"
                              >
                                {t('repairCenter.aiWithdraw')}
                              </button>
                            )}
                            {request.state === 'consent_withdrawn' && (
                              <button
                                className="secondary-button"
                                disabled={!import.meta.env.DEV || busy}
                                onClick={() => void createAi(repairSession.id)}
                                type="button"
                              >
                                {t('repairCenter.createAi')}
                              </button>
                            )}
                            <p>{t('repairCenter.aiConsentCount', { count: consents })}</p>
                            {request.state === 'authorized' && (
                              <button
                                className="auth-submit"
                                disabled={busy}
                                onClick={() => void runAi(request)}
                                type="button"
                              >
                                {t('repairCenter.startAi')}
                              </button>
                            )}
                            {request.state === 'completed' &&
                              typeof request.result === 'object' &&
                              request.result !== null &&
                              'neutral_summary' in request.result && (
                                <div className="repair-ai-result">
                                  <h4>{t('repairCenter.aiResult')}</h4>
                                  <p>{String((request.result as { neutral_summary: unknown }).neutral_summary)}</p>
                                  {Array.isArray((request.result as { repair_tasks?: unknown }).repair_tasks) &&
                                    ((request.result as unknown as { repair_tasks: Array<{ title: string; description: string; suggested_duration_minutes: number; participant_type: 'both' | 'initiator' | 'recipient'; reason: string }> }).repair_tasks).map((task, index) => (
                                      <div className="repair-ai-task" key={`${task.title}-${index}`}>
                                        <strong>{task.title}</strong>
                                        <p>{task.description}</p>
                                        <button
                                          className="secondary-button"
                                          disabled={busy}
                                          onClick={() =>
                                            void run(
                                              async () => {
                                                await createRepairAiSuggestion(
                                                  client,
                                                  request.id,
                                                  task.title,
                                                  task.description,
                                                  task.suggested_duration_minutes,
                                                  task.participant_type,
                                                )
                                              },
                                              t('repairCenter.aiSuggestionCreated'),
                                            )
                                          }
                                          type="button"
                                        >
                                          {t('repairCenter.approvalSuggestion')}
                                        </button>
                                      </div>
                                    ))}
                                </div>
                              )}
                            {aiSuggestions
                              .filter((suggestion) => suggestion.ai_request_id === request.id)
                              .map((suggestion) => (
                                <div className="repair-ai-task" key={suggestion.id}>
                                  <strong>{suggestion.title}</strong>
                                  <p>{suggestion.state}</p>
                                  {suggestion.state === 'proposed' && (
                                    <button
                                      className="auth-submit"
                                      disabled={busy}
                                      onClick={() =>
                                        void run(
                                          () => approveRepairAiSuggestion(client, suggestion.id),
                                          t('repairCenter.aiSuggestionApproved'),
                                        )
                                      }
                                      type="button"
                                    >
                                      {t('repairCenter.approve')}
                                    </button>
                                  )}
                                  {suggestion.state === 'approved' && (
                                    <button
                                      className="auth-submit"
                                      disabled={busy}
                                      onClick={() =>
                                        void run(
                                          async () => {
                                            await createRepairAiMission(client, suggestion.id)
                                            await refreshAi()
                                          },
                                          t('repairCenter.aiMissionCreated'),
                                        )
                                      }
                                      type="button"
                                    >
                                      {t('repairCenter.createMission')}
                                    </button>
                                  )}
                                </div>
                              ))}
                          </div>
                        )
                      })
                  )}
                </section>
              )}

              {perspectiveId === repairSession.id && (
                <form
                  className="repair-perspective-form"
                  onSubmit={(event) => void submitPerspective(event, repairSession.id)}
                >
                  {([
                    ['what', 'repairCenter.what'],
                    ['feelings', 'repairCenter.feelings'],
                    ['perspective', 'repairCenter.perspective'],
                    ['needs', 'repairCenter.needs'],
                    ['hope', 'repairCenter.hope'],
                    ['willing', 'repairCenter.willing'],
                    ['next', 'repairCenter.next'],
                  ] as const).map(([name, label]) => (
                    <label key={name}>
                      {t(label)}
                      <textarea name={name} maxLength={3000} />
                    </label>
                  ))}
                  <label className="repair-share-check">
                    <input name="shared" type="checkbox" />
                    {t('repairCenter.share')}
                  </label>
                  <div className="repair-actions">
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () => withdrawRepairPerspective(client, repairSession.id),
                          t('repairCenter.shareWithdrawn'),
                        )
                      }
                    >
                      {t('repairCenter.withdrawShare')}
                    </button>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () => deleteRepairPerspective(client, repairSession.id),
                          t('repairCenter.perspectiveDeleted'),
                        )
                      }
                    >
                      {t('repairCenter.deletePerspective')}
                    </button>
                    <button className="auth-submit" type="submit" disabled={busy}>
                      {t('repairCenter.savePerspective')}
                    </button>
                  </div>
                </form>
              )}

              {programSessionId === repairSession.id && (
                <form
                  className="repair-program-form"
                  onSubmit={(event) => void submitProgram(event, repairSession.id)}
                >
                  <label>
                    {t('repairCenter.programTemplate')}
                    <select name="template" required>
                      {repairData.templates.map((template) => (
                        <option value={template.id} key={template.id}>
                          {template.name_i18n[i18n.resolvedLanguage ?? i18n.language] ??
                            template.name_i18n.en}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t('repairCenter.startDate')}
                    <input name="startDate" type="date" required />
                  </label>
                  <label>
                    {t('repairCenter.duration')}
                    <input name="duration" type="number" min="1" max="30" defaultValue="7" />
                  </label>
                  <button className="auth-submit" disabled={busy} type="submit">
                    {t('repairCenter.createProgram')}
                  </button>
                </form>
              )}
            </article>
          ))}
        </div>
      )}

      <section className="repair-program-section settings-card">
        <h2>{t('repairCenter.programs')}</h2>
        {repairData.programs.length === 0 ? (
          <p>{t('repairCenter.noPrograms')}</p>
        ) : (
          repairData.programs.map((program) => (
            <article className="repair-program-card" key={program.id}>
              <header>
                <span className="phase-pill">
                  {t(`repairCenter.programStates.${program.state}`)}
                </span>
                <h3>{program.title}</h3>
              </header>
              <p>{program.goal || program.description}</p>
              <p>{program.progress_percent}% · {program.duration_days} {t('repairCenter.days')}</p>
              {program.state === 'proposed' && (
                <div className="repair-actions">
                  <button
                    className="auth-submit"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => approveRepairProgram(client, program.id, false),
                        t('repairCenter.programApproved'),
                      )
                    }
                    type="button"
                  >
                    {t('repairCenter.approve')}
                  </button>
                  <button
                    className="secondary-button"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => approveRepairProgram(client, program.id, true),
                        t('repairCenter.programDeclined'),
                      )
                    }
                    type="button"
                  >
                    {t('repairCenter.decline')}
                  </button>
                </div>
              )}
              {program.state === 'active' && (
                <>
                  <button
                    className="secondary-button"
                    disabled={busy}
                    onClick={() => setActivityProgramId(program.id)}
                    type="button"
                  >
                    {t('repairCenter.addActivity')}
                  </button>
                  {activityProgramId === program.id && (
                    <form
                      className="repair-program-form"
                      onSubmit={(event) =>
                        void submitActivity(event, program.session_id, program.id)
                      }
                    >
                      <label>
                        {t('repairCenter.activityTitle')}
                        <input name="title" required maxLength={120} />
                      </label>
                      <label>
                        {t('repairCenter.activityDescription')}
                        <textarea name="description" maxLength={2000} />
                      </label>
                      <label>
                        {t('repairCenter.activityDay')}
                        <input name="day" type="number" min="1" max={program.duration_days} defaultValue="1" />
                      </label>
                      <label>
                        {t('repairCenter.activityDuration')}
                        <input name="duration" type="number" min="1" max="180" defaultValue="15" />
                      </label>
                      <label>
                        {t('repairCenter.reflectionPrompt')}
                        <textarea name="reflection" maxLength={2000} />
                      </label>
                      <button className="auth-submit" disabled={busy} type="submit">
                        {t('repairCenter.createActivity')}
                      </button>
                    </form>
                  )}
                </>
              )}
            </article>
          ))
        )}
      </section>

      <section className="repair-program-section settings-card">
        <h2>{t('repairCenter.activities')}</h2>
        {repairData.activities.length === 0 ? (
          <p>{t('repairCenter.noActivities')}</p>
        ) : (
          repairData.activities.map((activity) => {
            const approvalCount =
              repairData.approvals.filter((item) => item.activity_id === activity.id).length
            return (
              <article className="repair-program-card" key={activity.id}>
                <header>
                  <span className="phase-pill">
                    {t(`repairCenter.activityStates.${activity.state}`)}
                  </span>
                  <h3>{activity.title}</h3>
                </header>
                <p>{activity.description}</p>
                <p>{t('repairCenter.approvals', { count: approvalCount })}</p>
                {activity.state === 'proposed' && (
                  <button
                    className="auth-submit"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => approveRepairActivity(client, activity.id),
                        t('repairCenter.activityApproved'),
                      )
                    }
                    type="button"
                  >
                    {t('repairCenter.approve')}
                  </button>
                )}
                {activity.state === 'active' && !activity.mission_task_id && (
                  <button
                    className="auth-submit"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        async () => {
                          await createRepairActivityMission(client, activity.id)
                        },
                        t('repairCenter.missionCreated'),
                      )
                    }
                    type="button"
                  >
                    {t('repairCenter.createMission')}
                  </button>
                )}
              </article>
            )
          })
        )}
      </section>
    </section>
  )
}
