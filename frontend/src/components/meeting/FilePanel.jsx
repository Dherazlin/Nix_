import React, { useRef, useState, useEffect } from 'react';
import { Paperclip, Download, File, UploadCloud, Loader2, AlertCircle } from 'lucide-react';
import { meetingApi } from '../../utils/api';
import Button from '../common/Button';
import EmptyState from '../common/EmptyState';
import SidePanel from './SidePanel';

export default function FilePanel({ isOpen, roomId, onClose, sharedFiles, onUploadComplete }) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const fileInputRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [sharedFiles]);

  const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setUploadError(null);
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('File exceeds 10MB limit.');
      return;
    }
    try {
      setIsUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      const res = await meetingApi.uploadFile(roomId, formData);
      if (res.success) {
        onUploadComplete(res.file);
      } else {
        setUploadError(res.message || 'Failed to upload file');
      }
    } catch (err) {
      console.error('[FilePanel] Upload error:', err);
      setUploadError(err.message || 'An error occurred during upload.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <SidePanel
      isOpen={isOpen}
      onClose={onClose}
      title="Files"
      icon={Paperclip}
      footer={
        <div className="flex flex-col gap-2">
          {uploadError && (
            <div
              className="p-2.5 rounded-xl flex items-start gap-2"
              style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)' }}
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-xs text-rose-400">{uploadError}</p>
            </div>
          )}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.zip"
          />
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            variant="lavender"
            size="md"
            className="w-full"
            icon={isUploading ? Loader2 : UploadCloud}
            loading={isUploading}
          >
            {isUploading ? 'Uploading…' : 'Upload File'}
          </Button>
          <p className="text-center text-[10px] text-nix-muted/50">Max size: 10MB</p>
        </div>
      }
    >
      <div ref={scrollRef} className="flex-1 space-y-2">
        {sharedFiles.length === 0 ? (
          <EmptyState
            icon={Paperclip}
            title="No files yet"
            description="Upload a file to share it with everyone in this nook."
            className="border-transparent bg-transparent py-10"
          />
        ) : (
          sharedFiles.map((file) => (
            <div
              key={file._id}
              className="group rounded-xl p-3 transition-colors"
              style={{ background: 'rgba(52, 42, 84, 0.4)', border: '1px solid rgba(57, 51, 79, 0.5)' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(182, 161, 245, 0.25)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(57, 51, 79, 0.5)'; }}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(182, 161, 245, 0.1)', border: '1px solid rgba(182, 161, 245, 0.15)', color: '#B6A1F5' }}
                >
                  <File className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-nix-text truncate" title={file.originalName}>
                    {file.originalName}
                  </p>
                  <p className="text-[10px] text-nix-muted mt-0.5">
                    {formatFileSize(file.size)} · {file.uploaderName}
                  </p>
                </div>
                <a
                  href={meetingApi.getDownloadUrl(roomId, file._id)}
                  download={file.originalName}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 text-nix-muted hover:text-nix-lavender transition-colors rounded-lg shrink-0"
                  title="Download"
                  style={{ '--hover-bg': 'rgba(182, 161, 245, 0.1)' }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(182, 161, 245, 0.1)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <Download className="w-4 h-4" />
                </a>
              </div>
            </div>
          ))
        )}
      </div>
    </SidePanel>
  );
}
