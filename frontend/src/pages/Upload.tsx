import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { motion } from 'framer-motion';
import { UploadCloud, File, Loader } from 'lucide-react';

export function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const navigate = useNavigate();

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const res = await axios.post(`${API_URL}/documents/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      navigate(`/document/${res.data.id}`);
    } catch (err) {
      console.error("Upload failed", err);
      alert("Failed to upload document");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto mt-20">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-12 text-center"
      >
        <div className="w-20 h-20 bg-accent/10 border border-accent/20 rounded-full flex items-center justify-center mx-auto mb-6">
          <UploadCloud className="text-accent w-10 h-10" />
        </div>
        <h1 className="text-3xl font-bold mb-4">Upload Document</h1>
        <p className="text-textMuted mb-8 max-w-md mx-auto">
          Upload your invoices, receipts, or forms. Our AI engine will securely process and extract the necessary fields.
        </p>
        
        <div className="relative border-2 border-dashed border-borderLayer hover:border-accent/50 rounded-xl p-10 transition-colors bg-[rgba(0,0,0,0.2)]">
          <input 
            type="file" 
            onChange={handleFileChange}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          {file ? (
            <div className="flex flex-col items-center gap-3">
              <File className="text-accent w-12 h-12" />
              <span className="font-medium text-lg">{file.name}</span>
              <span className="text-sm text-textMuted">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <span className="font-semibold text-lg">Click or drag file to this area to upload.</span>
              <span className="text-sm text-textMuted">Support for a single or bulk upload.</span>
            </div>
          )}
        </div>

        {file && (
          <motion.button
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={handleUpload}
            disabled={isUploading}
            className="btn-primary mt-8 w-full py-3 flex items-center justify-center gap-2 text-lg"
          >
            {isUploading ? <><Loader className="animate-spin" /> Processing...</> : "Start Extraction"}
          </motion.button>
        )}
      </motion.div>
    </div>
  )
}
