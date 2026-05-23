import { Navigate, Route, Routes } from 'react-router-dom'

import { ErrorBoundary } from './components/ErrorBoundary'
import { Layout } from './components/Layout'
import { EvaluatePage } from './pages/EvaluatePage'
import { HistoryPage } from './pages/HistoryPage'
import { InvestigatePage } from './pages/InvestigatePage'
import { SuspiciousPage } from './pages/SuspiciousPage'

function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<InvestigatePage />} />
          <Route path="/suspicious" element={<SuspiciousPage />} />
          <Route path="/evaluate" element={<EvaluatePage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  )
}

export default App
