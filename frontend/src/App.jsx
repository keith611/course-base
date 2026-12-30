import { useLayoutEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { CartProvider } from './contexts/CartContext.jsx'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Browse from './pages/Browse.jsx'
import Cart from './pages/Cart.jsx'
import Account from './pages/Account.jsx'
import FaqPage from './pages/Faq.jsx'
import DocumentDetails from './pages/DocumentDetails.jsx'
import Checkout from './pages/Checkout.jsx'
import HostedCheckoutReturn from './pages/HostedCheckoutReturn.jsx'
import PaymentProcessing from './pages/PaymentProcessing.jsx'
import { PaymentSuccess, PaymentFailed } from './pages/PaymentResult.jsx'
import { PurchaseAccess, RecoverPurchases, RedeemPurchases } from './pages/Access.jsx'
import { About, Contact, Terms, Privacy, RefundPolicy, CopyrightReport } from './pages/StaticPages.jsx'
import { Universities, Categories, NotFound } from './pages/Directory.jsx'
import ImageCredits from './pages/ImageCredits.jsx'
import StudyLibrary from './pages/StudyLibrary.jsx'
import { StudyLibraryProvider } from './contexts/StudyLibraryContext.jsx'

import { AdminAuthProvider, RequireAdmin } from './admin/AdminAuthContext.jsx'
import AdminLogin from './admin/AdminLogin.jsx'
import AdminLayout from './admin/AdminLayout.jsx'
import Dashboard from './admin/pages/Dashboard.jsx'
import DocumentsList from './admin/pages/DocumentsList.jsx'
import DocumentForm from './admin/pages/DocumentForm.jsx'
import Catalog from './admin/pages/Catalog.jsx'
import Purchases from './admin/pages/Purchases.jsx'
import Reviews from './admin/pages/Reviews.jsx'
import { CustomerAuthProvider, RequireCustomer } from './contexts/CustomerAuthContext.jsx'

export default function App() {
  const { pathname, hash } = useLocation()

  useLayoutEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1))
      if (target) {
        target.scrollIntoView({ block: 'start' })
        return
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    document.querySelector('.admin-main')?.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash])

  return (
    <AdminAuthProvider>
      <CartProvider>
        <CustomerAuthProvider>
          <StudyLibraryProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/browse" element={<Browse />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/account" element={<Account />} />
              <Route path="/universities" element={<Universities />} />
              <Route path="/categories" element={<Categories />} />
              <Route path="/documents/:id" element={<DocumentDetails />} />
              <Route path="/checkout/:id" element={<RequireCustomer><Checkout /></RequireCustomer>} />
              <Route path="/checkout/return/:orderId" element={<RequireCustomer><HostedCheckoutReturn /></RequireCustomer>} />
              <Route path="/pay/:orderId" element={<PaymentProcessing />} />
              <Route path="/pay/:orderId/success" element={<PaymentSuccess />} />
              <Route path="/pay/:orderId/failed" element={<PaymentFailed />} />
              <Route path="/access/:token" element={<PurchaseAccess />} />
              <Route path="/recover" element={<RecoverPurchases />} />
              <Route path="/recover/:token" element={<RedeemPurchases />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/refund-policy" element={<RefundPolicy />} />
              <Route path="/copyright" element={<CopyrightReport />} />
              <Route path="/faq" element={<FaqPage />} />
              <Route path="/image-credits" element={<ImageCredits />} />
              <Route path="/library" element={<StudyLibrary />} />
              <Route path="*" element={<NotFound />} />
            </Route>

            <Route path="/admin/login" element={<AdminLogin />} />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminLayout />
                </RequireAdmin>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="documents" element={<DocumentsList />} />
              <Route path="documents/new" element={<DocumentForm />} />
              <Route path="documents/:id" element={<DocumentForm />} />
              <Route path="catalog" element={<Catalog />} />
              <Route path="purchases" element={<Purchases />} />
              <Route path="reviews" element={<Reviews />} />
            </Route>
          </Routes>
          </StudyLibraryProvider>
        </CustomerAuthProvider>
      </CartProvider>
    </AdminAuthProvider>
  )
}

