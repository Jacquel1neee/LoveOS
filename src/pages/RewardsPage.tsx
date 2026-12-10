import { useEffect, useState, type FormEvent } from 'react'
import {
  BookOpen,
  CalendarDays,
  Camera,
  Coffee,
  Film,
  Flower2,
  Gift,
  Heart,
  House,
  MessageCircleHeart,
  Music2,
  Sparkles,
  Star,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { useCouple } from '../features/couple/useCouple'
import { useWalletOverview } from '../features/wallet/useWallet'
import {
  archiveCoupleReward,
  acceptRewardRedemption,
  cancelRewardRedemption,
  confirmRewardRedemption,
  createCoupleReward,
  duplicateCoupleReward,
  expireRewardRedemptions,
  importRewardTemplate,
  redeemCoupleReward,
  rejectRewardRedemption,
  refundRewardRedemption,
  setCoupleRewardEnabled,
  submitRewardFulfillment,
  updateCoupleReward,
  type CoupleReward,
  type RewardFields,
  type RewardTemplate,
} from '../features/rewards/rewardService'
import { useRewards } from '../features/rewards/useRewards'

const categories = [
  'daily_affection',
  'romantic_activities',
  'special_privileges',
  'household_rewards',
  'entertainment',
  'relationship_repair',
  'game_vouchers',
  'virtual_collectibles',
  'lifestyle',
  'custom_rewards',
] as const

const rarities = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'seasonal',
  'limited',
] as const

const rewardIcons: Record<string, LucideIcon> = {
  heart: Heart,
  coffee: Coffee,
  book: BookOpen,
  sparkles: Sparkles,
  flower: Flower2,
  meal: Utensils,
  film: Film,
  home: House,
  calendar: CalendarDays,
  gift: Gift,
  star: Star,
  camera: Camera,
  music: Music2,
  message: MessageCircleHeart,
}

const emptyDraft = (responsibleUserId: string): RewardFields => ({
  templateId: null,
  responsibleUserId,
  name: '',
  description: '',
  category: 'custom_rewards',
  icon: 'heart',
  priceLc: 500,
  stockQuantity: null,
  unlimitedStock: true,
  rarity: 'common',
  startsOn: null,
  expiresOn: null,
  redemptionInstructions: '',
  fulfillmentRequirements: '',
  requiresConsent: true,
  consentRequirements: '',
})

export function RewardsPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) {
    return (
      <section className="auth-page">
        <h1>{t('market.title')}</h1>
        <p role="status">{t('auth.unavailable')}</p>
      </section>
    )
  }
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('market.title')}</h1>
        <p>{t('market.signIn')}</p>
        <Link className="text-link" to="/account/sign-in">
          {t('auth.signIn')}
        </Link>
      </section>
    )
  }
  return (
    <RewardsWorkspace
      client={client}
      userId={session.user.id}
      key={session.user.id}
    />
  )
}

