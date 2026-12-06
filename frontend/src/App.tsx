import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import MarketplacePage from './pages/Marketplace'
import ItemDetailPage from './pages/ItemDetail'
import ListItemPage from './pages/ListItem'
import MyListingsPage from './pages/MyListings'
import MyPurchasesPage from './pages/MyPurchases'
import DeliveryPage from './pages/Delivery'
import SigningPage from './pages/Signing'
import DisputesPage from './pages/Disputes'

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8">
        <Routes>
          <Route path="/"                element={<MarketplacePage />} />
          <Route path="/item/:id"        element={<ItemDetailPage />} />
          <Route path="/list"            element={<ListItemPage />} />
          <Route path="/my-listings"     element={<MyListingsPage />} />
          <Route path="/my-purchases"    element={<MyPurchasesPage />} />
          <Route path="/delivery/:id"    element={<DeliveryPage />} />
          <Route path="/sign/:id"        element={<SigningPage />} />
          <Route path="/disputes"        element={<DisputesPage />} />
        </Routes>
      </main>
    </div>
  )
}
