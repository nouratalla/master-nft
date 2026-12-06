import { useParams, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import { ethers } from 'ethers'
import toast from 'react-hot-toast'
import { useStore } from '../store/useStore'
import { useMarketplace } from '../hooks/useMarketplace'
import { useSignedContracts } from '../hooks/useContracts'
import { useAccount } from 'wagmi'
import StateBadge from '../components/StateBadge'
import { NFTState, IPFS_GATEWAY } from '../constants/addresses'

export default function ItemDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { items, loading } = useStore()
  const { loadAllItems } = useMarketplace()
  const { marketplace } = useSignedContracts()
  const { address } = useAccount()

  useEffect(() => { if (items.length === 0) loadAllItems() }, [])

  const item = items.find((i) => i.itemId === BigInt(id ?? '0'))

  if (loading) return <div className="flex justify-center py-24"><div className="animate-spin h-10 w-10 border-4 border-brand-500 border-t-transparent rounded-full" /></div>
  if (!item) return <div className="text-center py-24 text-gray-400">Item not found.</div>

  const imageUrl = item.image?.startsWith('ipfs://')
    ? item.image.replace('ipfs://', IPFS_GATEWAY)
    : item.image

  const handleBuy = async () => {
    if (!address) { toast.error('Connect your wallet first'); return }
    const tid = toast.loading('Purchasing…')
    try {
      const mp = await marketplace()
      const tx = await mp.purchaseItem(item.itemId, { value: item.price })
      await tx.wait()
      toast.success('Purchase successful! 🎉', { id: tid })
      await loadAllItems()
      navigate('/my-purchases')
    } catch (e: any) {
      toast.error(e?.reason ?? e?.message ?? 'Transaction failed', { id: tid })
    }
  }

  const STEPS = ['Listed','Purchased','Redeem Initiated','En Route','Delivered']
  const stepIndex = [NFTState.Listed, NFTState.Purchased, NFTState.RedeemInitiated, NFTState.EnRoute, NFTState.Delivered].indexOf(item.nftState)

  return (
    <div className="max-w-4xl mx-auto">
      <button onClick={() => navigate(-1)} className="text-sm text-gray-500 hover:text-gray-900 mb-6 flex items-center gap-1">
        ← Back
      </button>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Image */}
        <div className="card aspect-square overflow-hidden">
          {imageUrl
            ? <img src={imageUrl} alt={item.name} className="w-full h-full object-cover" />
            : <div className="w-full h-full flex items-center justify-center text-8xl text-gray-200">💊</div>}
        </div>

        {/* Details */}
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-2xl font-bold text-gray-900">{item.name ?? `Item #${item.itemId}`}</h1>
            <StateBadge state={item.nftState} />
          </div>

          {item.description && <p className="text-gray-600">{item.description}</p>}

          <div className="card p-4 flex flex-col gap-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Price</span><span className="font-bold text-brand-700">{ethers.formatEther(item.price)} ETH</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Token ID</span><span className="font-mono">{String(item.tokenId)}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Seller</span><span className="font-mono text-xs">{item.seller}</span></div>
            {item.redeemer !== ethers.ZeroAddress && (
              <div className="flex justify-between"><span className="text-gray-500">Buyer</span><span className="font-mono text-xs">{item.redeemer}</span></div>
            )}
          </div>

          {/* State stepper */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {STEPS.map((s, i) => (
              <div key={s} className="flex items-center gap-1 shrink-0">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold
                  ${i <= stepIndex ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-400'}`}>
                  {i + 1}
                </div>
                <span className={`text-xs ${i <= stepIndex ? 'text-brand-700 font-medium' : 'text-gray-400'}`}>{s}</span>
                {i < STEPS.length - 1 && <div className={`w-4 h-0.5 ${i < stepIndex ? 'bg-brand-600' : 'bg-gray-200'}`} />}
              </div>
            ))}
          </div>

          {/* Buy button */}
          {item.nftState === NFTState.Listed && address?.toLowerCase() !== item.seller.toLowerCase() && (
            <button onClick={handleBuy} className="btn-primary w-full mt-2">
              Buy for {ethers.formatEther(item.price)} ETH
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
