import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { HiOutlineUpload, HiOutlineDocumentText, HiOutlineTrash, HiOutlineClock } from 'react-icons/hi';
import { FiFile, FiCheckCircle } from 'react-icons/fi';
import { uploadDocument, getDocuments, deleteDocument } from '../../api/study';
import Card, { EmptyState } from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export default function Upload() {
  const [dragActive, setDragActive] = useState(false);
  const [files, setFiles] = useState([]);
  const queryClient = useQueryClient();

  const { data: documents, isLoading } = useQuery({
    queryKey: ['study-documents'],
    queryFn: async () => {
      const res = await getDocuments();
      return res.data.documents || [];
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (formData) => uploadDocument(formData),
    onSuccess: () => {
      toast.success('Document uploaded and processed!');
      queryClient.invalidateQueries(['study-documents']);
      setFiles([]);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Upload failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteDocument(id),
    onSuccess: () => {
      toast.success('Document deleted');
      queryClient.invalidateQueries(['study-documents']);
    },
  });

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const droppedFiles = Array.from(e.dataTransfer.files).filter(
      (f) => f.type === 'application/pdf' || f.type.includes('text')
    );
    if (droppedFiles.length) setFiles(droppedFiles);
    else toast.error('Please upload PDF or text files');
  }, []);

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files);
    setFiles(selected);
  };

  const handleUpload = () => {
    if (!files.length) return;
    files.forEach((file) => {
      const formData = new FormData();
      formData.append('document', file);
      uploadMutation.mutate(formData);
    });
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Upload Study Material</h1>
        <p className="page-subtitle">Upload notes and textbooks for AI-powered study tools</p>
      </div>

      {/* Upload Zone */}
      <Card>
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-xl p-10 text-center transition-all ${
            dragActive
              ? 'border-campus-purple-500 bg-campus-purple-50'
              : files.length
              ? 'border-green-300 bg-green-50'
              : 'border-gray-300 hover:border-gray-400 bg-gray-50'
          }`}
        >
          {files.length > 0 ? (
            <div className="space-y-3">
              <FiCheckCircle className="mx-auto h-10 w-10 text-green-500" />
              <div>
                {files.map((f) => (
                  <p key={f.name} className="text-sm font-medium text-gray-900">{f.name}</p>
                ))}
                <p className="text-xs text-gray-500 mt-1">{files.length} file(s) selected</p>
              </div>
              <button onClick={() => setFiles([])} className="text-sm text-red-600 hover:text-red-700">
                Clear selection
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <HiOutlineUpload className="mx-auto h-10 w-10 text-gray-400" />
              <div>
                <p className="font-medium text-gray-700">Drop your study materials here</p>
                <p className="text-sm text-gray-500">PDF, TXT supported (max 10MB)</p>
              </div>
            </div>
          )}
          <input
            type="file"
            accept=".pdf,.txt,.doc,.docx"
            multiple
            onChange={handleFileChange}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>

        <button
          onClick={handleUpload}
          disabled={!files.length || uploadMutation.isPending}
          className="btn-primary w-full mt-4"
        >
          {uploadMutation.isPending ? 'Processing...' : 'Upload & Process'}
        </button>
      </Card>

      {/* Uploaded Documents */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Your Documents</h2>
        {documents?.length === 0 ? (
          <EmptyState
            icon={HiOutlineDocumentText}
            title="No documents yet"
            description="Upload your first study material to get started"
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {documents?.map((doc, idx) => (
              <motion.div
                key={doc._id || idx}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: idx * 0.05 }}
              >
                <Card hover className="group">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-campus-purple-50">
                      <FiFile className="h-5 w-5 text-campus-purple-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-gray-900 truncate">{doc.name || doc.filename}</h4>
                      <p className="text-xs text-gray-500 mt-0.5">{doc.pages || '?'} pages • {doc.topics?.length || 0} topics</p>
                      {doc.createdAt && (
                        <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                          <HiOutlineClock className="h-3 w-3" />
                          {format(new Date(doc.createdAt), 'MMM d, yyyy')}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => deleteMutation.mutate(doc._id)}
                      className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-all"
                    >
                      <HiOutlineTrash className="h-4 w-4" />
                    </button>
                  </div>
                  {doc.topics?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {doc.topics.slice(0, 4).map((topic) => (
                        <span key={topic} className="px-2 py-0.5 text-xs rounded-full bg-campus-purple-50 text-campus-purple-700">
                          {topic}
                        </span>
                      ))}
                    </div>
                  )}
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
