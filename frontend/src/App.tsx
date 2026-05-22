import { Navigate, Route, Routes } from 'react-router-dom'

import { Layout } from './components/Layout'
import { EvaluatePage } from './pages/EvaluatePage'
import { InvestigatePage } from './pages/InvestigatePage'
import { SuspiciousPage } from './pages/SuspiciousPage'

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<InvestigatePage />} />
        <Route path="/suspicious" element={<SuspiciousPage />} />
        <Route path="/evaluate" element={<EvaluatePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default App
