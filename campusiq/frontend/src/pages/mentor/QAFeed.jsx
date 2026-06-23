import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { HiOutlineSearch, HiOutlineChatAlt2, HiOutlineThumbUp, HiOutlineReply, HiOutlinePlus } from 'react-icons/hi';
import { FiMessageCircle, FiSend } from 'react-icons/fi';
import { getQuestions, askQuestion, answerQuestion, searchQuestions, upvoteAnswer } from '../../api/mentor';
import Card, { EmptyState } from '../../components/Card';
import Modal from '../../components/Modal';
import { PageLoader } from '../../components/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import clsx from 'clsx';

export default function QAFeed() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [showAskModal, setShowAskModal] = useState(false);
  const [newQuestion, setNewQuestion] = useState({ title: '', body: '', tags: '' });
  const [expandedId, setExpandedId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const queryClient = useQueryClient();

  const { data: questions, isLoading } = useQuery({
    queryKey: ['qa-questions', search],
    queryFn: async () => {
      if (search) {
        const res = await searchQuestions(search);
        return res.data.questions || [];
      }
      const res = await getQuestions();
      return res.data.questions || [];
    },
  });

  const askMutation = useMutation({
    mutationFn: (data) => askQuestion(data),
    onSuccess: () => {
      toast.success('Question posted!');
      queryClient.invalidateQueries(['qa-questions']);
      setShowAskModal(false);
      setNewQuestion({ title: '', body: '', tags: '' });
    },
    onError: () => toast.error('Failed to post question'),
  });

  const answerMutation = useMutation({
    mutationFn: ({ questionId, body }) => answerQuestion(questionId, { body }),
    onSuccess: () => {
      toast.success('Answer posted!');
      queryClient.invalidateQueries(['qa-questions']);
      setReplyText('');
    },
    onError: () => toast.error('Failed to post answer'),
  });

  const upvoteMutation = useMutation({
    mutationFn: ({ questionId, answerId }) => upvoteAnswer(questionId, answerId),
    onSuccess: () => queryClient.invalidateQueries(['qa-questions']),
  });

  const handleAsk = () => {
    if (!newQuestion.title) {
      toast.error('Please enter a question title');
      return;
    }
    const tags = newQuestion.tags.split(',').map((t) => t.trim()).filter(Boolean);
    askMutation.mutate({ ...newQuestion, tags });
  };

  const handleAnswer = (questionId) => {
    if (!replyText.trim()) return;
    answerMutation.mutate({ questionId, body: replyText });
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Q&A Feed</h1>
          <p className="page-subtitle">Ask questions and get answers from mentors & peers</p>
        </div>
        <button onClick={() => setShowAskModal(true)} className="btn-primary">
          <HiOutlinePlus className="h-4 w-4 mr-1.5" />
          Ask Question
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search questions (semantic search)..."
          className="input-field pl-10"
        />
      </div>

      {/* Questions List */}
      {questions?.length === 0 ? (
        <EmptyState
          icon={FiMessageCircle}
          title="No questions yet"
          description="Be the first to ask a question!"
          action={
            <button onClick={() => setShowAskModal(true)} className="btn-primary">
              Ask a Question
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {questions?.map((q, idx) => (
            <motion.div
              key={q._id || idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
            >
              <Card className="hover:shadow-md transition-shadow">
                {/* Question Header */}
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-campus-orange-400 to-campus-purple-500 flex items-center justify-center text-white text-sm font-bold shrink-0">
                    {q.authorName?.charAt(0) || 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3
                      className="font-semibold text-gray-900 cursor-pointer hover:text-campus-blue-600 transition-colors"
                      onClick={() => setExpandedId(expandedId === q._id ? null : q._id)}
                    >
                      {q.title}
                    </h3>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                      <span>{q.authorName || 'Anonymous'}</span>
                      {q.createdAt && <span>{format(new Date(q.createdAt), 'MMM d, yyyy')}</span>}
                      <span className="flex items-center gap-1">
                        <HiOutlineChatAlt2 className="h-3.5 w-3.5" />
                        {q.answers?.length || 0} answers
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tags */}
                {q.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3 ml-12">
                    {q.tags.map((tag) => (
                      <span key={tag} className="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Body Preview */}
                {q.body && (
                  <p className="mt-3 ml-12 text-sm text-gray-600 line-clamp-2">{q.body}</p>
                )}

                {/* Expanded: Answers */}
                <AnimatePresence>
                  {expandedId === q._id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-4 pt-4 border-t border-gray-100 ml-12 space-y-4">
                        {/* Answers */}
                        {q.answers?.length > 0 ? (
                          q.answers.map((answer, aIdx) => (
                            <div key={answer._id || aIdx} className="flex gap-3 p-3 rounded-lg bg-gray-50">
                              <div className="h-7 w-7 rounded-full bg-campus-green-100 flex items-center justify-center text-campus-green-700 text-xs font-bold shrink-0">
                                {answer.authorName?.charAt(0) || 'A'}
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-sm font-medium text-gray-900">{answer.authorName || 'Anonymous'}</span>
                                  {answer.isMentor && (
                                    <span className="px-1.5 py-0.5 rounded text-xs bg-campus-orange-100 text-campus-orange-700 font-medium">Mentor</span>
                                  )}
                                  {answer.createdAt && (
                                    <span className="text-xs text-gray-400">{format(new Date(answer.createdAt), 'MMM d')}</span>
                                  )}
                                </div>
                                <p className="text-sm text-gray-700">{answer.body}</p>
                                <button
                                  onClick={() => upvoteMutation.mutate({ questionId: q._id, answerId: answer._id })}
                                  className="flex items-center gap-1 mt-2 text-xs text-gray-500 hover:text-campus-blue-600"
                                >
                                  <HiOutlineThumbUp className="h-3.5 w-3.5" />
                                  {answer.upvotes || 0}
                                </button>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-sm text-gray-400">No answers yet</p>
                        )}

                        {/* Reply Input */}
                        <div className="flex gap-2">
                          <input
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAnswer(q._id)}
                            className="input-field flex-1"
                            placeholder="Write an answer..."
                          />
                          <button
                            onClick={() => handleAnswer(q._id)}
                            disabled={!replyText.trim()}
                            className="btn-primary px-3"
                          >
                            <FiSend className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Expand Toggle */}
                <button
                  onClick={() => setExpandedId(expandedId === q._id ? null : q._id)}
                  className="mt-3 ml-12 text-xs text-campus-blue-600 hover:text-campus-blue-700 font-medium"
                >
                  {expandedId === q._id ? 'Collapse' : `View ${q.answers?.length || 0} answers →`}
                </button>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {/* Ask Question Modal */}
      <Modal open={showAskModal} onClose={() => setShowAskModal(false)} title="Ask a Question" size="lg">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Question Title *</label>
            <input
              value={newQuestion.title}
              onChange={(e) => setNewQuestion({ ...newQuestion, title: e.target.value })}
              className="input-field"
              placeholder="e.g., How to prepare for system design interviews?"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Details</label>
            <textarea
              value={newQuestion.body}
              onChange={(e) => setNewQuestion({ ...newQuestion, body: e.target.value })}
              className="input-field"
              rows={4}
              placeholder="Provide more context..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma-separated)</label>
            <input
              value={newQuestion.tags}
              onChange={(e) => setNewQuestion({ ...newQuestion, tags: e.target.value })}
              className="input-field"
              placeholder="e.g., system-design, interview, career"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={handleAsk}
              disabled={!newQuestion.title || askMutation.isPending}
              className="btn-primary flex-1"
            >
              {askMutation.isPending ? 'Posting...' : 'Post Question'}
            </button>
            <button onClick={() => setShowAskModal(false)} className="btn-secondary">
              Cancel
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
