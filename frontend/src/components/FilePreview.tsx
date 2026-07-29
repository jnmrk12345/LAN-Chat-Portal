import React, { useState } from 'react';
import { FileAttachment } from '../types';
import { filesAPI } from '../services/api';
import { X, ZoomIn, ZoomOut, Download, Minimize2, FileText, Info } from 'lucide-react';

interface FilePreviewProps {
  file: FileAttachment;
  onClose: () => void;
}

export const FilePreview: React.FC<FilePreviewProps> = ({ file, onClose }) => {
  const [zoom, setZoom] = useState(1);
  const isImage = file.mimeType.startsWith('image/');

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + 0.25, 3));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - 0.25, 0.5));
  };

  const handleResetZoom = () => {
    setZoom(1);
  };

  const handleDownload = () => {
    window.open(filesAPI.getDownloadUrl(file.id), '_blank');
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 select-none">
      {/* Top Bar Controls */}
      <div className="absolute top-0 inset-x-0 h-16 bg-black/40 border-b border-white/5 flex items-center justify-between px-6 z-10">
        <div className="flex items-center gap-2 min-w-0">
          <Info size={16} className="text-accentTeal flex-shrink-0" />
          <span className="text-sm font-medium text-white truncate max-w-md">{file.name}</span>
          <span className="text-xs text-gray-400">({formatBytes(file.size)})</span>
        </div>

        <div className="flex items-center gap-3">
          {isImage && (
            <>
              <button
                onClick={handleZoomOut}
                disabled={zoom <= 0.5}
                title="Zoom Out"
                className="p-2 text-gray-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ZoomOut size={18} />
              </button>
              <button
                onClick={handleResetZoom}
                title="Reset Zoom"
                className="p-2 text-gray-400 hover:text-white"
              >
                <Minimize2 size={18} />
              </button>
              <button
                onClick={handleZoomIn}
                disabled={zoom >= 3}
                title="Zoom In"
                className="p-2 text-gray-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ZoomIn size={18} />
              </button>
              <div className="h-4 w-px bg-white/10" />
            </>
          )}

          <button
            onClick={handleDownload}
            title="Download file"
            className="p-2.5 bg-accentTeal/10 text-accentTeal hover:bg-accentTeal/20 border border-accentTeal/20 hover:border-accentTeal/30 rounded-xl transition-all"
          >
            <Download size={18} />
          </button>

          <button
            onClick={onClose}
            title="Close Preview"
            className="p-2.5 bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 border border-white/5 rounded-xl transition-all"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Main Preview Container */}
      <div className="w-full h-full flex items-center justify-center overflow-auto pt-16 custom-scrollbar">
        {isImage ? (
          <div
            className="transition-transform duration-100 ease-out"
            style={{ transform: `scale(${zoom})` }}
          >
            <img
              src={filesAPI.getDownloadUrl(file.id)}
              alt={file.name}
              className="max-h-[80vh] max-w-[90vw] object-contain shadow-2xl rounded-lg border border-white/10"
            />
          </div>
        ) : (
          // File Details Card for non-image files
          <div className="bg-[#121235]/90 border border-white/10 rounded-2xl p-8 max-w-md w-full shadow-2xl flex flex-col items-center text-center">
            <div className="p-5 bg-white/5 border border-white/10 rounded-2xl mb-4 text-accentTeal">
              <FileText size={48} />
            </div>
            <h3 className="text-lg font-semibold text-white truncate max-w-full mb-1">{file.name}</h3>
            <p className="text-xs text-gray-400 mb-6">{file.mimeType}</p>

            <table className="w-full text-sm text-left border-y border-white/10 py-4 mb-6">
              <tbody>
                <tr>
                  <td className="py-2 text-gray-500 font-medium">File Size:</td>
                  <td className="py-2 text-white font-semibold text-right">{formatBytes(file.size)}</td>
                </tr>
                <tr>
                  <td className="py-2 text-gray-500 font-medium">File Type:</td>
                  <td className="py-2 text-white font-semibold text-right truncate max-w-[150px]">
                    {file.mimeType.split('/')[1]?.toUpperCase() || 'Unknown'}
                  </td>
                </tr>
              </tbody>
            </table>

            <button
              onClick={handleDownload}
              className="w-full py-3 bg-accentTeal hover:bg-emerald-400 text-slate-900 font-semibold rounded-xl transition-all shadow-lg hover:shadow-accentTeal/10 flex items-center justify-center gap-2"
            >
              <Download size={18} />
              Download File
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default FilePreview;
