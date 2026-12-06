// Contract addresses — Hardhat local chain (chain ID 31337)
export const MARKETPLACE_ADDRESS = '0x5FbDB2315678afecb367f032d93F642f64180aa3'
export const NFT_ADDRESS          = '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512'
export const ARBITRATOR_ADDRESS   = '0xb5Ee4B7b2366425c71ABd97096079550CF4dF218'
export const CHAIN_ID             = 31337

// IPFS gateway
export const IPFS_GATEWAY = 'https://gateway.pinata.cloud/ipfs/'

// NFT state enum — mirrors Solidity enum order
export enum NFTState {
  UnListed        = 0,
  Listed          = 1,
  Purchased       = 2,
  RedeemInitiated = 3,
  EnRoute         = 4,
  Delivered       = 5,
  Disputed        = 6,
  Challenged      = 7,
}

export const NFT_STATE_LABELS: Record<NFTState, string> = {
  [NFTState.UnListed]:        'UnListed',
  [NFTState.Listed]:          'Listed',
  [NFTState.Purchased]:       'Purchased',
  [NFTState.RedeemInitiated]: 'Redeem Initiated',
  [NFTState.EnRoute]:         'En Route',
  [NFTState.Delivered]:       'Delivered',
  [NFTState.Disputed]:        'Disputed',
  [NFTState.Challenged]:      'Challenged',
}

export const NFT_STATE_COLORS: Record<NFTState, string> = {
  [NFTState.UnListed]:        'bg-gray-200 text-gray-700',
  [NFTState.Listed]:          'bg-green-100 text-green-800',
  [NFTState.Purchased]:       'bg-yellow-100 text-yellow-800',
  [NFTState.RedeemInitiated]: 'bg-orange-100 text-orange-800',
  [NFTState.EnRoute]:         'bg-blue-100 text-blue-800',
  [NFTState.Delivered]:       'bg-emerald-100 text-emerald-800',
  [NFTState.Disputed]:        'bg-red-100 text-red-800',
  [NFTState.Challenged]:      'bg-purple-100 text-purple-800',
}

// Dispute decision enum — mirrors Solidity enum order
export enum DisputeDecision {
  RejectReceiving = 0,
  DamagedItem     = 1,
  NotDelivered    = 2,
}

// Pinata config (keys from presentation_docs/pinata_api_keys.txt)
export const PINATA_JWT = import.meta.env.VITE_PINATA_JWT as string
