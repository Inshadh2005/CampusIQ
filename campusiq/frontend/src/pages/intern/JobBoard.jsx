import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { HiOutlineSearch, HiOutlineFilter, HiOutlineLocationMarker, HiOutlineBriefcase, HiOutlineClock } from 'react-icons/hi';
import { FiTarget } from 'react-icons/fi';
import { getJobs, getJobFitScore } from '../../api/intern';
import Card, { EmptyState } from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import toast from 'react-hot-toast';

export default function JobBoard() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState({ type: '', location: '' });
  const [selectedJob, setSelectedJob] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  const { data: jobs, isLoading } = useQuery({
    queryKey: ['jobs', search, filter],
    queryFn: async () => {
      const res = await getJobs({ search, ...filter });
      return res.data.jobs || [];
    },
  });

  const getFitColor = (score) => {
    if (score >= 80) return 'text-green-600 bg-green-50 border-green-200';
    if (score >= 60) return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    if (score >= 40) return 'text-orange-600 bg-orange-50 border-orange-200';
    return 'text-red-600 bg-red-50 border-red-200';
  };

  const getFitLabel = (score) => {
    if (score >= 80) return 'Excellent Match';
    if (score >= 60) return 'Good Match';
    if (score >= 40) return 'Fair Match';
    return 'Low Match';
  };

  if (isLoading) return <PageLoader message="Finding best matches..." />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="page-title">Job Board</h1>
        <p className="page-subtitle">AI-ranked internships based on your profile</p>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search jobs, companies, skills..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={filter.type}
          onChange={(e) => setFilter({ ...filter, type: e.target.value })}
          className="input-field w-full sm:w-40"
        >
          <option value="">All Types</option>
          <option value="internship">Internship</option>
          <option value="full-time">Full Time</option>
          <option value="part-time">Part Time</option>
        </select>
        <select
          value={filter.location}
          onChange={(e) => setFilter({ ...filter, location: e.target.value })}
          className="input-field w-full sm:w-40"
        >
          <option value="">All Locations</option>
          <option value="remote">Remote</option>
          <option value="onsite">On-site</option>
          <option value="hybrid">Hybrid</option>
        </select>
      </div>

      {/* Job Grid */}
      {jobs?.length === 0 ? (
        <EmptyState
          icon={HiOutlineBriefcase}
          title="No jobs found"
          description="Try adjusting your search or filters"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {jobs?.map((job, idx) => (
            <motion.div
              key={job._id || idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
            >
              <Card
                hover
                onClick={() => {
                  setSelectedJob(job);
                  setShowDetails(true);
                }}
                className="h-full flex flex-col"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-gray-100 flex items-center justify-center text-lg font-bold text-gray-600">
                      {job.company?.charAt(0) || 'C'}
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm line-clamp-1">{job.title}</h3>
                      <p className="text-xs text-gray-500">{job.company}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 mb-3">
                  {job.skills?.slice(0, 3).map((skill) => (
                    <span key={skill} className="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
                      {skill}
                    </span>
                  ))}
                  {job.skills?.length > 3 && (
                    <span className="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-500">
                      +{job.skills.length - 3}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-gray-500 mb-3">
                  <span className="flex items-center gap-1">
                    <HiOutlineLocationMarker className="h-3.5 w-3.5" />
                    {job.location || 'Remote'}
                  </span>
                  <span className="flex items-center gap-1">
                    <HiOutlineClock className="h-3.5 w-3.5" />
                    {job.type || 'Internship'}
                  </span>
                </div>

                <div className="mt-auto pt-3 border-t border-gray-100 flex items-center justify-between">
                  <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${getFitColor(job.fitScore || 0)}`}>
                    <FiTarget className="h-3.5 w-3.5" />
                    {job.fitScore || 0}% Fit
                  </div>
                  <span className="text-xs text-gray-400">{getFitLabel(job.fitScore || 0)}</span>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {/* Job Details Modal */}
      <Modal
        open={showDetails}
        onClose={() => setShowDetails(false)}
        title={selectedJob?.title}
        size="lg"
      >
        {selectedJob && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-lg bg-gray-100 flex items-center justify-center text-xl font-bold text-gray-600">
                {selectedJob.company?.charAt(0)}
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">{selectedJob.company}</h3>
                <p className="text-sm text-gray-500">{selectedJob.location} • {selectedJob.type}</p>
              </div>
              <div className={`ml-auto px-3 py-1.5 rounded-full border text-sm font-medium ${getFitColor(selectedJob.fitScore || 0)}`}>
                {selectedJob.fitScore || 0}% Match
              </div>
            </div>

            <div>
              <h4 className="font-medium text-gray-900 mb-2">Description</h4>
              <p className="text-sm text-gray-600 whitespace-pre-wrap">{selectedJob.description || 'No description available.'}</p>
            </div>

            <div>
              <h4 className="font-medium text-gray-900 mb-2">Required Skills</h4>
              <div className="flex flex-wrap gap-2">
                {selectedJob.skills?.map((skill) => (
                  <span key={skill} className="px-3 py-1 text-sm rounded-lg bg-campus-blue-50 text-campus-blue-700">
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            {selectedJob.salary && (
              <div>
                <h4 className="font-medium text-gray-900 mb-1">Stipend/Salary</h4>
                <p className="text-sm text-gray-600">{selectedJob.salary}</p>
              </div>
            )}

            <div className="flex gap-3 pt-4 border-t">
              <button
                onClick={() => {
                  toast.success('Application saved!');
                  setShowDetails(false);
                }}
                className="btn-primary flex-1"
              >
                Apply Now
              </button>
              <button
                onClick={() => setShowDetails(false)}
                className="btn-secondary"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
