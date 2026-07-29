import React, { useState, useRef } from 'react';
import { filesAPI } from '../services/api';
import { UploadCloud, X, File, AlertCircle } from 'lucide-react';

interface FileUploadProps {
  roomId: number;
  onComplete: () => void;
  onCancel: () => void;
}

export const FileUpload: React.FC<FileUploadProps> = ({ roomId, onComplete, onCancel }) => {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (selectedFile: File) => {
    setError(null);
    const limit = 100 * 1024 * 1024; // 100MB
    if (selectedFile.size > limit) {
      setError('File size exceeds the 100MB limit.');
      return;
    }
    setFile(selectedFile);
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setError(null);
    setProgress(0);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('roomId', roomId.toString());

    try {
      await filesAPI.upload(formData, (progressEvent) => {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        setProgress(percentCompleted);
      });
      onComplete();
    } catch (err: any) {
      console.error('File upload failed:', err);
      setError(err.response?.data?.error || 'Upload failed. Please try again.');
      setUploading(false);
    }
  };

  return (
    <div className="bg-[#121235]/95 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl relative select-none">
      <button
        onClick={onCancel}
        disabled={uploading}
        className="absolute top-4 right-4 p-1 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-all"
      >
        <X size={18} />
      </button>

      <h4 className="text-sm font-semibold text-white mb-4">Upload File (Max 100MB)</h4>

      {error && (
        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {!file ? (
        // Drag and Drop Zone
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-all ${
            dragActive
              ? 'border-accentTeal bg-accentTeal/5'
              : 'border-white/15 hover:border-accentTeal/50 hover:bg-white/5'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleChange}
            className="hidden"
          />
          <UploadCloud size={36} className="text-gray-400 group-hover:text-accentTeal mb-3" />
          <p className="text-sm text-gray-200 font-medium">Drag & drop files here, or click to browse</p>
          <p className="text-xs text-gray-500 mt-1">Supports images, documents, videos, and archives</p>
        </div>
      ) : (
        // File Preview and Upload Controls
        <div className="space-y-4">
          <div className="flex items-center gap-3 bg-white/5 border border-white/10 p-3 rounded-xl">
            <div className="p-2 bg-white/5 rounded-lg text-accentTeal">
              <File size={24} />
            </div>
            <div className="flex-1 min-w-0">
              <h6 className="text-sm font-medium text-white truncate">{file.name}</h6>
              <span className="text-xs text-gray-400 mt-0.5 block">
                {(file.size / (1024 * 1024)).toFixed(2)} MB
              </span>
            </div>
            {!uploading && (
              <button
                onClick={() => setFile(null)}
                className="text-gray-400 hover:text-white"
              >
                <X size={18} />
              </button>
            )}
          </div>

          {uploading ? (
            // Upload Progress Bar
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-gray-400">
                <span>Uploading...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-accentTeal h-full transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : (
            // Action Buttons
            <div className="flex gap-3">
              <button
                onClick={() => setFile(null)}
                className="flex-1 py-2 px-4 border border-white/15 hover:border-white/20 text-white rounded-xl text-sm font-medium transition-colors"
              >
                Clear
              </button>
              <button
                onClick={handleUpload}
                className="flex-1 py-2 px-4 bg-accentTeal hover:bg-emerald-400 text-slate-900 rounded-xl text-sm font-semibold transition-colors"
              >
                Upload File
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FileUpload;
