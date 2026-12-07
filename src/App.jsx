import { useState, useEffect, useCallback } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { trackWhatsApp } from './analytics.js'
import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
import PortfolioCases from './components/PortfolioCases.jsx'
import InvestmentPackages from './components/InvestmentPackages.jsx'
import Sectors from './components/Sectors.jsx'
import Process from './components/Process.jsx'
import FAQ from './components/FAQ.jsx'
import ContactModal from './components/ContactModal.jsx'
import Footer from './components/Footer.jsx'
import WhatsAppButton from './components/WhatsAppButton.jsx'

export default function App() {
  const [modalOpen, setModalOpen] = useState(false)
  const [preselect, setPreselect] = useState('')
  const [monthly, setMonthly] = useState(false)
  const openModal = (pkg = '') => { setPreselect(pkg); setModalOpen(true) }
  const closeModal = useCallback(() => setModalOpen(false), [])

  // El menú y los enlaces directos (#mantenimiento / #paquetes) cambian el tipo de plan mostrado
  const showPlans = (id) => {
    if (id === 'mantenimiento') setMonthly(true)
    if (id === 'paquetes' || id === 'servicios') setMonthly(false)
  }
  useEffect(() => {
    const onHash = () => showPlans(window.location.hash.slice(1))
    onHash() // enlace directo, p. ej. /#mantenimiento
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Registra cada clic en un enlace de WhatsApp con su origen (atributo data-origen)
  useEffect(() => {
    const onClick = (e) => {
      const a = e.target.closest?.('a[href^="https://wa.me/"]')
      if (a) trackWhatsApp(a.dataset.origen || 'otro')
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
  return (
    <>
      <Navbar onContact={() => openModal()} onNavigate={showPlans} />
      <main>
        <Hero />
        <InvestmentPackages onQuote={openModal} monthly={monthly} setMonthly={setMonthly} />
        <PortfolioCases />
        <Sectors />
        <Process />
        <FAQ />
      </main>
      <Footer onContact={() => openModal()} />
      <WhatsAppButton />
      <Analytics />
      {modalOpen && <ContactModal initialPackage={preselect} onClose={closeModal} />}
    </>
  )
}