function RewardsWorkspace({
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
  const coupleId = couple?.id ?? null
  const rewardsQuery = useRewards(client, userId, coupleId)
  const walletQuery = useWalletOverview(client, coupleId)
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [fulfillmentId, setFulfillmentId] = useState<string | null>(null)
  const [fulfillmentNotes, setFulfillmentNotes] = useState('')

  useEffect(() => {
    if (!client || !coupleId) return
    void expireRewardRedemptions(client)
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: ['couple-rewards', userId, coupleId],
        })
        void queryClient.invalidateQueries({
          queryKey: ['wallet-overview', coupleId],
        })
      })
      .catch(() => undefined)
  }, [client, coupleId, queryClient, userId])

  if (coupleQuery.isPending) return <p role="status">{t('auth.loading')}</p>
  if (coupleQuery.isError || !coupleQuery.data)
    return <p role="alert">{t('couple.error')}</p>
  if (!couple) {
    return (
      <section className="auth-page couple-page">
        <h1>{t('market.title')}</h1>
        <p>{t('market.noCouple')}</p>
        <Link className="text-link" to="/couple/invite">
          {t('missions.openCouple')}
        </Link>
      </section>
    )
  }
  const activeCouple = couple

  const missionMode =
    activeCouple.active_modes.includes('mission') ||
    activeCouple.active_modes.includes('rpg')
  if (!missionMode) {
    return (
      <section className="auth-page couple-page">
        <h1>{t('market.title')}</h1>
        <p>{t('market.noMode')}</p>
        <Link className="text-link" to="/couple/modes">
          {t('market.openModes')}
        </Link>
      </section>
    )
  }
  if (rewardsQuery.isPending || walletQuery.isPending)
    return <p role="status">{t('auth.loading')}</p>
  if (rewardsQuery.isError || !rewardsQuery.data || walletQuery.isError)
    return <p role="alert">{t('market.loadError')}</p>

  const paused = coupleQuery.data.game?.game_paused ?? false
  const canManage =
    !activeCouple.permission_lead || activeCouple.permission_lead === userId
  const wallets = walletQuery.data ?? []
  const personalWallet = wallets.find(
    (wallet) => wallet.wallet_type === 'personal' && wallet.owner_user_id === userId,
  )
  const visibleRewards = rewardsQuery.data.rewards.filter((reward) => {
    const categoryMatches =
      categoryFilter === 'all' || reward.category === categoryFilter
    const query = search.trim().toLocaleLowerCase()
    const searchMatches =
      !query ||
      reward.name.toLocaleLowerCase().includes(query) ||
      reward.description.toLocaleLowerCase().includes(query)
    return categoryMatches && searchMatches
  })

  async function refreshRewards() {
    await queryClient.invalidateQueries({
      queryKey: ['couple-rewards', userId, activeCouple.id],
    })
    await queryClient.invalidateQueries({
      queryKey: ['wallet-overview', activeCouple.id],
    })
  }

  async function redeemReward(reward: CoupleReward) {
    if (!window.confirm(t('market.redeemConfirm', { name: reward.name, price: reward.price_lc }))) {
      return
    }
    await runAction(
      async () => {
        await redeemCoupleReward(client, reward.id, crypto.randomUUID())
      },
      t('market.redeemSuccess'),
    )
  }

  async function transitionRedemption(
    action: () => Promise<void>,
    message: string,
  ) {
    await runAction(action, message)
  }

  async function runAction(action: () => Promise<void>, message: string) {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await action()
      await refreshRewards()
      setSuccess(message)
    } catch {
      setError(t('market.actionError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleImport(template: RewardTemplate) {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const importedId = await importRewardTemplate(
        client,
        template.id,
        i18n.resolvedLanguage ?? i18n.language,
        activeCouple.partner_user_id,
      )
      await refreshRewards()
      setEditingId(importedId)
      setSuccess(t('market.importSuccess'))
    } catch {
      setError(t('market.actionError'))
    } finally {
      setBusy(false)
    }
  }

  async function saveReward(fields: RewardFields, rewardId: string | null) {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      if (rewardId) {
        await updateCoupleReward(client, rewardId, fields)
        setSuccess(t('market.updateSuccess'))
      } else {
        await createCoupleReward(client, fields)
        setSuccess(t('market.createSuccess'))
        setCreating(false)
      }
      setEditingId(null)
      await refreshRewards()
    } catch {
      setError(t('market.actionError'))
    } finally {
      setBusy(false)
    }
  }

  async function duplicateReward(reward: CoupleReward) {
    await runAction(
      async () => {
        const id = await duplicateCoupleReward(
          client,
          reward.id,
          `${reward.name} (${t('market.copySuffix')})`,
        )
        setEditingId(id)
      },
      t('market.duplicateSuccess'),
    )
  }

  const responsibleNames = {
    [userId]: t('market.me'),
    [activeCouple.partner_user_id]: t('market.partner'),
  }

  return (
    <section className="auth-page couple-page rewards-page">
      <p className="eyebrow">LOVEOS · LC</p>
      <header className="reward-page-heading">
        <div>
          <h1>{t('market.title')}</h1>
          <p className="page-intro">{t('market.intro')}</p>
        </div>
        <div className="reward-balance" aria-label={t('wallet.personal')}>
          <span>{t('wallet.personal')}</span>
          <strong>
            {personalWallet
              ? new Intl.NumberFormat().format(personalWallet.available_balance)
              : '—'}{' '}
            LC
          </strong>
          <Link className="text-link" to="/wallet">
            {t('wallet.title')}
          </Link>
        </div>
      </header>

      <p className="reward-readonly-note" role="status">
        {t('market.readOnlyRedemption')}
      </p>
      {paused && (
        <p className="mission-pause-note" role="status">
          {t('market.paused')}
        </p>
      )}
      {!canManage && (
        <p className="mission-note" role="status">
          {t('market.notManager')}
        </p>
      )}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {success && <p className="wallet-success" role="status">{success}</p>}

      {canManage && (
        <div className="reward-manager-actions">
          <button
            className="auth-submit"
            disabled={paused || busy}
            onClick={() => setCreating((current) => !current)}
            type="button"
          >
            {t(creating ? 'market.cancel' : 'market.createCustom')}
          </button>
        </div>
      )}
      {creating && canManage && (
        <RewardForm
          key="new-reward"
          busy={busy}
          initial={emptyDraft(activeCouple.partner_user_id)}
          onCancel={() => setCreating(false)}
          onSave={(fields) => saveReward(fields, null)}
          userId={userId}
          partnerUserId={activeCouple.partner_user_id}
        />
      )}

      <section className="reward-template-section settings-card couple-card">
        <div className="reward-section-heading">
          <div>
            <h2>{t('market.templates')}</h2>
            <p>{t('market.templateHint')}</p>
          </div>
        </div>
        {rewardsQuery.data.templates.length === 0 ? (
          <p>{t('market.noTemplates')}</p>
        ) : (
          <div className="reward-template-grid">
            {rewardsQuery.data.templates.map((template) => {
              const name = localized(
                template.name_i18n,
                i18n.resolvedLanguage ?? i18n.language,
              )
              const description = localized(
                template.description_i18n,
                i18n.resolvedLanguage ?? i18n.language,
              )
              const Icon = rewardIcons[template.icon] ?? Gift
              return (
                <article className="reward-template-card" key={template.id}>
                  <span className="reward-icon"><Icon size={20} /></span>
                  <div className="reward-template-copy">
                    <strong>{name}</strong>
                    <p>{description}</p>
                    <small>
                      {t(`market.categories.${template.category}`)} ·{' '}
                      {t(`market.rarities.${template.rarity}`)} ·{' '}
                      {t('market.points', { count: template.price_lc })}
                    </small>
                  </div>
                  <button
                    className="secondary-button"
                    disabled={paused || busy || !canManage}
                    onClick={() => void handleImport(template)}
                    type="button"
                  >
                    {t('market.import')}
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="reward-redemptions-section settings-card couple-card">
        <div className="reward-section-heading">
          <div>
            <h2>{t('market.redemptionRequests')}</h2>
            <p>{t('market.redemptionHint')}</p>
          </div>
        </div>
        {rewardsQuery.data.redemptions.length === 0 ? (
          <p className="reward-empty">{t('market.noRedemptions')}</p>
        ) : (
          <div className="reward-redemption-list">
            {rewardsQuery.data.redemptions.map((redemption) => {
              const incoming = redemption.responsible_user_id === userId
              const outgoing = redemption.requester_user_id === userId
              return (
                <article className="reward-redemption-card" key={redemption.id}>
                  <header>
                    <div>
                      <span className="phase-pill">
                        {t(`market.redemptionStates.${redemption.state}`)}
                      </span>
                      <h3>{redemption.snapshot_name}</h3>
                    </div>
                    <strong>{t('market.points', { count: redemption.snapshot_price_lc })}</strong>
                  </header>
                  <p>{redemption.snapshot_description}</p>
                  {redemption.snapshot_consent_requirements && (
                    <p className="reward-consent-note">
                      {redemption.snapshot_consent_requirements}
                    </p>
                  )}
                  {redemption.fulfillment_notes && (
                    <p>{t('market.fulfillmentNotes')}: {redemption.fulfillment_notes}</p>
                  )}
                  <p className="reward-redemption-meta">
                    {t(incoming ? 'market.incomingRequest' : 'market.outgoingRequest')}
                  </p>
                  <div className="reward-card-actions">
                    {incoming && redemption.state === 'requested' && (
                      <>
                        <button
                          className="auth-submit"
                          disabled={busy || paused}
                          onClick={() => void transitionRedemption(
                            () => acceptRewardRedemption(client, redemption.id),
                            t('market.acceptedSuccess'),
                          )}
                          type="button"
                        >
                          {t('market.accept')}
                        </button>
                        <button
                          className="secondary-button"
                          disabled={busy}
                          onClick={() => void transitionRedemption(
                            () => rejectRewardRedemption(client, redemption.id),
                            t('market.rejectedSuccess'),
                          )}
                          type="button"
                        >
                          {t('market.reject')}
                        </button>
                      </>
                    )}
                    {incoming && redemption.state === 'accepted' && fulfillmentId !== redemption.id && (
                      <>
                        <button
                          className="secondary-button"
                          disabled={busy || paused}
                          onClick={() => setFulfillmentId(redemption.id)}
                          type="button"
                        >
                          {t('market.submitFulfillment')}
                        </button>
                        <button
                          className="secondary-button"
                          disabled={busy}
                          onClick={() => void transitionRedemption(
                            () => rejectRewardRedemption(client, redemption.id),
                            t('market.rejectedSuccess'),
                          )}
                          type="button"
                        >
                          {t('market.reject')}
                        </button>
                      </>
                    )}
                    {fulfillmentId === redemption.id && (
                      <form
                        className="reward-fulfillment-form"
                        onSubmit={(event) => {
                          event.preventDefault()
                          void transitionRedemption(
                            () => submitRewardFulfillment(client, redemption.id, fulfillmentNotes),
                            t('market.fulfillmentSuccess'),
                          ).finally(() => {
                            setFulfillmentId(null)
                            setFulfillmentNotes('')
                          })
                        }}
                      >
                        <label>
                          {t('market.fulfillmentNotes')}
                          <textarea
                            required
                            maxLength={2000}
                            value={fulfillmentNotes}
                            onChange={(event) => setFulfillmentNotes(event.target.value)}
                          />
                        </label>
                        <button className="auth-submit" disabled={busy} type="submit">
                          {t('market.submitFulfillment')}
                        </button>
                      </form>
                    )}
                    {outgoing && ['requested', 'accepted', 'fulfillment_submitted'].includes(redemption.state) && (
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => void transitionRedemption(
                          () => cancelRewardRedemption(client, redemption.id),
                          t('market.cancelledSuccess'),
                        )}
                        type="button"
                      >
                        {t('market.cancel')}
                      </button>
                    )}
                    {outgoing && redemption.state === 'fulfillment_submitted' && (
                      <button
                        className="auth-submit"
                        disabled={busy || paused}
                        onClick={() => void transitionRedemption(
                          () => confirmRewardRedemption(client, redemption.id),
                          t('market.fulfilledSuccess'),
                        )}
                        type="button"
                      >
                        {t('market.confirmFulfillment')}
                      </button>
                    )}
                    {redemption.state === 'fulfilled' && (incoming || outgoing) && (
                      <button
                        className="secondary-button"
                        disabled={busy || paused}
                        onClick={() => void transitionRedemption(
                          () => refundRewardRedemption(client, redemption.id),
                          t('market.refundSuccess'),
                        )}
                        type="button"
                      >
                        {t('market.refund')}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="reward-list-section">
        <div className="reward-list-heading">
          <h2>{t('market.manage')}</h2>
          <div className="reward-filter-grid">
            <label>
              {t('market.search')}
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label>
              {t('market.category')}
              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
              >
                <option value="all">{t('market.allCategories')}</option>
                {categories.map((category) => (
                  <option value={category} key={category}>
                    {t(`market.categories.${category}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        {visibleRewards.length === 0 ? (
          <p className="settings-card reward-empty">{t('market.noRewards')}</p>
        ) : (
          <div className="reward-card-grid">
            {visibleRewards.map((reward) => {
              const status = rewardStatus(reward)
              const Icon = rewardIcons[reward.icon] ?? Gift
              return (
                <article className="settings-card couple-card reward-card" key={reward.id}>
                  <header className="reward-card-heading">
                    <span className="reward-icon"><Icon size={22} /></span>
                    <div>
                      <span className={`phase-pill reward-state reward-state-${status}`}>
                        {t(`market.${status}`)}
                      </span>
                      <h3>{reward.name}</h3>
                    </div>
                  </header>
                  <p>{reward.description}</p>
                  <dl className="reward-details">
                    <div>
                      <dt>{t('market.category')}</dt>
                      <dd>{t(`market.categories.${reward.category}`)}</dd>
                    </div>
                    <div>
                      <dt>{t('market.rarity')}</dt>
                      <dd>{t(`market.rarities.${reward.rarity}`)}</dd>
                    </div>
                    <div>
                      <dt>{t('market.price')}</dt>
                      <dd>{t('market.points', { count: reward.price_lc })}</dd>
                    </div>
                    <div>
                      <dt>{t('market.stock')}</dt>
                      <dd>
                        {reward.unlimited_stock
                          ? t('market.unlimited')
                          : t('market.finiteStock', { count: reward.stock_quantity })}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('market.responsible')}</dt>
                      <dd>{responsibleNames[reward.responsible_user_id] ?? t('market.partner')}</dd>
                    </div>
                    {reward.starts_on && (
                      <div><dt>{t('market.startsOn')}</dt><dd>{reward.starts_on}</dd></div>
                    )}
                    {reward.expires_on && (
                      <div><dt>{t('market.expiresOn')}</dt><dd>{reward.expires_on}</dd></div>
                    )}
                  </dl>
                  {reward.requires_consent && (
                    <p className="reward-consent-note">
                      {reward.consent_requirements}
                    </p>
                  )}
                  {(reward.redemption_instructions || reward.fulfillment_requirements) && (
                    <details className="reward-more-details">
                      <summary>{t('market.instructions')}</summary>
                      {reward.redemption_instructions && <p>{reward.redemption_instructions}</p>}
                      {reward.fulfillment_requirements && <p>{reward.fulfillment_requirements}</p>}
                    </details>
                  )}
                  {rewardStatus(reward) === 'enabled' && !paused && (
                    <button
                      className="auth-submit"
                      disabled={busy}
                      onClick={() => void redeemReward(reward)}
                      type="button"
                    >
                      {t('market.redeem', { price: reward.price_lc })}
                    </button>
                  )}
                  {canManage && !paused && reward.archived_at === null && (
                    <div className="reward-card-actions">
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => setEditingId((current) => current === reward.id ? null : reward.id)}
                        type="button"
                      >
                        {t(editingId === reward.id ? 'market.cancel' : 'market.edit')}
                      </button>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => void duplicateReward(reward)}
                        type="button"
                      >
                        {t('market.duplicate')}
                      </button>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => void runAction(
                          () => setCoupleRewardEnabled(client, reward.id, !reward.is_enabled),
                          t(reward.is_enabled ? 'market.disableSuccess' : 'market.enableSuccess'),
                        )}
                        type="button"
                      >
                        {t(reward.is_enabled ? 'market.disable' : 'market.enable')}
                      </button>
                      <button
                        className="text-link reward-archive-button"
                        disabled={busy}
                        onClick={() => void runAction(
                          () => archiveCoupleReward(client, reward.id),
                          t('market.archiveSuccess'),
                        )}
                        type="button"
                      >
                        {t('market.archive')}
                      </button>
                    </div>
                  )}
                  {editingId === reward.id && canManage && !paused && (
                    <RewardForm
                      key={reward.id}
                      busy={busy}
                      initial={rewardToFields(reward)}
                      onCancel={() => setEditingId(null)}
                      onSave={(fields) => saveReward(fields, reward.id)}
                      userId={userId}
                      partnerUserId={activeCouple.partner_user_id}
                    />
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </section>
  )
}

function RewardForm({
  busy,
  initial,
  onCancel,
  onSave,
  userId,
  partnerUserId,
}: {
  busy: boolean
  initial: RewardFields
  onCancel: () => void
  onSave: (fields: RewardFields) => Promise<void>
  userId: string
  partnerUserId: string
}) {
  const { t } = useTranslation()
  const [fields, setFields] = useState(initial)
  const [formError, setFormError] = useState('')

  function setField<K extends keyof RewardFields>(key: K, value: RewardFields[K]) {
    setFields((current) => ({ ...current, [key]: value }))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    if (!fields.unlimitedStock && fields.stockQuantity === null) {
      setFormError(t('market.invalidFields'))
      return
    }
    if (
      fields.startsOn &&
      fields.expiresOn &&
      fields.expiresOn < fields.startsOn
    ) {
      setFormError(t('market.invalidFields'))
      return
    }
    await onSave(fields)
  }

  return (
    <form className="settings-card reward-form" onSubmit={(event) => void submit(event)}>
      <h3>{initial.templateId ? t('market.edit') : t('market.createCustom')}</h3>
      <p>{t('market.currentTerms')}</p>
      {formError && <p role="alert" className="auth-error">{formError}</p>}
      <div className="reward-form-grid">
        <label>
          {t('market.name')}
          <input
            required
            maxLength={80}
            value={fields.name}
            onChange={(event) => setField('name', event.target.value)}
          />
        </label>
        <label>
          {t('market.category')}
          <select
            value={fields.category}
            onChange={(event) => setField('category', event.target.value)}
          >
            {categories.map((category) => (
              <option value={category} key={category}>
                {t(`market.categories.${category}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="reward-form-wide">
          {t('market.description')}
          <textarea
            required
            maxLength={1000}
            rows={3}
            value={fields.description}
            onChange={(event) => setField('description', event.target.value)}
          />
        </label>
        <label>
          {t('market.icon')}
          <select
            value={fields.icon}
            onChange={(event) => setField('icon', event.target.value)}
          >
            {Object.keys(rewardIcons).map((icon) => (
              <option value={icon} key={icon}>{t(`market.icons.${icon}`)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('market.price')}
          <input
            type="number"
            min={1}
            max={1_000_000}
            step={1}
            required
            value={fields.priceLc}
            onChange={(event) => setField('priceLc', Number(event.target.value))}
          />
        </label>
        <label>
          {t('market.rarity')}
          <select
            value={fields.rarity}
            onChange={(event) => setField('rarity', event.target.value)}
          >
            {rarities.map((rarity) => (
              <option value={rarity} key={rarity}>
                {t(`market.rarities.${rarity}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('market.responsible')}
          <select
            value={fields.responsibleUserId}
            onChange={(event) => setField('responsibleUserId', event.target.value)}
          >
            <option value={partnerUserId}>{t('market.partner')}</option>
            <option value={userId}>{t('market.me')}</option>
          </select>
        </label>
        <label className="reward-stock-check">
          <input
            type="checkbox"
            checked={fields.unlimitedStock}
            onChange={(event) => setField('unlimitedStock', event.target.checked)}
          />
          {t('market.unlimitedStock')}
        </label>
        {!fields.unlimitedStock && (
          <label>
            {t('market.stock')}
            <input
              type="number"
              min={0}
              max={1_000_000}
              step={1}
              required
              value={fields.stockQuantity ?? ''}
              onChange={(event) =>
                setField(
                  'stockQuantity',
                  event.target.value === '' ? null : Number(event.target.value),
                )
              }
            />
          </label>
        )}
        <label>
          {t('market.startsOn')}
          <input
            type="date"
            value={fields.startsOn ?? ''}
            onChange={(event) => setField('startsOn', event.target.value || null)}
          />
        </label>
        <label>
          {t('market.expiresOn')}
          <input
            type="date"
            min={fields.startsOn ?? undefined}
            value={fields.expiresOn ?? ''}
            onChange={(event) => setField('expiresOn', event.target.value || null)}
          />
        </label>
        <label className="reward-form-wide">
          {t('market.fulfillment')}
          <textarea
            maxLength={1000}
            rows={2}
            value={fields.fulfillmentRequirements}
            onChange={(event) => setField('fulfillmentRequirements', event.target.value)}
          />
        </label>
        <label className="reward-form-wide">
          {t('market.instructions')}
          <textarea
            maxLength={2000}
            rows={2}
            value={fields.redemptionInstructions}
            onChange={(event) => setField('redemptionInstructions', event.target.value)}
          />
        </label>
        <label className="reward-stock-check reward-form-wide">
          <input
            type="checkbox"
            checked={fields.requiresConsent}
            onChange={(event) => setField('requiresConsent', event.target.checked)}
          />
          {t('market.requiresConsent')}
        </label>
        {fields.requiresConsent && (
          <label className="reward-form-wide">
            {t('market.consentRequirements')}
            <textarea
              required
              maxLength={1000}
              rows={2}
              value={fields.consentRequirements}
              onChange={(event) => setField('consentRequirements', event.target.value)}
            />
          </label>
        )}
      </div>
      <div className="reward-form-actions">
        <button className="secondary-button" disabled={busy} onClick={onCancel} type="button">
          {t('market.cancel')}
        </button>
        <button className="auth-submit" disabled={busy || !fields.name.trim()} type="submit">
          {busy ? t('market.creating') : initial.templateId ? t('market.save') : t('market.create')}
        </button>
      </div>
    </form>
  )
}

function rewardToFields(reward: CoupleReward): RewardFields {
  return {
    templateId: reward.source_template_id,
    responsibleUserId: reward.responsible_user_id,
    name: reward.name,
    description: reward.description,
    category: reward.category,
    icon: reward.icon,
    priceLc: reward.price_lc,
    stockQuantity: reward.stock_quantity,
    unlimitedStock: reward.unlimited_stock,
    rarity: reward.rarity,
    startsOn: reward.starts_on,
    expiresOn: reward.expires_on,
    redemptionInstructions: reward.redemption_instructions,
    fulfillmentRequirements: reward.fulfillment_requirements,
    requiresConsent: reward.requires_consent,
    consentRequirements: reward.consent_requirements,
  }
}

function localized(values: Record<string, string>, language: string | undefined) {
  return values[language ?? ''] ?? values.en ?? Object.values(values)[0] ?? ''
}

function rewardStatus(reward: CoupleReward) {
  if (reward.archived_at) return 'archived'
  if (reward.expires_on && reward.expires_on < localDate()) return 'expired'
  if (reward.starts_on && reward.starts_on > localDate()) return 'scheduled'
  if (!reward.unlimited_stock && reward.stock_quantity === 0) return 'unavailable'
  return reward.is_enabled ? 'enabled' : 'disabled'
}

function localDate() {
  const date = new Date()
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}
