import { useEffect, useState } from 'react'
import { ethers } from 'ethers'
import toast from 'react-hot-toast'
import { useAccount } from 'wagmi'
import { useStore } from '../store/useStore'
import { useMarketplace } from '../hooks/useMarketplace'
import { useSignedContracts } from '../hooks/useContracts'
import { NFTState, DisputeDecision, ARBITRATOR_ADDRESS } from '../constants/addresses'
import StateBadge from '../components/StateBadge'
import { uploadJsonToPinata } from '../hooks/useIpfs'

export default function DisputesPage() {
  const { address } = useAccount()
  const { items, loading } = useStore()
  const { loadAllItems } = useMarketplace()
  const { marketplace } = useSignedContracts()
  const [evidenceText, setEvidenceText] = useState<Record<string, string>>({})

  useEffect(() => { loadAllItems() }, [])

  const isArbitrator = address?.toLowerCase() === ARBITRATOR_ADDRESS.toLowerCase()

  const disputedItems = items.filter(
    (i) => i.nftState === NFTState.Disputed || i.nftState === NFTState.Challenged
  )

  const isBuyerOf = (redeemer: string) =>
    address?.toLowerCase() === redeemer.toLowerCase()

  const isSellerOf = (seller: string) =>
    address?.toLowerCase() === seller.toLowerCase()

  const action = async (label: string, fn: () => Promise<any>) => {
    const tid = toast.loading(`${label}…`)
    try {
      const tx = await fn()
      await tx.wait()
      toast.success(`${label} done!`, { id: tid })
      await loadAllItems()
    } catch (e: any) {
      toast.error(e?.reason ?? e?.message ?? 'Failed', { id: tid })
    }
  }

  const openDispute = async (itemId: bigint) => {
    const text = evidenceText[String(itemId)] ?? ''
    const tid = toast.loading('Uploading evidence…')
    try {
      const cid = await uploadJsonToPinata({ evidence: text, itemId: String(itemId) }, `dispute-${itemId}`)
      toast.loading('Submitting dispute…', { id: tid })
      const mp = await marketplace()
      const tx = await mp.OpenDispute(itemId, cid)
      await tx.wait()
      toast.success('Dispute opened!', { id: tid })
      await loadAllItems()
    } catch (e: any) {
      toast.error(e?.reason ?? e?.message ?? 'Failed', { id: tid })
    }
  }

  const challengeDispute = async (itemId: bigint) => {
    const text = evidenceText[String(itemId)] ?? ''
    const tid = toast.loading('Uploading counter-evidence…')
    try {
      const cid = await uploadJsonToPinata({ counterEvidence: text, itemId: String(itemId) }, `challenge-${itemId}`)
      toast.loading('Submitting challenge…', { id: tid })
      const mp = await marketplace()
      const tx = await mp.ChallengeDispute(itemId, cid)
      await tx.wait()
      toast.success('Dispute challenged!', { id: tid })
      await loadAllItems()
    } catch (e: any) {
      toast.error(e?.reason ?? e?.message ?? 'Failed', { id: tid })
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Disputes</h1>
      {isArbitrator && (
        <p className="text-sm bg-purple-50 border border-purple-200 text-purple-700 rounded-lg px-3 py-2 mb-6 inline-block">
          ⚖️ You are the Arbitrator — final decisions are yours.
        </p>
      )}

      {loading && <div className="flex justify-center py-24"><div className="animate-spin h-10 w-10 border-4 border-brand-500 border-t-transparent rounded-full" /></div>}

      {!loading && disputedItems.length === 0 && (
        <div className="text-center py-24 text-gray-400">
          <div className="text-5xl mb-4">✅</div>
          <p>No active disputes.</p>
        </div>
      )}

      <div className="flex flex-col gap-6">
        {disputedItems.map((item) => (
          <div key={String(item.itemId)} className="card p-5 flex flex-col gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="w-14 h-14 rounded-lg bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center text-xl">
                {item.image ? <img src={item.image} alt="" className="w-full h-full object-cover" /> : '💊'}
              </div>
              <div className="flex-1">
                <p className="font-semibold">{item.name ?? `Item #${item.itemId}`}</p>
                <div className="flex gap-2 mt-1 flex-wrap">
                  <StateBadge state={item.nftState} />
                  <span className="text-xs text-gray-500">{ethers.formatEther(item.price)} ETH</span>
                </div>
              </div>
            </div>

            <div className="text-xs text-gray-500 grid grid-cols-2 gap-x-4 gap-y-1 border-t pt-3">
              <span>Seller: <span className="font-mono">{item.seller.slice(0,10)}…</span></span>
              <span>Buyer: <span className="font-mono">{item.redeemer.slice(0,10)}…</span></span>
            </div>

            {/* Evidence textarea (buyer to open, seller to challenge) */}
            {(isBuyerOf(item.redeemer) || isSellerOf(item.seller)) && (
              <textarea
                className="input resize-none h-20 text-sm"
                placeholder="Describe the issue / attach evidence details…"
                value={evidenceText[String(item.itemId)] ?? ''}
                onChange={(e) => setEvidenceText((p) => ({ ...p, [String(item.itemId)]: e.target.value }))}
              />
            )}

            {/* Buyer: open dispute */}
            {isBuyerOf(item.redeemer) && item.nftState !== NFTState.Disputed && item.nftState !== NFTState.Challenged && (
              <button className="btn-danger text-sm" onClick={() => openDispute(item.itemId)}>
                Open Dispute
              </button>
            )}

            {/* Seller: challenge */}
            {isSellerOf(item.seller) && item.nftState === NFTState.Disputed && (
              <button className="btn-secondary text-sm" onClick={() => challengeDispute(item.itemId)}>
                Challenge Dispute
              </button>
            )}

            {/* Arbitrator panel */}
            {isArbitrator && (
              <div className="border-t pt-4">
                <p className="text-sm font-medium text-purple-700 mb-3">⚖️ Arbitrator Decision</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: '✅ Seller wins (Reject Receiving)', decision: DisputeDecision.RejectReceiving, cls: 'btn-secondary' },
                    { label: '💔 Buyer wins (Damaged Item)',      decision: DisputeDecision.DamagedItem,     cls: 'btn-danger' },
                    { label: '📭 Buyer wins (Not Delivered)',     decision: DisputeDecision.NotDelivered,    cls: 'btn-danger' },
                  ].map(({ label, decision, cls }) => (
                    <button
                      key={decision}
                      className={`${cls} text-xs`}
                      onClick={() => action('Settle dispute', async () => {
                        const mp = await marketplace()
                        return mp.DisputeFinalDecision(item.itemId, decision)
                      })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
