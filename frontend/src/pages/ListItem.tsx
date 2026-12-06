import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { ethers } from 'ethers'
import toast from 'react-hot-toast'
import { useAccount } from 'wagmi'
import { useSignedContracts } from '../hooks/useContracts'
import { uploadFileToPinata, uploadJsonToPinata } from '../hooks/useIpfs'
import { MARKETPLACE_ADDRESS } from '../constants/addresses'

interface FormData {
  name:        string
  description: string
  category:    string
  price:       string   // ETH, converted to wei before tx
  image:       FileList
}

export default function ListItemPage() {
  const { address } = useAccount()
  const { marketplace, nft } = useSignedContracts()
  const navigate = useNavigate()
  const [step, setStep] = useState<'idle' | 'uploading' | 'minting' | 'approving' | 'listing'>('idle')
  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>()

  const imageFile = watch('image')?.[0]

  if (!address) return (
    <div className="max-w-lg mx-auto text-center py-24">
      <div className="text-5xl mb-4">🔒</div>
      <p className="text-gray-500">Connect your wallet to list an item.</p>
    </div>
  )

  const onSubmit = async (data: FormData) => {
    const tid = toast.loading('Step 1/4 — Uploading image to IPFS…')
    try {
      setStep('uploading')

      // 1. Upload image
      const imageCID = await uploadFileToPinata(data.image[0])

      // 2. Upload metadata JSON
      toast.loading('Step 2/4 — Uploading metadata…', { id: tid })
      const metaCID = await uploadJsonToPinata({
        name:        data.name,
        description: data.description,
        category:    data.category,
        image:       `ipfs://${imageCID}`,
      }, data.name)

      // 3. Mint NFT
      toast.loading('Step 3/4 — Minting NFT…', { id: tid })
      setStep('minting')
      const nftContract = await nft()
      const mintTx = await nftContract.mint(`ipfs://${metaCID}`)
      const mintReceipt = await mintTx.wait()

      // Extract tokenId from Transfer event
      const transferEvent = mintReceipt?.logs
        .map((log: any) => { try { return nftContract.interface.parseLog(log) } catch { return null } })
        .find((e: any) => e?.name === 'Transfer')
      const tokenId: bigint = transferEvent?.args.tokenId

      // 4. Approve marketplace
      toast.loading('Step 4/4 — Approving & listing…', { id: tid })
      setStep('approving')
      const approveTx = await nftContract.approve(MARKETPLACE_ADDRESS, tokenId)
      await approveTx.wait()

      // 5. makeItem
      setStep('listing')
      const mp = await marketplace()
      const priceWei = ethers.parseEther(data.price)
      const listTx = await mp.makeItem(
        await nftContract.getAddress(),
        tokenId,
        priceWei,
        { value: priceWei }   // security deposit = price
      )
      await listTx.wait()

      toast.success('Item listed successfully! 🎉', { id: tid })
      navigate('/my-listings')
    } catch (e: any) {
      toast.error(e?.reason ?? e?.message ?? 'Something went wrong', { id: tid })
      setStep('idle')
    }
  }

  const stepLabels: Record<string, string> = {
    idle:      '',
    uploading: 'Uploading to IPFS…',
    minting:   'Minting NFT…',
    approving: 'Approving marketplace…',
    listing:   'Creating listing…',
  }

  return (
    <div className="max-w-xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">List New Item</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="card p-6 flex flex-col gap-5">

        {/* Image */}
        <div>
          <label className="label">Product Photo *</label>
          <input
            type="file"
            accept="image/*"
            className="input text-sm file:mr-4 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-xs file:bg-brand-100 file:text-brand-700"
            {...register('image', { required: 'Image is required' })}
          />
          {errors.image && <p className="text-red-500 text-xs mt-1">{errors.image.message}</p>}
          {imageFile && (
            <img
              src={URL.createObjectURL(imageFile)}
              className="mt-3 h-40 w-full object-cover rounded-lg"
              alt="Preview"
            />
          )}
        </div>

        {/* Name */}
        <div>
          <label className="label">Product Name *</label>
          <input
            className="input"
            placeholder="e.g. Insulin Pen 10ml"
            {...register('name', { required: 'Name is required' })}
          />
          {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
        </div>

        {/* Description */}
        <div>
          <label className="label">Description</label>
          <textarea
            className="input resize-none h-24"
            placeholder="Product details, batch number, expiry date…"
            {...register('description')}
          />
        </div>

        {/* Category */}
        <div>
          <label className="label">Category</label>
          <select className="input" {...register('category')}>
            <option value="Medicine">Medicine</option>
            <option value="Device">Medical Device</option>
            <option value="Supplement">Supplement</option>
            <option value="PPE">PPE</option>
            <option value="Other">Other</option>
          </select>
        </div>

        {/* Price */}
        <div>
          <label className="label">Price (ETH) *</label>
          <input
            type="number"
            step="0.001"
            min="0.001"
            className="input"
            placeholder="0.1"
            {...register('price', { required: 'Price is required', min: { value: 0.001, message: 'Min 0.001 ETH' } })}
          />
          {errors.price && <p className="text-red-500 text-xs mt-1">{errors.price.message}</p>}
          <p className="text-xs text-gray-400 mt-1">
            You'll also send this amount as a security deposit (refunded when buyer confirms delivery).
          </p>
        </div>

        <button
          type="submit"
          disabled={step !== 'idle'}
          className="btn-primary w-full mt-2"
        >
          {step !== 'idle' ? stepLabels[step] : 'Mint & List'}
        </button>
      </form>
    </div>
  )
}
