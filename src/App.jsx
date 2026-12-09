import { Navigate, Route, Routes } from 'react-router-dom'
import Demo from './components/Demo'
import OraSketchLayout from './orasketch/OraSketchLayout'
import Dashboard from './orasketch/pages/Dashboard'
import LiveSession from './orasketch/pages/LiveSession'
import SessionsPage from './orasketch/pages/SessionsPage'
import SettingsPage from './orasketch/pages/SettingsPage'
import TrainingPage from './orasketch/pages/TrainingPage'
import WhiteboardPage from './orasketch/pages/WhiteboardPage'
import SharedSessionViewer from './orasketch/pages/SharedSessionViewer'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/orasketch" replace />} />
      <Route path="/orasketch/view/:token" element={<SharedSessionViewer />} />
      <Route path="/orasketch" element={<OraSketchLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="session" element={<LiveSession />} />
        <Route path="whiteboard" element={<WhiteboardPage />} />
        <Route path="training" element={<TrainingPage />} />
        <Route path="sessions" element={<SessionsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="/demo" element={<Demo />} />
      <Route path="*" element={<Navigate to="/orasketch" replace />} />
    </Routes>
  )
}

export default App
