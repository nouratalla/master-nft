import { useCallback } from 'react'
import { ethers } from 'ethers'
import { useContracts } from './useContracts'
import { useStore, MarketItem } from '../store/useStore'
import { NFTState, IPFS_GATEWAY } from '../constants/addresses'
import NFTABI from '../abis/NFT.json'

async function fetchIPFSMeta(uri: string): Promise<{ name?: string; description?: string; image?: string; category?: string }> {
  try {
    const url = uri.startsWith('ipfs://')
      ? uri.replace('ipfs://', IPFS_GATEWAY)
      : uri
    const res = await fetch(url)
    return await res.json()
  } catch {
    return {}
  }
}

export function useMarketplace() {
  const { marketplaceRead } = useContracts()
  const { setItems, setLoading } = useStore()

  const loadAllItems = useCallback(async () => {
    setLoading(true)
    try {
      const mp = marketplaceRead()
      const rawCount: bigint = await mp.itemCount()
      const count = Number(rawCount)

      const rawItems = await Promise.all(
        Array.from({ length: count }, (_, i) => mp.items(i + 1))
      )

      const items: MarketItem[] = await Promise.all(
        rawItems.map(async (r, idx) => {
          const nftContract = new ethers.Contract(r.nft, NFTABI, mp.runner?.provider ?? undefined)
          let meta: { name?: string; description?: string; image?: string; category?: string } = {}
          try {
            const uri: string = await nftContract.tokenURI(r.tokenId)
            meta = await fetchIPFSMeta(uri)
            if (meta.image?.startsWith('ipfs://')) {
              meta.image = meta.image.replace('ipfs://', IPFS_GATEWAY)
            }
          } catch { /* no metadata */ }

          return {
            itemId:            BigInt(idx + 1),
            nft:               r.nft,
            tokenId:           r.tokenId,
            price:             r.price,
            sellingTime:       r.SellingTime,
            deliveryStartTime: r.DeliveryStartTime,
            seller:            r.seller,
            redeemer:          r.redeemer,
            sold:              r.sold,
            redeemed:          r.redeemed,
            disputed:          r.disputed,
            nftState:          Number(r.NFTstate) as NFTState,
            ...meta,
          }
        })
      )

      setItems(items)
    } finally {
      setLoading(false)
    }
  }, [marketplaceRead, setItems, setLoading])

  return { loadAllItems }
}
