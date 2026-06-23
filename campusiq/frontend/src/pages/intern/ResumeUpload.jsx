import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { HiOutlineDocumentText, HiOutlineUpload, HiOutlineCheck, HiOutlineX } from 'react-icons/hi';
import { FiFileText, FiCheckCircle } from 'react-icons/fi';
import { uploadResume, getResumeData, getSkills } from '../../api/intern';
import Card from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';

export default function ResumeUpload() {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const queryClient = useQueryClient();

  const { data: resumeData, isLoading } = useQuery({
    queryKey: ['resume'],
    queryFn: async () => {
      const res = await getResumeData();
      return res.data;
    },
  });

  const { data: skills } = useQuery({
    queryKey: ['skills'],
    queryFn: async () => {
      const res = await getSkills();
      return res.data.skills || [];
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (formData) => uploadResume(formData),
    onSuccess: (res) => {
      toast.success('Resume uploaded and parsed successfully!');
      queryClient.invalidateQueries(['resume']);
      queryClient.invalidateQueries(['skills']);
      setFile(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Upload failed');
    },
  });

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile?.type === 'application/pdf') {
      setFile(droppedFile);
    } else {
      toast.error('Please upload a PDF file');
    }
  }, []);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile?.type === 'application/pdf') {
      setFile(selectedFile);
    } else {
      toast.error('Please upload a PDF file');
    }
  };

  const handleUpload = () => {
    if (!file) return;
    const formData = new FormData();
    formData.append('resume', file);
    uploadMutation.mutate(formData);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Resume Upload</h1>
        <p className="page-subtitle">Upload your resume to get AI-powered job matching</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Section */}
        <Card>
          <h3 className="font-semibold text-gray-900 mb-4">Upload Resume</h3>

          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 ${
              dragActive
                ? 'border-campus-blue-500 bg-campus-blue-50'
                : file
                ? 'border-green-300 bg-green-50'
                : 'border-gray-300 hover:border-gray-400 bg-gray-50'
            }`}
          >
            {file ? (
              <div className="space-y-3">
                <div className="mx-auto h-12 w-12 rounded-xl bg-green-100 flex items-center justify-center">
                  <FiCheckCircle className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">{file.name}</p>
                  <p className="text-sm text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
                <button
                  onClick={() => setFile(null)}
                  className="text-sm text-red-600 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="mx-auto h-12 w-12 rounded-xl bg-gray-100 flex items-center justify-center">
                  <HiOutlineUpload className="h-6 w-6 text-gray-400" />
                </div>
                <div>
                  <p className="font-medium text-gray-700">Drop your resume here</p>
                  <p className="text-sm text-gray-500">or click to browse (PDF only)</p>
                </div>
              </div>
            )}

            <input
              type="file"
              accept=".pdf"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>

          <button
            onClick={handleUpload}
            disabled={!file || uploadMutation.isPending}
            className="btn-primary w-full mt-4"
          >
            {uploadMutation.isPending ? 'Analyzing...' : 'Upload & Analyze'}
          </button>
        </Card>

        {/* Parsed Skills */}
        <Card>
          <h3 className="font-semibold text-gray-900 mb-4">Extracted Skills</h3>

          {skills?.length > 0 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {skills.map((skill, idx) => (
                  <motion.span
                    key={skill}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.03 }}
                    className="px-3 py-1.5 rounded-lg bg-campus-blue-50 text-campus-blue-700 text-sm font-medium"
                  >
                    {skill}
                  </motion.span>
                ))}
              </div>
              <p className="text-sm text-gray-500">
                {skills.length} skills detected from your resume
              </p>
            </div>
          ) : (
            <div className="text-center py-8">
              <FiFileText className="mx-auto h-10 w-10 text-gray-300 mb-3" />
              <p className="text-sm text-gray-500">Upload your resume to see extracted skills</p>
            </div>
          )}

          {resumeData?.education && (
            <div className="mt-6 pt-4 border-t border-gray-100">
              <h4 className="text-sm font-medium text-gray-700 mb-2">Education</h4>
              <p className="text-sm text-gray-600">{resumeData.education}</p>
            </div>
          )}

          {resumeData?.experience && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <h4 className="text-sm font-medium text-gray-700 mb-2">Experience</h4>
              <p className="text-sm text-gray-600">{resumeData.experience}</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
