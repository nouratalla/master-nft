import { Link, NavLink } from 'react-router-dom'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount } from 'wagmi'
import { ARBITRATOR_ADDRESS } from '../constants/addresses'

export default function Navbar() {
  const { address } = useAccount()
  const isArbitrator = address?.toLowerCase() === ARBITRATOR_ADDRESS.toLowerCase()

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-brand-600' : 'text-gray-600 hover:text-gray-900'
    }`

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-6">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 font-bold text-brand-700 text-lg shrink-0">
          <span className="text-2xl">🏥</span>
          <span className="hidden sm:block">Healthcare NFT</span>
        </Link>

        {/* Nav links */}
        <nav className="flex items-center gap-5">
          <NavLink to="/" end className={linkClass}>Marketplace</NavLink>
          {address && (
            <>
              <NavLink to="/list"         className={linkClass}>List Item</NavLink>
              <NavLink to="/my-listings"  className={linkClass}>My Listings</NavLink>
              <NavLink to="/my-purchases" className={linkClass}>My Purchases</NavLink>
              <NavLink to="/disputes"     className={linkClass}>
                Disputes {isArbitrator && <span className="ml-1 text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full">Arbitrator</span>}
              </NavLink>
            </>
          )}
        </nav>

        {/* Wallet button */}
        <ConnectButton chainStatus="icon" showBalance={false} />
      </div>
    </header>
  )
}
