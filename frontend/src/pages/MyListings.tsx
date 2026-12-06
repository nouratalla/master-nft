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

export default function MyListingsPage() {
  const { address } = useAccount()
  const { items, loading } = useStore()
  const { loadAllItems } = useMarketplace()
  const { marketplace } = useSignedContracts()

  useEffect(() => { loadAllItems() }, [])

  if (!address) return <div className="text-center py-24 text-gray-400">Connect your wallet.</div>

  const myItems = items.filter((i) => i.seller.toLowerCase() === address.toLowerCase())

  const action = async (label: string, fn: () => Promise<any>) => {
    const tid = toast.loading(`${label}…`)
    try {
      const tx = await fn()
      await tx.wait()
      toast.success(`${label} successful!`, { id: tid })
      await loadAllItems()
    } catch (e: any) {
      toast.error(e?.reason ?? e?.message ?? 'Failed', { id: tid })
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">My Listings</h1>

      {loading && <div className="flex justify-center py-24"><div className="animate-spin h-10 w-10 border-4 border-brand-500 border-t-transparent rounded-full" /></div>}

      {!loading && myItems.length === 0 && (
        <div className="text-center py-24 text-gray-400">
          <div className="text-5xl mb-4">📋</div>
          <p>You have no listings yet. <Link to="/list" className="text-brand-600 underline">List your first item</Link></p>
        </div>
      )}

      <div className="flex flex-col gap-4">
        {myItems.map((item) => (
          <div key={String(item.itemId)} className="card p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            {/* Image */}
            <div className="w-16 h-16 rounded-lg bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center text-2xl">
              {item.image ? <img src={item.image} alt="" className="w-full h-full object-cover" /> : '💊'}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-gray-900 truncate">{item.name ?? `Item #${item.itemId}`}</span>
                <StateBadge state={item.nftState} />
              </div>
              <p className="text-sm text-gray-500 mt-0.5">{ethers.formatEther(item.price)} ETH · Token #{String(item.tokenId)}</p>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-2 shrink-0">
              {item.nftState === NFTState.Listed && (
                <button className="btn-secondary text-sm"
                  onClick={() => action('Delist', async () => { const mp = await marketplace(); return mp.delistItem(item.itemId) })}>
                  Delist
                </button>
              )}
              {item.nftState === NFTState.RedeemInitiated && (
                <Link to={`/delivery/${item.itemId}`} className="btn-primary text-sm">Start Delivery</Link>
              )}
              {item.nftState === NFTState.EnRoute && (
                <Link to={`/delivery/${item.itemId}`} className="btn-primary text-sm">Confirm Delivery</Link>
              )}
              {item.nftState === NFTState.Disputed && (
                <Link to={`/disputes`} className="btn-danger text-sm">View Dispute</Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
