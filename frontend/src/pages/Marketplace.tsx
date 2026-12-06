import { useEffect, useState } from 'react'
import { useMarketplace } from '../hooks/useMarketplace'
import { useStore } from '../store/useStore'
import { NFTState } from '../constants/addresses'
import ItemCard from '../components/ItemCard'

const FILTERS: { label: string; value: NFTState | 'all' }[] = [
  { label: 'All',              value: 'all' },
  { label: 'Listed',           value: NFTState.Listed },
  { label: 'Purchased',        value: NFTState.Purchased },
  { label: 'Redeem Initiated', value: NFTState.RedeemInitiated },
  { label: 'En Route',         value: NFTState.EnRoute },
  { label: 'Delivered',        value: NFTState.Delivered },
  { label: 'Disputed',         value: NFTState.Disputed },
]

export default function MarketplacePage() {
  const { loadAllItems } = useMarketplace()
  const { items, loading } = useStore()
  const [filter, setFilter] = useState<NFTState | 'all'>('all')

  useEffect(() => { loadAllItems() }, [loadAllItems])

  const visible = filter === 'all'
    ? items
    : items.filter((i) => i.nftState === filter)

  return (
    <div>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Healthcare Marketplace</h1>
          <p className="text-gray-500 text-sm mt-1">Browse certified healthcare products as NFTs</p>
        </div>

        {/* Filter chips */}
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={String(f.value)}
              onClick={() => setFilter(f.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors
                ${filter === f.value
                  ? 'bg-brand-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:border-brand-400'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex justify-center py-24">
          <div className="animate-spin h-10 w-10 border-4 border-brand-500 border-t-transparent rounded-full" />
        </div>
      )}

      {!loading && visible.length === 0 && (
        <div className="text-center py-24 text-gray-400">
          <div className="text-5xl mb-4">📦</div>
          <p>No items found. Be the first to list a product!</p>
        </div>
      )}

      {!loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {visible.map((item) => (
            <ItemCard key={String(item.itemId)} item={item} />
          ))}
        </div>
      )}
    </div>
  )
}
