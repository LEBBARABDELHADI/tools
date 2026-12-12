import { Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import OutilsDevops from './pages/OutilsDevops'
import './App.css'

// Version autonome : uniquement la page « Outils DevOps », sans verrou.
export default function App() {
  return (
    <Suspense fallback={<div role="status" style={{ padding: 40, textAlign: 'center' }}>Chargement…</div>}>
      <Routes>
        <Route path="/outils/:espace" element={<OutilsDevops />} />
        <Route path="*" element={<Navigate to="/outils/perso" replace />} />
      </Routes>
    </Suspense>
  )
}
