import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAccount } from 'wagmi'
import { ethers } from 'ethers'
import { useStore } from '../store/useStore'
import { useMarketplace } from '../hooks/useMarketplace'
import { useSignedContracts } from '../hooks/useContracts'
import { NFT_ADDRESS } from '../constants/addresses'

export default function SigningPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { address } = useAccount()
  const { items } = useStore()
  const { loadAllItems } = useMarketplace()
  const { marketplace } = useSignedContracts()
  const [signing, setSigning] = useState(false)

  useEffect(() => { if (items.length === 0) loadAllItems() }, [])

  const item = items.find((i) => i.itemId === BigInt(id ?? '0'))

  if (!item) return <div className="text-center py-24 text-gray-400">Item not found.</div>
  if (address?.toLowerCase() !== item.redeemer.toLowerCase())
    return <div className="text-center py-24 text-gray-400">Only the buyer can sign receipt.</div>

  const message = `I confirm receipt of item #${item.itemId} (token ${item.tokenId})`

  const handleSign = async () => {
    setSigning(true)
    const tid = toast.loading('Sign the message in your wallet…')
    try {
      const provider = new ethers.BrowserProvider((window as any).ethereum)
      const signer = await provider.getSigner()

      // Sign the plain text message
      const sig = await signer.signMessage(message)

      // Store signature on-chain
      toast.loading('Submitting signature on-chain…', { id: tid })
      const mp = await marketplace()
      const tx = await mp.StoreSignature(
        item.itemId,
        NFT_ADDRESS,
        item.tokenId,
        message,
        sig
      )
      await tx.wait()

      toast.success('Signature stored! Seller can now confirm delivery.', { id: tid })
      await loadAllItems()
      navigate('/my-purchases')
    } catch (e: any) {
      toast.error(e?.reason ?? e?.message ?? 'Failed', { id: tid })
    } finally {
      setSigning(false)
    }
  }

  return (
    <div className="max-w-lg mx-auto">
      <button onClick={() => navigate(-1)} className="text-sm text-gray-500 hover:text-gray-900 mb-6">← Back</button>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Sign Receipt</h1>
      <p className="text-gray-500 text-sm mb-6">
        Signing confirms you have physically received the item. The seller will then be released their payment.
      </p>

      <div className="card p-6 flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-lg bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center text-xl">
            {item.image ? <img src={item.image} alt="" className="w-full h-full object-cover" /> : '💊'}
          </div>
          <div>
            <p className="font-semibold">{item.name ?? `Item #${item.itemId}`}</p>
            <p className="text-sm text-gray-500">Token #{String(item.tokenId)}</p>
          </div>
        </div>

        <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
          <p className="text-xs text-gray-500 mb-1 font-medium uppercase tracking-wide">Message to sign</p>
          <p className="font-mono text-sm text-gray-800 break-all">{message}</p>
        </div>

        <button
          onClick={handleSign}
          disabled={signing}
          className="btn-primary w-full"
        >
          {signing ? 'Signing…' : '✍️ Sign & Submit'}
        </button>
      </div>
    </div>
  )
}
