import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { HiOutlineSearch, HiOutlineStar, HiOutlineAcademicCap, HiOutlineBriefcase, HiOutlineChatAlt } from 'react-icons/hi';
import { FiUsers, FiHeart } from 'react-icons/fi';
import { getMentors, getCompatibilityScore } from '../../api/mentor';
import Card, { EmptyState } from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import { Link } from 'react-router-dom';
import clsx from 'clsx';

export default function FindMentor() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState({ expertise: '', availability: '' });
  const [selectedMentor, setSelectedMentor] = useState(null);

  const { data: mentors, isLoading } = useQuery({
    queryKey: ['mentors', search, filter],
    queryFn: async () => {
      const res = await getMentors({ search, ...filter });
      return res.data.mentors || [];
    },
  });

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-600 bg-green-50 border-green-200';
    if (score >= 60) return 'text-blue-600 bg-blue-50 border-blue-200';
    return 'text-gray-600 bg-gray-50 border-gray-200';
  };

  if (isLoading) return <PageLoader message="Finding mentors for you..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Find a Mentor</h1>
        <p className="page-subtitle">AI-matched mentors based on your goals and interests</p>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, skills, or expertise..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={filter.expertise}
          onChange={(e) => setFilter({ ...filter, expertise: e.target.value })}
          className="input-field w-full sm:w-44"
        >
          <option value="">All Expertise</option>
          <option value="web-dev">Web Development</option>
          <option value="ml">Machine Learning</option>
          <option value="system-design">System Design</option>
          <option value="career">Career Guidance</option>
          <option value="dsa">DSA & Algorithms</option>
        </select>
        <select
          value={filter.availability}
          onChange={(e) => setFilter({ ...filter, availability: e.target.value })}
          className="input-field w-full sm:w-40"
        >
          <option value="">Any Availability</option>
          <option value="this-week">This Week</option>
          <option value="weekend">Weekends</option>
          <option value="evening">Evenings</option>
        </select>
      </div>

      {/* Mentor Grid */}
      {mentors?.length === 0 ? (
        <EmptyState
          icon={FiUsers}
          title="No mentors found"
          description="Try adjusting your search criteria"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mentors?.map((mentor, idx) => (
            <motion.div
              key={mentor._id || idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
            >
              <Card hover onClick={() => setSelectedMentor(mentor)} className="h-full">
                <div className="flex items-start gap-3 mb-4">
                  <div className="h-12 w-12 rounded-full bg-gradient-to-br from-campus-orange-400 to-campus-orange-600 flex items-center justify-center text-white font-bold text-lg shrink-0">
                    {mentor.name?.charAt(0) || 'M'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 truncate">{mentor.name}</h3>
                    <p className="text-sm text-gray-500 truncate">{mentor.title || mentor.role}</p>
                    {mentor.company && (
                      <p className="text-xs text-gray-400">{mentor.company}</p>
                    )}
                  </div>
                </div>

                {/* Expertise Tags */}
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {mentor.expertise?.slice(0, 3).map((skill) => (
                    <span key={skill} className="px-2 py-0.5 text-xs rounded-full bg-campus-orange-50 text-campus-orange-700">
                      {skill}
                    </span>
                  ))}
                </div>

                {/* Stats */}
                <div className="flex items-center gap-4 text-xs text-gray-500 mb-3">
                  {mentor.rating && (
                    <span className="flex items-center gap-1">
                      <HiOutlineStar className="h-3.5 w-3.5 text-yellow-500" />
                      {mentor.rating}
                    </span>
                  )}
                  {mentor.sessions && (
                    <span className="flex items-center gap-1">
                      <HiOutlineChatAlt className="h-3.5 w-3.5" />
                      {mentor.sessions} sessions
                    </span>
                  )}
                  {mentor.experience && (
                    <span className="flex items-center gap-1">
                      <HiOutlineBriefcase className="h-3.5 w-3.5" />
                      {mentor.experience} yrs
                    </span>
                  )}
                </div>

                {/* Compatibility Score */}
                <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                  <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${getScoreColor(mentor.compatibility || 0)}`}>
                    <FiHeart className="h-3.5 w-3.5" />
                    {mentor.compatibility || 0}% Match
                  </div>
                  <Link
                    to={`/mentor/book?mentorId=${mentor._id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="text-xs font-medium text-campus-orange-600 hover:text-campus-orange-700"
                  >
                    Book Session →
                  </Link>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {/* Mentor Detail Modal */}
      <Modal
        open={!!selectedMentor}
        onClose={() => setSelectedMentor(null)}
        title={selectedMentor?.name}
        size="lg"
      >
        {selectedMentor && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-gradient-to-br from-campus-orange-400 to-campus-orange-600 flex items-center justify-center text-white font-bold text-2xl">
                {selectedMentor.name?.charAt(0)}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{selectedMentor.name}</h3>
                <p className="text-sm text-gray-500">{selectedMentor.title} {selectedMentor.company && `at ${selectedMentor.company}`}</p>
                <div className="flex items-center gap-3 mt-1">
                  {selectedMentor.rating && (
                    <span className="flex items-center gap-1 text-sm">
                      <HiOutlineStar className="h-4 w-4 text-yellow-500" />
                      {selectedMentor.rating}/5
                    </span>
                  )}
                  <span className={`px-2 py-0.5 rounded-full border text-xs font-medium ${getScoreColor(selectedMentor.compatibility || 0)}`}>
                    {selectedMentor.compatibility || 0}% Compatible
                  </span>
                </div>
              </div>
            </div>

            {selectedMentor.bio && (
              <div>
                <h4 className="font-medium text-gray-900 mb-1">About</h4>
                <p className="text-sm text-gray-600">{selectedMentor.bio}</p>
              </div>
            )}

            <div>
              <h4 className="font-medium text-gray-900 mb-2">Expertise</h4>
              <div className="flex flex-wrap gap-2">
                {selectedMentor.expertise?.map((skill) => (
                  <span key={skill} className="px-3 py-1 text-sm rounded-lg bg-campus-orange-50 text-campus-orange-700">
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t">
              <Link to={`/mentor/book?mentorId=${selectedMentor._id}`} className="btn-primary flex-1 text-center">
                Book a Session
              </Link>
              <button onClick={() => setSelectedMentor(null)} className="btn-secondary">
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
