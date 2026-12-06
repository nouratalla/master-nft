import { useAccount } from 'wagmi'
import { ARBITRATOR_ADDRESS } from '../constants/addresses'
import { useStore } from '../store/useStore'

export type Role = 'arbitrator' | 'seller' | 'buyer' | 'visitor'

export function useRole() {
  const { address } = useAccount()
  const items = useStore((s) => s.items)

  if (!address) return { role: 'visitor' as Role, address: undefined }

  const addr = address.toLowerCase()

  if (addr === ARBITRATOR_ADDRESS.toLowerCase())
    return { role: 'arbitrator' as Role, address }

  const isSeller = items.some((i) => i.seller.toLowerCase() === addr)
  if (isSeller) return { role: 'seller' as Role, address }

  const isBuyer = items.some((i) => i.redeemer.toLowerCase() === addr)
  if (isBuyer) return { role: 'buyer' as Role, address }

  return { role: 'visitor' as Role, address }
}
