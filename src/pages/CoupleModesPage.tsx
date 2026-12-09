import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import {
  cancelModeProposal,
  cancelResume,
  decideMode,
  decideResume,
  pauseGame,
  proposeModes,
  proposeResume,
  type CoupleState,
} from '../features/couple/coupleService'

const availableModes = [
  'sweet',
  'mission',
  'princess',
  'prince',
  'equal',
  'rpg',
  'long_distance',
  'married',
  'repair',
  'custom',
] as const
const permissionModes = ['princess', 'prince', 'equal']

export function CoupleModesPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) return <p role="status">{t('auth.unavailable')}</p>
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at)
    return (
      <section className="auth-page">
        <h1>{t('coupleModes.title')}</h1>
        <Link className="text-link" to="/account/sign-in">
          {t('auth.signIn')}
        </Link>
      </section>
    )
  return (
    <ModesWorkspace
      key={session.user.id}
      client={client}
      userId={session.user.id}
    />
  )
}

function ModesWorkspace({
  client,
  userId,
}: {
  client: NonNullable<ReturnType<typeof useAuth>['client']>
  userId: string
}) {
  const { t } = useTranslation()
  const query = useCouple()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pauseReason, setPauseReason] = useState('')
  async function mutate(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
      await queryClient.invalidateQueries({ queryKey: ['couple'] })
    } catch {
      setError(t('coupleModes.error'))
    } finally {
      setBusy(false)
    }
  }
  if (query.isPending) return <p role="status">{t('auth.loading')}</p>
  if (query.isError || !query.data)
    return <p role="alert">{t('couple.error')}</p>
  if (!query.data.couple || !query.data.settings)
    return (
      <section className="auth-page">
        <h1>{t('coupleModes.title')}</h1>
        <Link className="text-link" to="/couple/invite">
          {t('couple.open')}
        </Link>
      </section>
    )
  const state = query.data
  return (
    <section className="auth-page couple-page">
      <p className="eyebrow">LOVEOS · {t('coupleModes.modes')}</p>
      <h1>{t('coupleModes.title')}</h1>
      <p className="page-intro">{t('coupleModes.intro')}</p>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <ModeProposalForm
        key={`${state.couple.id}:${state.couple.active_modes.join(',')}:${state.couple.permission_lead}`}
        state={state}
        userId={userId}
        busy={busy}
        submit={(modes, lead, name) =>
          mutate(async () => {
            await proposeModes(client, modes, lead, name)
            setMessage(t('coupleModes.proposed'))
          })
        }
      />
      <section className="settings-card couple-card">
        <h2>{t('coupleModes.pending')}</h2>
        {state.modes
          .filter(
            (proposal) =>
              proposal.state === 'pending' || proposal.state === 'expired',
          )
          .map((proposal) => (
            <article className="couple-invitation" key={proposal.id}>
              <p>
                {t('coupleModes.by', { name: proposal.proposer_name ?? '—' })}
              </p>
              <ModeBadges modes={proposal.modes} />
              <p>{t(`coupleModes.status.${proposal.state}`)}</p>
              {proposal.state === 'pending' &&
                (proposal.proposed_by_me ? (
                  <button
                    className="auth-link-button"
                    disabled={busy}
                    onClick={() =>
                      void mutate(() => cancelModeProposal(client, proposal.id))
                    }
                  >
                    {t('coupleModes.cancel')}
                  </button>
                ) : (
                  <div className="couple-actions">
                    <button
                      className="auth-submit"
                      disabled={busy}
                      onClick={() =>
                        void mutate(() => decideMode(client, proposal.id, true))
                      }
                    >
                      {t('coupleModes.approve')}
                    </button>
                    <button
                      className="auth-link-button"
                      disabled={busy}
                      onClick={() =>
                        void mutate(() =>
                          decideMode(client, proposal.id, false),
                        )
                      }
                    >
                      {t('coupleModes.reject')}
                    </button>
                  </div>
                ))}
            </article>
          ))}
        {state.modes.filter(
          (proposal) =>
            proposal.state === 'pending' || proposal.state === 'expired',
        ).length === 0 && <p>{t('coupleModes.none')}</p>}
      </section>
      <PausePanel
        client={client}
        state={state}
        busy={busy}
        reason={pauseReason}
        setReason={setPauseReason}
        mutate={mutate}
      />
      <section className="settings-card couple-card">
        <h2>{t('coupleModes.history')}</h2>
        {state.activity.length === 0 ? (
          <p>{t('coupleModes.noHistory')}</p>
        ) : (
          state.activity.map((item, index) => (
            <p key={`${item.created_at}:${index}`}>
              {t(`coupleModes.events.${item.event_type}`)} · {item.actor_name}
            </p>
          ))
        )}
      </section>
      <Link className="text-link" to="/couple/settings">
        {t('coupleModes.settings')}
      </Link>
      <Link className="text-link" to="/couple/invite">
        {t('couple.open')}
      </Link>
    </section>
  )
}

