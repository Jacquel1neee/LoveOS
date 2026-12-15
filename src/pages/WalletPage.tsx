import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowUpRight, Coins, Gift, Heart } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useAuth } from '../features/auth/AuthContext'
import { uxCopy } from '../locales/ux'
import { useCouple } from '../features/couple/useCouple'
import { useWalletOverview, useWalletTransactions } from '../features/wallet/useWallet'
import {
  contributeToSharedWallet,
  giftLoveCoins,
  type Wallet,
  type WalletHistoryFilter,
  type WalletTransaction,
  type WalletTransactionType,
} from '../features/wallet/walletService'

const transactionTypes: WalletTransactionType[] = [
  'mission_reward',
  'mission_bonus',
  'gift_sent',
  'gift_received',
  'shared_contribution_out',
  'shared_contribution_in',
]

type WalletOperation =
  | { kind: 'gift'; amount: number; message: string; key: string }
  | { kind: 'contribute'; amount: number; message: string; key: string }

export function WalletPage() {
  const { t } = useTranslation()
  const { client, session, loading } = useAuth()
  if (!client) {
    return (
      <section className="auth-page">
        <h1>{t('wallet.title')}</h1>
        <p role="status">{t('auth.unavailable')}</p>
      </section>
    )
  }
  if (loading) return <p role="status">{t('auth.loading')}</p>
  if (!session?.user.email_confirmed_at) {
    return (
      <section className="auth-page">
        <h1>{t('wallet.title')}</h1>
        <p>{t('wallet.signIn')}</p>
        <Link className="text-link" to="/account/sign-in">
          {t('auth.signIn')}
        </Link>
      </section>
    )
  }
  return (
    <WalletWorkspace
      client={client}
      userId={session.user.id}
      key={session.user.id}
    />
  )
}

