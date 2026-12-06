import { Link } from 'react-router-dom'
import { ethers } from 'ethers'
import { MarketItem } from '../store/useStore'
import StateBadge from './StateBadge'
import { IPFS_GATEWAY } from '../constants/addresses'

interface Props {
  item: MarketItem
}

export default function ItemCard({ item }: Props) {
  const imageUrl = item.image
    ? item.image.startsWith('ipfs://')
      ? item.image.replace('ipfs://', IPFS_GATEWAY)
      : item.image
    : null

  return (
    <Link to={`/item/${item.itemId}`} className="card flex flex-col hover:shadow-md transition-shadow">
      {/* Image */}
      <div className="aspect-square bg-gray-100 overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={item.name ?? 'Product'}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-5xl text-gray-300">
            💊
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-gray-900 line-clamp-2 flex-1">
            {item.name ?? `Item #${item.itemId}`}
          </h3>
          <StateBadge state={item.nftState} className="shrink-0" />
        </div>

        {item.description && (
          <p className="text-sm text-gray-500 line-clamp-2">{item.description}</p>
        )}

        <div className="mt-auto pt-2 border-t border-gray-100 flex items-center justify-between">
          <span className="font-bold text-brand-700">
            {ethers.formatEther(item.price)} ETH
          </span>
          <span className="text-xs text-gray-400">
            {item.seller.slice(0, 6)}…{item.seller.slice(-4)}
          </span>
        </div>
      </div>
    </Link>
  )
}