function ModeProposalForm({
  state,
  userId,
  busy,
  submit,
}: {
  state: CoupleState
  userId: string
  busy: boolean
  submit: (
    modes: string[],
    lead: string | null,
    customName: string | null,
  ) => Promise<void>
}) {
  const { t } = useTranslation()
  const couple = state.couple
  const [selected, setSelected] = useState<string[]>(couple?.active_modes ?? [])
  const [lead, setLead] = useState(couple?.permission_lead ?? userId)
  const [customName, setCustomName] = useState(couple?.custom_mode_name ?? '')
  if (!couple) return null
  const permissionSelected = selected.some(
    (mode) => mode === 'princess' || mode === 'prince',
  )
  const conflict =
    selected.filter((mode) => permissionModes.includes(mode)).length > 1
  function toggle(mode: string, checked: boolean) {
    setSelected((previous) => {
      if (checked && permissionModes.includes(mode))
        return [
          ...previous.filter((item) => !permissionModes.includes(item)),
          mode,
        ]
      return checked
        ? [...previous, mode]
        : previous.filter((item) => item !== mode)
    })
  }
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (conflict) return
    await submit(
      selected,
      selected.includes('princess') || selected.includes('prince')
        ? lead
        : null,
      selected.includes('custom') ? customName.trim() || null : null,
    )
  }
  const partnerName = couple.partner_name ?? t('coupleModes.partner')
  return (
    <form
      className="settings-card couple-card mode-picker"
      onSubmit={(event) => void onSubmit(event)}
    >
      <h2>{t('coupleModes.active')}</h2>
      <ModeBadges modes={couple.active_modes} />
      <div className="mode-grid">
        {availableModes.map((mode) => (
          <label
            className={`mode-option${selected.includes(mode) ? ' is-selected' : ''}`}
            key={mode}
          >
            <input
              type="checkbox"
              checked={selected.includes(mode)}
              onChange={(event) => toggle(mode, event.target.checked)}
            />
            <strong>{t(`coupleModes.${mode}.name`)}</strong>
            <span>{t(`coupleModes.${mode}.description`)}</span>
          </label>
        ))}
      </div>
      <article className="mode-option mode-unavailable">
        <strong>{t('coupleModes.adult')}</strong>
        <span>{t('coupleModes.adultNote')}</span>
      </article>
      {conflict && (
        <p className="auth-error" role="alert">
          {t('coupleModes.conflict')}
        </p>
      )}
      {permissionSelected && (
        <>
          <label>
            {t('coupleModes.permissionLead')}
            <select
              value={lead}
              onChange={(event) => setLead(event.target.value)}
            >
              <option value={userId}>{t('coupleModes.me')}</option>
              <option value={couple.partner_user_id}>{partnerName}</option>
            </select>
          </label>
        </>
      )}
      {selected.includes('custom') && (
        <label>
          {t('coupleModes.customName')}
          <input
            value={customName}
            maxLength={60}
            required
            onChange={(event) => setCustomName(event.target.value)}
          />
        </label>
      )}
      <button className="auth-submit" disabled={busy || conflict} type="submit">
        {t('coupleModes.propose')}
      </button>
    </form>
  )
}

function ModeBadges({ modes }: { modes: string[] }) {
  const { t } = useTranslation()
  return (
    <div className="mode-badges">
      {modes.length ? (
        modes.map((mode) => (
          <span className="phase-pill" key={mode}>
            {t(`coupleModes.${mode}.name`)}
          </span>
        ))
      ) : (
        <span>{t('coupleModes.none')}</span>
      )}
    </div>
  )
}

function PausePanel({
  client,
  state,
  busy,
  reason,
  setReason,
  mutate,
}: {
  client: NonNullable<ReturnType<typeof useAuth>['client']>
  state: CoupleState
  busy: boolean
  reason: string
  setReason: (value: string) => void
  mutate: (action: () => Promise<void>) => Promise<void>
}) {
  const { t } = useTranslation()
  const game = state.game
  if (!game) return null
  return (
    <section className="settings-card couple-card">
      <h2>{t('coupleModes.pause')}</h2>
      <p>
        {game.game_paused
          ? t('coupleModes.gamePaused')
          : t('coupleModes.gameActive')}
      </p>
      {game.my_paused ? <p>{t('coupleModes.myPause')}</p> : null}
      {game.partner_paused ? <p>{t('coupleModes.partnerPause')}</p> : null}
      {!game.my_paused ? (
        <>
          <label>
            {t('coupleModes.pauseReason')}
            <input
              value={reason}
              maxLength={280}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <button
            className="auth-submit"
            disabled={busy}
            onClick={() =>
              void mutate(() => pauseGame(client, reason.trim() || null))
            }
          >
            {t('coupleModes.pauseAction')}
          </button>
        </>
      ) : (
        <button
          className="auth-submit"
          disabled={
            busy ||
            state.resumes.some(
              (proposal) =>
                proposal.proposed_by_me && proposal.state === 'pending',
            )
          }
          onClick={() =>
            void mutate(async () => {
              await proposeResume(client)
            })
          }
        >
          {t('coupleModes.resumeAction')}
        </button>
      )}
      {state.resumes
        .filter(
          (proposal) =>
            proposal.state === 'pending' || proposal.state === 'expired',
        )
        .map((proposal) => (
          <div className="couple-invitation" key={proposal.id}>
            <p>
              {proposal.state === 'expired'
                ? t('coupleModes.expired')
                : proposal.proposed_by_me
                  ? t('coupleModes.resumePending')
                  : t('coupleModes.resumeIncoming')}
            </p>
            {proposal.state === 'pending' &&
              (proposal.proposed_by_me ? (
                <button
                  className="auth-link-button"
                  disabled={busy}
                  onClick={() =>
                    void mutate(() => cancelResume(client, proposal.id))
                  }
                >
                  {t('coupleModes.resumeCancel')}
                </button>
              ) : (
                <div className="couple-actions">
                  <button
                    className="auth-submit"
                    disabled={busy}
                    onClick={() =>
                      void mutate(() => decideResume(client, proposal.id, true))
                    }
                  >
                    {t('coupleModes.resumeAccept')}
                  </button>
                  <button
                    className="auth-link-button"
                    disabled={busy}
                    onClick={() =>
                      void mutate(() =>
                        decideResume(client, proposal.id, false),
                      )
                    }
                  >
                    {t('coupleModes.resumeReject')}
                  </button>
                </div>
              ))}
          </div>
        ))}
    </section>
  )
}
