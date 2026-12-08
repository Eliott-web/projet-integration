import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Temperature from '../pages/temperature/temperature'
import Humidite from '../pages/humidite/humidite'
import Fenetre from '../pages/fenetre/fenetre'
import Dashboard from '../pages/dashboard/dashboard'
import Control from '../pages/control/control'
import Notification from '../pages/notification/notification'
import WindowNotifications from '../pages/notification/window-notifications'
import Pompe from '../pages/pompe/pompe'
import Plantes from '../pages/plantes/plantes'
import Historique from '../pages/historique/historique'
import './App.css'

function App() {
  return (
    <BrowserRouter>
      <a className="skip-link" href="#main-content">Aller au contenu principal</a>
      <WindowNotifications />
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/temperature" element={<Temperature />} />
        <Route path="/humidite" element={<Humidite />} />
        <Route path="/fenetre" element={<Fenetre />} />
        <Route path="/control" element={<Control />} />
        <Route path="/notification" element={<Notification />} />
        <Route path="/pompe" element={<Pompe />} />
        <Route path="/plantes" element={<Plantes />} />
        <Route path="/historique" element={<Historique />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App