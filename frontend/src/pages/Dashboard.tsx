import { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Search, ChevronDown, RefreshCw, FileText } from 'lucide-react';

export function DashboardPage() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

  const fetchDocuments = async () => {
    try {
      let url = `${API_URL}/documents/`;
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      if (search) params.append('search', search);

      const res = await axios.get(`${url}?${params.toString()}`);
      setDocuments(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDocuments();
    const interval = setInterval(fetchDocuments, 3000);
    return () => clearInterval(interval);
  }, [statusFilter, search]);

  return (
    <div className="max-w-6xl mx-auto mt-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">Documents Dashboard</h1>
          <p className="text-textMuted">Manage and track your document extraction processes.</p>
        </div>
        <button onClick={fetchDocuments} className="btn-secondary flex items-center gap-2">
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="glass-card p-6 mb-8 flex gap-4 items-center">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-textMuted" size={18} />
          <input 
            type="text" 
            placeholder="Search by filename..."
            className="glass-input w-full pl-11"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="relative w-48">
          <select 
            className="glass-input w-full appearance-none pr-10"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="queued">Queued</option>
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
          <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-textMuted pointer-events-none" size={16} />
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-[rgba(0,0,0,0.2)] border-b border-borderLayer">
            <tr>
              <th className="px-6 py-4 font-semibold text-textMuted">Document</th>
              <th className="px-6 py-4 font-semibold text-textMuted">Status</th>
              <th className="px-6 py-4 font-semibold text-textMuted">Progress</th>
              <th className="px-6 py-4 font-semibold text-textMuted">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borderLayer">
            {documents.map((doc, idx) => {
              const progress = doc.job ? doc.job.progress : 0;
              const stage = doc.job ? doc.job.current_stage : "Queued";
              return (
                <motion.tr 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  key={doc.id} 
                  className="hover:bg-[rgba(255,255,255,0.02)] transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <FileText className="text-textMuted" size={20} />
                      <span className="font-medium">{doc.filename}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`status-badge status-${doc.status.toLowerCase()}`}>
                      {doc.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 bg-black/40 rounded-full overflow-hidden w-32">
                        <div 
                          className="h-full bg-accent transition-all duration-500"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium text-textMuted">{progress}%</span>
                    </div>
                    {(doc.status === 'processing' || doc.status === 'queued') && (
                      <div className="text-xs text-textMuted mt-1">{stage}</div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <Link to={`/document/${doc.id}`} className="text-accent hover:text-accentHover font-medium hover:underline">
                      View Details
                    </Link>
                  </td>
                </motion.tr>
              )
            })}
            {documents.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center text-textMuted">
                  No documents found matching your criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
