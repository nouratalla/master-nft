import { NFTState, NFT_STATE_LABELS, NFT_STATE_COLORS } from '../constants/addresses'

interface Props {
  state: NFTState
  className?: string
}

export default function StateBadge({ state, className = '' }: Props) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold
        ${NFT_STATE_COLORS[state]} ${className}`}
    >
      {NFT_STATE_LABELS[state]}
    </span>
  )
}
