import React from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './Layout'
import Dashboard from './pages/Dashboard'
import Analyze from './pages/Analyze'
import Result from './pages/Result'
import Products from './pages/Products'
import Alerts from './pages/Alerts'
import BulkScan from './pages/BulkScan'
import PublicScan from './pages/PublicScan'
import PublicResult from './pages/PublicResult'
import RegulatorLogin from './pages/RegulatorLogin'
import RegulatorDashboard from './pages/RegulatorDashboard'
import RegulatorViolators from './pages/RegulatorViolators'

function App() {
  return (
    <Routes>
      {/* Regulator Portal */}
      <Route path="/regulator/login" element={<RegulatorLogin />} />
      <Route path="/regulator/dashboard" element={<RegulatorDashboard />} />
      <Route path="/regulator/violators" element={<RegulatorViolators />} />

      {/* Public standalone pages */}
      <Route path="/scan" element={<PublicScan />} />
      <Route path="/check/:id" element={<PublicResult />} />

      {/* Internal dashboard pages */}
      <Route path="/" element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="analyze" element={<Analyze />} />
        <Route path="result/:id" element={<Result />} />
        <Route path="products" element={<Products />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="bulk-scan" element={<BulkScan />} />
      </Route>
    </Routes>
  )
}

export default App
