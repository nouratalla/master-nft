import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ethers } from 'ethers'
import toast from 'react-hot-toast'
import { useAccount } from 'wagmi'
import { useStore } from '../store/useStore'
import { useMarketplace } from '../hooks/useMarketplace'
import { useSignedContracts } from '../hooks/useContracts'
import { NFTState } from '../constants/addresses'
import StateBadge from '../components/StateBadge'

export default function MyPurchasesPage() {
  const { address } = useAccount()
  const { items, loading } = useStore()
  const { loadAllItems } = useMarketplace()
  const { marketplace } = useSignedContracts()

  useEffect(() => { loadAllItems() }, [])

  if (!address) return <div className="text-center py-24 text-gray-400">Connect your wallet.</div>

  const myItems = items.filter((i) => i.redeemer.toLowerCase() === address.toLowerCase())

  const action = async (label: string, fn: () => Promise<any>) => {
    const tid = toast.loading(`${label}…`)
    try {
      const tx = await fn()
      await tx.wait()
      toast.success(`${label} done!`, { id: tid })
      await loadAllItems()
    } catch (e: any) {
      toast.error(e?.reason ?? e?.message ?? 'Failed', { id: tid })
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">My Purchases</h1>

      {loading && <div className="flex justify-center py-24"><div className="animate-spin h-10 w-10 border-4 border-brand-500 border-t-transparent rounded-full" /></div>}

      {!loading && myItems.length === 0 && (
        <div className="text-center py-24 text-gray-400">
          <div className="text-5xl mb-4">🛒</div>
          <p>You haven't purchased anything yet. <Link to="/" className="text-brand-600 underline">Browse the marketplace</Link></p>
        </div>
      )}

      <div className="flex flex-col gap-4">
        {myItems.map((item) => (
          <div key={String(item.itemId)} className="card p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-16 h-16 rounded-lg bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center text-2xl">
              {item.image ? <img src={item.image} alt="" className="w-full h-full object-cover" /> : '💊'}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-gray-900 truncate">{item.name ?? `Item #${item.itemId}`}</span>
                <StateBadge state={item.nftState} />
              </div>
              <p className="text-sm text-gray-500 mt-0.5">{ethers.formatEther(item.price)} ETH · Token #{String(item.tokenId)}</p>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              {item.nftState === NFTState.Purchased && (
                <button className="btn-primary text-sm"
                  onClick={() => action('Request Delivery', async () => { const mp = await marketplace(); return mp.RedeemItem(item.itemId) })}>
                  Request Delivery
                </button>
              )}
              {item.nftState === NFTState.EnRoute && (
                <Link to={`/sign/${item.itemId}`} className="btn-primary text-sm">Sign Receipt</Link>
              )}
              {(item.nftState === NFTState.Purchased || item.nftState === NFTState.EnRoute || item.nftState === NFTState.RedeemInitiated) && (
                <Link to={`/disputes`} className="btn-danger text-sm">Open Dispute</Link>
              )}
              {item.nftState === NFTState.Delivered && (
                <button className="btn-secondary text-sm"
                  onClick={() => action('Claim Refund', async () => { const mp = await marketplace(); return mp.ClaimValue(item.itemId) })}>
                  Claim Refund
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
