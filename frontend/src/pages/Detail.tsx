import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Check, Download, AlertTriangle, RefreshCw, FileText } from 'lucide-react';

export function DetailPage() {
  const { id } = useParams();
  const [doc, setDoc] = useState<any>(null);
  const [formData, setFormData] = useState<any>({
    title: '', category: '', summary: '', keywords: ''
  });
  const [pollingInfo, setPollingInfo] = useState<any>(null);
  
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

  useEffect(() => {
    let pollingInterval: any;

    const fetchDoc = async () => {
      try {
        const res = await axios.get(`${API_URL}/documents/${id}`);
        setDoc(res.data);
        if (res.data.result) {
          setFormData({
            title: res.data.result.title || '',
            category: res.data.result.category || '',
            summary: res.data.result.summary || '',
            keywords: res.data.result.keywords ? res.data.result.keywords.join(', ') : ''
          });
        }

        if (res.data.status === 'queued' || res.data.status === 'processing') {
          // Poll every 2 seconds
          if (!pollingInterval) {
            pollingInterval = setInterval(async () => {
              const progRes = await axios.get(`${API_URL}/documents/progress/${id}`);
              setPollingInfo(progRes.data);
              
              if (progRes.data.status === 'completed' || progRes.data.status === 'failed') {
                clearInterval(pollingInterval);
                const finalRes = await axios.get(`${API_URL}/documents/${id}`);
                setDoc(finalRes.data);
                if (finalRes.data.result) {
                  setFormData({
                    title: finalRes.data.result.title || '',
                    category: finalRes.data.result.category || '',
                    summary: finalRes.data.result.summary || '',
                    keywords: finalRes.data.result.keywords ? finalRes.data.result.keywords.join(', ') : ''
                  });
                }
              }
            }, 2000);
          }
        }
      } catch (err) {
        console.error(err);
      }
    };

    fetchDoc();

    return () => {
      if (pollingInterval) clearInterval(pollingInterval);
    };
  }, [id]);

  const handleChange = (key: string, value: string) => {
    setFormData((prev: any) => ({ ...prev, [key]: value }));
  };

  const handleFinalize = async () => {
    try {
      // First update
      await axios.put(`${API_URL}/documents/${id}`, {
        title: formData.title,
        category: formData.category,
        summary: formData.summary,
        keywords: formData.keywords.split(',').map((k: string) => k.trim()).filter((k: string) => k)
      });
      // Then finalize
      await axios.post(`${API_URL}/documents/finalize/${id}`);
      alert('Document data finalized!');
    } catch (err) {
      console.error(err);
      alert('Error finalizing document.');
    }
  };

  const handleRetry = async () => {
    try {
      await axios.post(`${API_URL}/documents/retry/${id}`);
      window.location.reload();
    } catch(err) {
      console.error(err);
    }
  }

  if (!doc) return <div className="text-center mt-20 text-textMuted">Loading document data...</div>;

  const currentStatus = pollingInfo?.status || doc.status;
  const progressPercent = pollingInfo?.progress ?? (doc.job ? doc.job.progress : 0);
  const currentStage = pollingInfo?.current_stage || (doc.job ? doc.job.current_stage : 'queued');

  return (
    <div className="max-w-5xl mx-auto mt-10">
      <div className="flex items-center justify-between mb-8 glass-card p-6">
        <div>
          <h1 className="text-2xl font-bold mb-1">{doc.filename}</h1>
          <div className="flex items-center gap-3">
            <span className={`status-badge status-${currentStatus.toLowerCase()}`}>
              {currentStatus}
            </span>
            <span className="text-textMuted text-sm">ID: {doc.id}</span>
          </div>
        </div>
        <div className="flex gap-4">
          {(currentStatus === 'completed') && (
            <>
              <a href={`${API_URL}/documents/export/${id}?format=json`} download className="btn-secondary flex items-center gap-2">
                 JSON
              </a>
              <a href={`${API_URL}/documents/export/${id}?format=csv`} download className="btn-secondary flex items-center gap-2">
                <Download size={16} /> CSV
              </a>
              <button onClick={handleFinalize} className="btn-primary flex items-center gap-2">
                <Check size={16} /> Finalize
              </button>
            </>
          )}
          {currentStatus === 'failed' && (
            <button onClick={handleRetry} className="btn-primary flex items-center gap-2">
              <RefreshCw size={16} /> Retry
            </button>
          )}
        </div>
      </div>

      {(currentStatus === 'queued' || currentStatus === 'processing') && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="glass-card p-12 text-center"
        >
          <div className="w-16 h-16 border-4 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
          <h2 className="text-2xl font-bold mb-4">{progressPercent}% Complete</h2>
          <p className="text-textMuted text-lg">{currentStage}</p>
          <div className="w-full max-w-md mx-auto h-3 bg-black/40 rounded-full mt-8 overflow-hidden">
            <div 
              className="h-full bg-accent transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </motion.div>
      )}

      {currentStatus === 'failed' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-8 text-center bg-red-500/5">
          <AlertTriangle className="text-red-500 w-16 h-16 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-red-500 mb-2">Processing Failed</h2>
          <p className="text-red-400">{doc.job?.error_message || currentStage}</p>
        </motion.div>
      )}

      {currentStatus === 'completed' && doc.result && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-[1fr_400px] gap-6">
          <div className="glass-card p-6 flex flex-col items-center justify-center min-h-[500px] border-dashed">
            <FileText className="text-textMuted/30 w-24 h-24 mb-4" />
            <p className="text-textMuted">Document preview area.</p>
          </div>

          <div className="glass-card p-6 h-fit">
            <div className="flex items-center justify-between mb-6 border-b border-borderLayer pb-4">
              <h3 className="text-xl font-bold text-accent">Extracted Fields</h3>
              {doc.result.finalized && <span className="text-xs bg-green-500/20 text-green-400 px-2 py-1 rounded">Finalized</span>}
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-textMuted mb-2">Title</label>
                <input 
                  type="text" 
                  className="glass-input w-full"
                  value={formData.title}
                  onChange={(e) => handleChange('title', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm text-textMuted mb-2">Category</label>
                <input 
                  type="text" 
                  className="glass-input w-full"
                  value={formData.category}
                  onChange={(e) => handleChange('category', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm text-textMuted mb-2">Summary</label>
                <textarea 
                  className="glass-input w-full h-24 resize-none"
                  value={formData.summary}
                  onChange={(e) => handleChange('summary', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm text-textMuted mb-2">Keywords (comma separated)</label>
                <input 
                  type="text" 
                  className="glass-input w-full"
                  value={formData.keywords}
                  onChange={(e) => handleChange('keywords', e.target.value)}
                />
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
