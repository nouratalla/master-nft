import { PINATA_JWT } from '../constants/addresses'

const PINATA_BASE = 'https://api.pinata.cloud'

/** Upload a file to IPFS via Pinata, returns the IPFS hash (CID) */
export async function uploadFileToPinata(file: File): Promise<string> {
  const form = new FormData()
  form.append('file', file)
  form.append('pinataMetadata', JSON.stringify({ name: file.name }))

  const res = await fetch(`${PINATA_BASE}/pinning/pinFileToIPFS`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${PINATA_JWT}` },
    body: form,
  })

  if (!res.ok) throw new Error(`Pinata file upload failed: ${res.statusText}`)
  const data = await res.json()
  return data.IpfsHash as string
}

/** Upload a JSON metadata object to IPFS, returns the IPFS hash (CID) */
export async function uploadJsonToPinata(metadata: object, name: string): Promise<string> {
  const res = await fetch(`${PINATA_BASE}/pinning/pinJSONToIPFS`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PINATA_JWT}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ pinataMetadata: { name }, pinataContent: metadata }),
  })

  if (!res.ok) throw new Error(`Pinata JSON upload failed: ${res.statusText}`)
  const data = await res.json()
  return data.IpfsHash as string
}
