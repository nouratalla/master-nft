import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ethers } from 'ethers'
import toast from 'react-hot-toast'
import { useAccount } from 'wagmi'
import { useStore } from '../store/useStore'
import { useMarketplace } from '../hooks/useMarketplace'
import { useSignedContracts } from '../hooks/useContracts'
import { NFTState } from '../constants/addresses'
import StateBadge from '../components/StateBadge'

export default function DeliveryPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { address } = useAccount()
  const { items } = useStore()
  const { loadAllItems } = useMarketplace()
  const { marketplace } = useSignedContracts()

  useEffect(() => { if (items.length === 0) loadAllItems() }, [])

  const item = items.find((i) => i.itemId === BigInt(id ?? '0'))

  if (!item) return <div className="text-center py-24 text-gray-400">Item not found.</div>
  if (address?.toLowerCase() !== item.seller.toLowerCase())
    return <div className="text-center py-24 text-gray-400">Only the seller can access this page.</div>

  const action = async (label: string, fn: () => Promise<any>) => {
    const tid = toast.loading(`${label}…`)
    try {
      const tx = await fn()
      await tx.wait()
      toast.success(`${label} successful!`, { id: tid })
      await loadAllItems()
      navigate('/my-listings')
    } catch (e: any) {
      toast.error(e?.reason ?? e?.message ?? 'Failed', { id: tid })
    }
  }

  // Deadline countdown
  const deadline = item.nftState === NFTState.EnRoute
    ? new Date((Number(item.deliveryStartTime) + 7 * 24 * 60 * 60) * 1000)
    : null

  return (
    <div className="max-w-xl mx-auto">
      <button onClick={() => navigate(-1)} className="text-sm text-gray-500 hover:text-gray-900 mb-6">← Back</button>

      <h1 className="text-2xl font-bold text-gray-900 mb-2">Delivery Management</h1>

      <div className="card p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-lg bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center text-2xl">
            {item.image ? <img src={item.image} alt="" className="w-full h-full object-cover" /> : '💊'}
          </div>
          <div>
            <p className="font-semibold">{item.name ?? `Item #${item.itemId}`}</p>
            <StateBadge state={item.nftState} />
          </div>
        </div>

        <div className="text-sm text-gray-600 space-y-1 border-t pt-4">
          <div className="flex justify-between"><span>Price</span><span className="font-medium">{ethers.formatEther(item.price)} ETH</span></div>
          <div className="flex justify-between"><span>Buyer</span><span className="font-mono text-xs">{item.redeemer}</span></div>
          {deadline && (
            <div className="flex justify-between text-orange-600 font-medium">
              <span>Delivery deadline</span>
              <span>{deadline.toLocaleDateString()}</span>
            </div>
          )}
        </div>

        {item.nftState === NFTState.RedeemInitiated && (
          <button className="btn-primary"
            onClick={() => action('Start Delivery', async () => { const mp = await marketplace(); return mp.StartDelivery(item.itemId) })}>
            🚚 Start Delivery
          </button>
        )}

        {item.nftState === NFTState.EnRoute && (
          <button className="btn-primary"
            onClick={() => action('Confirm Delivery', async () => { const mp = await marketplace(); return mp.ProofOfDelivery(item.itemId) })}>
            ✅ Confirm Delivery (requires buyer signature)
          </button>
        )}
      </div>
    </div>
  )
}
