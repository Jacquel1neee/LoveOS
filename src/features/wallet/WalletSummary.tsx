import { Coins } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useCouple } from '../couple/useCouple'
import { useWalletOverview } from './useWallet'

export function WalletSummary() {
  const { t } = useTranslation()
  const { client, session } = useAuth()
  const coupleQuery = useCouple()
  const coupleId = coupleQuery.data?.couple?.id ?? null
  const walletQuery = useWalletOverview(client, coupleId)
  if (!client || !session) return null
  if (coupleQuery.isPending) return <p role="status">{t('auth.loading')}</p>
  if (coupleQuery.isError) return <p role="alert">{t('couple.error')}</p>
  if (!coupleId) return null
  if (walletQuery.isPending) return <p role="status">{t('auth.loading')}</p>
  if (walletQuery.isError) return <p role="alert">{t('wallet.loadError')}</p>
  const wallets = walletQuery.data
  if (!wallets?.length)
    return <p role="alert">{t('wallet.emptyWallets')}</p>
  const personal = wallets.find(
    (wallet) =>
      wallet.wallet_type === 'personal' &&
      wallet.owner_user_id === session.user.id,
  )
  const shared = wallets.find((wallet) => wallet.wallet_type === 'shared')
  if (!personal || !shared) return null
  return (
    <section className="wallet-home-summary">
      <Link to="/wallet" className="wallet-home-card">
        <span>
          <Coins size={18} /> {t('wallet.title')}
        </span>
        <strong>{formatPoints(personal.available_balance)} LC</strong>
        <small>
          {t('wallet.personal')} · {t('wallet.shared')}:{' '}
          {formatPoints(shared.available_balance)} LC
        </small>
      </Link>
    </section>
  )
}

function formatPoints(value: number) {
  return new Intl.NumberFormat().format(value)
}
