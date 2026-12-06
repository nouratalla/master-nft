import { create } from 'zustand'
import { NFTState } from '../constants/addresses'

export interface MarketItem {
  itemId:            bigint
  nft:               string   // NFT contract address
  tokenId:           bigint
  price:             bigint   // in wei
  sellingTime:       bigint
  deliveryStartTime: bigint
  seller:            string
  redeemer:          string
  sold:              boolean
  redeemed:          boolean
  disputed:          boolean
  nftState:          NFTState
  // enriched from IPFS
  name?:        string
  description?: string
  image?:       string
  category?:    string
}

interface AppStore {
  items:    MarketItem[]
  loading:  boolean
  setItems: (items: MarketItem[]) => void
  setLoading: (v: boolean) => void
  updateItem: (itemId: bigint, patch: Partial<MarketItem>) => void
}

export const useStore = create<AppStore>((set) => ({
  items:   [],
  loading: false,
  setItems:   (items)   => set({ items }),
  setLoading: (loading) => set({ loading }),
  updateItem: (itemId, patch) =>
    set((s) => ({
      items: s.items.map((i) => (i.itemId === itemId ? { ...i, ...patch } : i)),
    })),
}))
