import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { UploadPage } from './pages/Upload';
import { DashboardPage } from './pages/Dashboard';
import { DetailPage } from './pages/Detail';
import { FileText, Upload, LayoutDashboard } from 'lucide-react';

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col">
        {/* Navbar */}
        <nav className="glass-card mt-6 mx-6 mb-8 flex items-center justify-between px-8 py-4 sticky top-6 z-50">
          <div className="flex items-center gap-3">
            <div className="bg-accent/20 p-2 rounded-lg border border-accent/30">
              <FileText className="text-accent" size={24} />
            </div>
            <span className="text-xl font-bold tracking-wide">NexusExtract</span>
          </div>
          <div className="flex gap-6">
            <Link to="/" className="flex items-center gap-2 text-textMuted hover:text-textMain transition-colors">
              <Upload size={18} /> Upload
            </Link>
            <Link to="/dashboard" className="flex items-center gap-2 text-textMuted hover:text-textMain transition-colors">
              <LayoutDashboard size={18} /> Dashboard
            </Link>
          </div>
        </nav>

        {/* Main Content */}
        <main className="flex-1 px-6 pb-12 overflow-hidden">
          <Routes>
            <Route path="/" element={<UploadPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/document/:id" element={<DetailPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}

export default App
