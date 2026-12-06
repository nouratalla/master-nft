import { getDefaultConfig } from '@rainbow-me/rainbowkit'
import { hardhat } from 'wagmi/chains'

export const wagmiConfig = getDefaultConfig({
  appName: 'Healthcare NFT Marketplace',
  projectId: 'healthcare-nft-local',   // WalletConnect project ID (fine for localhost)
  chains: [hardhat],
  ssr: false,
})