function WalletWorkspace({
  client,
  userId,
}: {
  client: SupabaseClient
  userId: string
}) {
  const { t, i18n } = useTranslation()
  const copy = uxCopy(i18n.resolvedLanguage)
  const queryClient = useQueryClient()
  const coupleQuery = useCouple()
  const couple = coupleQuery.data?.couple
  const coupleId = couple?.id ?? null
  useEffect(() => {
    if (coupleQuery.isPending || coupleId) return
    queryClient.removeQueries({ queryKey: ['wallet-overview'] })
    queryClient.removeQueries({ queryKey: ['wallet-transactions'] })
  }, [coupleId, coupleQuery.isPending, queryClient])
  const walletQuery = useWalletOverview(client, couple?.id ?? null)
  const [page, setPage] = useState(0)
  const [transactionType, setTransactionType] =
    useState<WalletHistoryFilter['transactionType']>('all')
  const [from, setFrom] = useState('')
  const [through, setThrough] = useState('')
  const [giftAmount, setGiftAmount] = useState('')
  const [giftMessage, setGiftMessage] = useState('')
  const [contributionAmount, setContributionAmount] = useState('')
  const [contributionMessage, setContributionMessage] = useState('')
  const [pendingOperation, setPendingOperation] =
    useState<WalletOperation | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [expandedTransaction, setExpandedTransaction] = useState<string | null>(
    null,
  )

  const historyFilter: WalletHistoryFilter = { page, transactionType, from, through }
  const historyQuery = useWalletTransactions(
    client,
    couple?.id ?? null,
    historyFilter,
  )

  if (coupleQuery.isPending) return <p role="status">{t('auth.loading')}</p>
  if (coupleQuery.isError) return <p role="alert">{t('couple.error')}</p>
  if (!couple) {
    return (
      <section className="auth-page">
        <h1>{t('wallet.title')}</h1>
        <p>{t('wallet.noCouple')}</p>
        <Link className="text-link" to="/couple/invite">
          {t('missions.openCouple')}
        </Link>
      </section>
    )
  }

  const gameMode =
    couple.active_modes.includes('mission') || couple.active_modes.includes('rpg')
  if (!gameMode) {
    return (
      <section className="auth-page">
        <h1>{t('wallet.title')}</h1>
        <p>{t('wallet.noMode')}</p>
        <Link className="text-link" to="/couple/modes">
          {t('wallet.openModes')}
        </Link>
      </section>
    )
  }
  if (walletQuery.isPending) {
    return (
      <div className="wallet-skeleton" aria-label={t('auth.loading')} aria-busy="true">
        <span />
        <span />
        <span />
      </div>
    )
  }
  if (walletQuery.isError || !walletQuery.data)
    return <p role="alert">{t('wallet.loadError')}</p>

  const wallets = walletQuery.data
  const personal = wallets.find(
    (wallet) => wallet.wallet_type === 'personal' && wallet.owner_user_id === userId,
  )
  const shared = wallets.find((wallet) => wallet.wallet_type === 'shared')
  if (!personal || !shared) {
    return (
      <section className="auth-page">
        <h1>{t('wallet.title')}</h1>
        <p role="alert">{t('wallet.emptyWallets')}</p>
      </section>
    )
  }

  const paused = coupleQuery.data.game?.game_paused ?? false
  const totalEarned = wallets.reduce((total, wallet) => total + wallet.total_earned, 0)
  const totalSpent = wallets.reduce((total, wallet) => total + wallet.total_spent, 0)
  const totalReceived = wallets.reduce(
    (total, wallet) => total + wallet.total_received,
    0,
  )

  function prepareOperation(
    kind: WalletOperation['kind'],
    rawAmount: string,
    message: string,
  ) {
    setError('')
    setSuccess('')
    const amount = Number(rawAmount)
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 10_000) {
      setError(t('wallet.invalidAmount'))
      return
    }
    setPendingOperation({ kind, amount, message: message.trim(), key: crypto.randomUUID() })
  }

  async function confirmOperation() {
    if (!pendingOperation || !couple) return
    setBusy(true)
    setError('')
    try {
      if (pendingOperation.kind === 'gift') {
        await giftLoveCoins(
          client,
          couple.partner_user_id,
          pendingOperation.amount,
          pendingOperation.message,
          pendingOperation.key,
        )
        setSuccess(t('wallet.successGift'))
        setGiftAmount('')
        setGiftMessage('')
      } else {
        await contributeToSharedWallet(
          client,
          pendingOperation.amount,
          pendingOperation.message,
          pendingOperation.key,
        )
        setSuccess(t('wallet.successContribution'))
        setContributionAmount('')
        setContributionMessage('')
      }
      setPendingOperation(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wallet-overview', couple.id] }),
        queryClient.invalidateQueries({ queryKey: ['wallet-transactions', couple.id] }),
      ])
    } catch (cause) {
      const message = getErrorMessage(cause).toLowerCase()
      setError(
        message.includes('insufficient')
          ? t('wallet.insufficient')
          : t('wallet.operationError'),
      )
    } finally {
      setBusy(false)
    }
  }

  const pageCount = Math.max(
    1,
    Math.ceil((historyQuery.data?.total ?? 0) / (historyQuery.data?.pageSize ?? 25)),
  )

  return (
    <div className="page-stack wallet-page">
      <header className="wallet-heading">
        <p className="eyebrow">LOVEOS · LC</p>
        <h1>{t('wallet.title')}</h1>
        <p className="page-intro">{t('wallet.intro')}</p>
      </header>

      {paused && <p className="wallet-notice">{t('wallet.paused')}</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {success && <p className="wallet-success" role="status">{success}</p>}

      <section className="wallet-balance-grid" aria-label={t('wallet.title')}>
        <WalletBalanceCard wallet={personal} title={t('wallet.personal')} />
        <WalletBalanceCard wallet={shared} title={t('wallet.shared')} />
      </section>
      <p className="wallet-zero">{t('wallet.reservedNote')}</p>

      {personal.available_balance === 0 && (
        <p className="wallet-zero">{t('wallet.zeroBalance')}</p>
      )}

      <details className="settings-card love-quick-advanced love-wallet-stats"><summary>{copy.statistics}</summary>
      <section className="wallet-period-grid" aria-label={t('wallet.history')}>
        {(['daily', 'weekly', 'monthly'] as const).map((period) => (
          <article className="settings-card wallet-period" key={period}>
            <h2>{t(`wallet.${period}`)}</h2>
            <p>
              {t('wallet.earned')}:{' '}
              {formatPoints(
                wallets.reduce(
                  (total, wallet) => total + wallet[`${period}_earned`],
                  0,
                ),
              )}{' '}
              LC
            </p>
            <p>
              {t('wallet.spent')}:{' '}
              {formatPoints(
                wallets.reduce(
                  (total, wallet) => total + wallet[`${period}_spent`],
                  0,
                ),
              )}{' '}
              LC
            </p>
          </article>
        ))}
      </section>

      <section className="settings-card wallet-totals">
        <h2>{t('wallet.history')}</h2>
        <div>
          <span>{t('wallet.totalEarned')}: {formatPoints(totalEarned)} LC</span>
          <span>{t('wallet.totalSpent')}: {formatPoints(totalSpent)} LC</span>
          <span>{t('wallet.totalReceived')}: {formatPoints(totalReceived)} LC</span>
        </div>
      </section>

      </details>
      <section className="wallet-actions">
        <form
          className="settings-card wallet-action-card"
          onSubmit={(event) => {
            event.preventDefault()
            prepareOperation('gift', giftAmount, giftMessage)
          }}
        >
          <h2><Gift size={18} /> {t('wallet.giftTitle')}</h2>
          <p>{t('wallet.giftHint')}</p>
          <label>
            {t('wallet.amount')}
            <input
              type="number"
              min={1}
              max={10_000}
              step={1}
              required
              value={giftAmount}
              onChange={(event) => setGiftAmount(event.target.value)}
              disabled={paused || busy}
            />
          </label>
          <div className="love-quick-options" role="group" aria-label={t('wallet.amount')}>
            {[5, 10, 20, 50].map((amount) => <button key={amount} type="button" className="love-quick-chip" aria-pressed={giftAmount === String(amount)} disabled={paused || busy} onClick={() => setGiftAmount(String(amount))}>{amount} LC</button>)}
          </div>
          <label>
            {t('wallet.greeting')}
            <textarea
              maxLength={280}
              rows={2}
              value={giftMessage}
              onChange={(event) => setGiftMessage(event.target.value)}
              disabled={paused || busy}
            />
          </label>
          <button className="primary-button" disabled={paused || busy} type="submit">
            {t('wallet.gift')}
          </button>
        </form>

        <form
          className="settings-card wallet-action-card"
          onSubmit={(event) => {
            event.preventDefault()
            prepareOperation('contribute', contributionAmount, contributionMessage)
          }}
        >
          <h2><Heart size={18} /> {t('wallet.contributeTitle')}</h2>
          <p>{t('wallet.contributeHint')}</p>
          <label>
            {t('wallet.amount')}
            <input
              type="number"
              min={1}
              max={10_000}
              step={1}
              required
              value={contributionAmount}
              onChange={(event) => setContributionAmount(event.target.value)}
              disabled={paused || busy}
            />
          </label>
          <div className="love-quick-options" role="group" aria-label={t('wallet.amount')}>
            {[5, 10, 20, 50].map((amount) => <button key={amount} type="button" className="love-quick-chip" aria-pressed={contributionAmount === String(amount)} disabled={paused || busy} onClick={() => setContributionAmount(String(amount))}>{amount} LC</button>)}
          </div>
          <label>
            {t('wallet.greeting')}
            <textarea
              maxLength={280}
              rows={2}
              value={contributionMessage}
              onChange={(event) => setContributionMessage(event.target.value)}
              disabled={paused || busy}
            />
          </label>
          <button className="primary-button" disabled={paused || busy} type="submit">
            {t('wallet.contribute')}
          </button>
        </form>
      </section>

      <section className="settings-card wallet-history">
        <div className="wallet-history-heading">
          <h2>{t('wallet.history')}</h2>
          <details className="love-quick-advanced"><summary>{copy.filters}</summary>
          <div className="wallet-filter-grid">
            <label>
              {t('wallet.transactionType')}
              <select
                value={transactionType}
                onChange={(event) => {
                  setPage(0)
                  setTransactionType(
                    event.target.value as WalletHistoryFilter['transactionType'],
                  )
                }}
              >
                <option value="all">{t('wallet.allTypes')}</option>
                {transactionTypes.map((type) => (
                  <option value={type} key={type}>
                    {t(`wallet.transactions.${type}`)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('wallet.from')}
              <input
                type="date"
                value={from}
                onChange={(event) => {
                  setPage(0)
                  setFrom(event.target.value)
                }}
              />
            </label>
            <label>
              {t('wallet.through')}
              <input
                type="date"
                min={from || undefined}
                value={through}
                onChange={(event) => {
                  setPage(0)
                  setThrough(event.target.value)
                }}
              />
            </label>
          </div>
          </details>
        </div>
        {historyQuery.isPending ? (
          <p role="status">{t('auth.loading')}</p>
        ) : historyQuery.isError ? (
          <p role="alert">{t('wallet.loadError')}</p>
        ) : historyQuery.data?.transactions.length ? (
          <ul className="wallet-transaction-list">
            {historyQuery.data.transactions.map((transaction) => (
              <WalletTransactionRow
                key={transaction.id}
                transaction={transaction}
                wallet={wallets.find((item) => item.wallet_id === transaction.wallet_id)}
                expanded={expandedTransaction === transaction.id}
                onToggle={() =>
                  setExpandedTransaction((current) =>
                    current === transaction.id ? null : transaction.id,
                  )
                }
              />
            ))}
          </ul>
        ) : (
          <p>{t('wallet.noTransactions')}</p>
        )}
        <div className="wallet-pagination">
          <button
            className="secondary-button"
            disabled={page === 0 || historyQuery.isFetching}
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            type="button"
          >
            {t('wallet.previous')}
          </button>
          <span>{t('wallet.historyPage', { current: page + 1, total: pageCount })}</span>
          <button
            className="secondary-button"
            disabled={page + 1 >= pageCount || historyQuery.isFetching}
            onClick={() => setPage((current) => current + 1)}
            type="button"
          >
            {t('wallet.next')}
          </button>
        </div>
      </section>

      {pendingOperation && (
        <div className="wallet-dialog-backdrop">
          <section
            className="wallet-confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="wallet-confirm-title"
            aria-describedby="wallet-confirm-message"
          >
            <h2 id="wallet-confirm-title">{t('wallet.confirmTitle')}</h2>
            <p id="wallet-confirm-message">
              {t(
                pendingOperation.kind === 'gift'
                  ? 'wallet.confirmGift'
                  : 'wallet.confirmContribution',
                { amount: pendingOperation.amount },
              )}
            </p>
            {pendingOperation.message && <p>{pendingOperation.message}</p>}
            <div className="wallet-dialog-actions">
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() => setPendingOperation(null)}
                type="button"
              >
                {t('wallet.cancel')}
              </button>
              <button
                className="primary-button"
                disabled={busy}
                onClick={() => void confirmOperation()}
                type="button"
              >
                {busy ? t('wallet.sending') : t('wallet.confirm')}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function WalletBalanceCard({
  wallet,
  title,
}: {
  wallet: Wallet
  title: string
}) {
  const { t } = useTranslation()
  return (
    <article className="settings-card wallet-balance-card">
      <p className="wallet-card-title"><Coins size={18} /> {title}</p>
      <p className="wallet-balance">
        {formatPoints(wallet.available_balance)} <span>LC</span>
      </p>
      <dl>
        <div><dt>{t('wallet.available')}</dt><dd>{formatPoints(wallet.available_balance)} LC</dd></div>
        <div><dt>{t('wallet.reserved')}</dt><dd>{formatPoints(wallet.reserved_balance)} LC</dd></div>
      </dl>
      <details className="love-quick-advanced"><summary>{t('wallet.detail')}</summary><dl>
        <div><dt>{t('wallet.totalEarned')}</dt><dd>{formatPoints(wallet.total_earned)} LC</dd></div>
        <div><dt>{t('wallet.totalSpent')}</dt><dd>{formatPoints(wallet.total_spent)} LC</dd></div>
      </dl></details>
    </article>
  )
}

function WalletTransactionRow({
  transaction,
  wallet,
  expanded,
  onToggle,
}: {
  transaction: WalletTransaction
  wallet: Wallet | undefined
  expanded: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation()
  const positive = transaction.amount > 0
  return (
    <li className="wallet-transaction">
      <div className="wallet-transaction-main">
        <span className="wallet-transaction-icon" aria-hidden="true">
          {positive ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
        </span>
        <div>
          <strong>{t(`wallet.transactions.${transaction.transaction_type}`)}</strong>
          <small>
            {t(wallet?.wallet_type === 'shared' ? 'wallet.shared' : 'wallet.personal')} ·{' '}
            {new Intl.DateTimeFormat(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
            }).format(new Date(transaction.created_at))}
          </small>
        </div>
        <b className={positive ? 'wallet-amount-positive' : 'wallet-amount-negative'}>
          {positive ? '+' : ''}{formatPoints(transaction.amount)} LC
        </b>
        <button className="text-link" onClick={onToggle} type="button">
          {t(expanded ? 'wallet.hideDetail' : 'wallet.detail')}
        </button>
      </div>
      {expanded && (
        <dl className="wallet-transaction-detail">
          <div><dt>{t('wallet.transactionId')}</dt><dd>{transaction.id}</dd></div>
          <div><dt>{t('wallet.date')}</dt><dd>{new Date(transaction.created_at).toLocaleString()}</dd></div>
          {transaction.message && <div><dt>{t('wallet.greeting')}</dt><dd>{transaction.message}</dd></div>}
          {transaction.related_record_id && <div><dt>{t('wallet.relatedRecord')}</dt><dd>{transaction.related_record_id}</dd></div>}
        </dl>
      )}
    </li>
  )
}

function formatPoints(value: number) {
  return new Intl.NumberFormat().format(value)
}

function getErrorMessage(cause: unknown) {
  if (cause instanceof Error) return cause.message
  if (
    typeof cause === 'object' &&
    cause !== null &&
    'message' in cause &&
    typeof cause.message === 'string'
  ) {
    return cause.message
  }
  return ''
}
