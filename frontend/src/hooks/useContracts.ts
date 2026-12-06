import { usePublicClient, useWalletClient } from 'wagmi'
import { ethers } from 'ethers'
import MarketplaceABI from '../abis/Marketplace.json'
import NFTABI from '../abis/NFT.json'
import { MARKETPLACE_ADDRESS, NFT_ADDRESS } from '../constants/addresses'

/** Returns read-only ethers Contract instances (via public RPC) */
export function useContracts() {
  const publicClient = usePublicClient()

  const getReadProvider = () => {
    if (typeof window !== 'undefined' && (window as any).ethereum) {
      return new ethers.BrowserProvider((window as any).ethereum)
    }
    return new ethers.JsonRpcProvider('http://127.0.0.1:8545')
  }

  const marketplaceRead = () =>
    new ethers.Contract(MARKETPLACE_ADDRESS, MarketplaceABI, getReadProvider())

  const nftRead = () =>
    new ethers.Contract(NFT_ADDRESS, NFTABI, getReadProvider())

  return { marketplaceRead, nftRead, publicClient }
}

/** Returns signer-backed ethers Contract instances (wallet required) */
export function useSignedContracts() {
  const { data: walletClient } = useWalletClient()

  const getSigner = async () => {
    const provider = new ethers.BrowserProvider((window as any).ethereum)
    return provider.getSigner()
  }

  const marketplace = async () => {
    const signer = await getSigner()
    return new ethers.Contract(MARKETPLACE_ADDRESS, MarketplaceABI, signer)
  }

  const nft = async () => {
    const signer = await getSigner()
    return new ethers.Contract(NFT_ADDRESS, NFTABI, signer)
  }

  return { marketplace, nft, walletClient }
}
