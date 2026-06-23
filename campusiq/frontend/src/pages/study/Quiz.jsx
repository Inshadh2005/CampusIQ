import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { HiOutlineLightBulb, HiOutlineClock, HiOutlineCheck, HiOutlineX } from 'react-icons/hi';
import { FiPlay, FiAward } from 'react-icons/fi';
import { generateQuiz, getQuizzes, submitQuizAnswers } from '../../api/study';
import Card, { EmptyState } from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';

export default function Quiz() {
  const [mode, setMode] = useState('setup'); // setup | active | results
  const [quizConfig, setQuizConfig] = useState({ topic: '', numQuestions: 10, difficulty: 'medium', type: 'mixed' });
  const [currentQuiz, setCurrentQuiz] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timer, setTimer] = useState(0);
  const [results, setResults] = useState(null);

  const { data: quizHistory } = useQuery({
    queryKey: ['quizzes'],
    queryFn: async () => {
      const res = await getQuizzes();
      return res.data.quizzes || [];
    },
  });

  const generateMutation = useMutation({
    mutationFn: (data) => generateQuiz(data),
    onSuccess: (res) => {
      setCurrentQuiz(res.data.quiz);
      setMode('active');
      setCurrentIdx(0);
      setAnswers({});
      setTimer(0);
      toast.success('Quiz generated! Good luck!');
    },
    onError: () => toast.error('Failed to generate quiz'),
  });

  const submitMutation = useMutation({
    mutationFn: ({ quizId, answers }) => submitQuizAnswers(quizId, answers),
    onSuccess: (res) => {
      setResults(res.data);
      setMode('results');
    },
    onError: () => toast.error('Failed to submit quiz'),
  });

  // Timer
  useEffect(() => {
    if (mode !== 'active') return;
    const interval = setInterval(() => setTimer((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [mode]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleAnswer = (questionId, answer) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
  };

  const handleSubmit = () => {
    if (!currentQuiz) return;
    submitMutation.mutate({ quizId: currentQuiz._id, answers });
  };

  const currentQuestion = currentQuiz?.questions?.[currentIdx];
  const progress = currentQuiz ? ((currentIdx + 1) / currentQuiz.questions.length) * 100 : 0;

  // Setup Mode
  if (mode === 'setup') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="page-title">AI Quiz</h1>
          <p className="page-subtitle">Generate smart quizzes from your study material</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <h3 className="font-semibold text-gray-900 mb-4">Configure Quiz</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Topic</label>
                <input
                  value={quizConfig.topic}
                  onChange={(e) => setQuizConfig({ ...quizConfig, topic: e.target.value })}
                  className="input-field"
                  placeholder="e.g., Data Structures, Operating Systems"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Questions</label>
                  <select
                    value={quizConfig.numQuestions}
                    onChange={(e) => setQuizConfig({ ...quizConfig, numQuestions: +e.target.value })}
                    className="input-field"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={15}>15</option>
                    <option value={20}>20</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
                  <select
                    value={quizConfig.difficulty}
                    onChange={(e) => setQuizConfig({ ...quizConfig, difficulty: e.target.value })}
                    className="input-field"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                <div className="flex gap-2">
                  {['mixed', 'mcq', 'short-answer'].map((type) => (
                    <button
                      key={type}
                      onClick={() => setQuizConfig({ ...quizConfig, type })}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                        quizConfig.type === type
                          ? 'bg-campus-purple-100 text-campus-purple-700 border border-campus-purple-200'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {type === 'mcq' ? 'MCQ' : type === 'short-answer' ? 'Short Answer' : 'Mixed'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => generateMutation.mutate(quizConfig)}
                disabled={!quizConfig.topic || generateMutation.isPending}
                className="btn-primary w-full"
              >
                {generateMutation.isPending ? 'Generating...' : (
                  <><FiPlay className="h-4 w-4 mr-1.5" /> Start Quiz</>
                )}
              </button>
            </div>
          </Card>

          {/* History */}
          <Card>
            <h3 className="font-semibold text-gray-900 mb-4">Recent Quizzes</h3>
            {quizHistory?.length > 0 ? (
              <div className="space-y-3">
                {quizHistory.slice(0, 5).map((quiz) => (
                  <div key={quiz._id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{quiz.topic}</p>
                      <p className="text-xs text-gray-500">{quiz.numQuestions} questions • {quiz.difficulty}</p>
                    </div>
                    <span className={`text-sm font-bold ${(quiz.score || 0) >= 70 ? 'text-green-600' : 'text-orange-600'}`}>
                      {quiz.score || 0}%
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={HiOutlineLightBulb} title="No quizzes yet" description="Generate your first quiz!" />
            )}
          </Card>
        </div>
      </div>
    );
  }

  // Active Mode
  if (mode === 'active' && currentQuestion) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Progress Bar */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-500">Question {currentIdx + 1} of {currentQuiz.questions.length}</span>
          <span className="flex items-center gap-1 text-sm text-gray-500">
            <HiOutlineClock className="h-4 w-4" />
            {formatTime(timer)}
          </span>
        </div>
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-campus-purple-500 rounded-full"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Question */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIdx}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <Card>
              <h3 className="text-lg font-medium text-gray-900 mb-6">{currentQuestion.question}</h3>

              {currentQuestion.type === 'mcq' ? (
                <div className="space-y-3">
                  {currentQuestion.options?.map((option, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleAnswer(currentQuestion._id || currentIdx, option)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                        answers[currentQuestion._id || currentIdx] === option
                          ? 'border-campus-purple-500 bg-campus-purple-50'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <span className="text-sm">{option}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <textarea
                  value={answers[currentQuestion._id || currentIdx] || ''}
                  onChange={(e) => handleAnswer(currentQuestion._id || currentIdx, e.target.value)}
                  className="input-field"
                  rows={4}
                  placeholder="Type your answer..."
                />
              )}
            </Card>
          </motion.div>
        </AnimatePresence>

        {/* Navigation */}
        <div className="flex justify-between">
          <button
            onClick={() => setCurrentIdx(Math.max(0, currentIdx - 1))}
            disabled={currentIdx === 0}
            className="btn-secondary"
          >
            Previous
          </button>
          {currentIdx === currentQuiz.questions.length - 1 ? (
            <button onClick={handleSubmit} className="btn-primary">
              Submit Quiz
            </button>
          ) : (
            <button
              onClick={() => setCurrentIdx(currentIdx + 1)}
              className="btn-primary"
            >
              Next
            </button>
          )}
        </div>
      </div>
    );
  }

  // Results Mode
  if (mode === 'results') {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="text-center py-8">
            <FiAward className={`mx-auto h-16 w-16 ${(results?.score || 0) >= 70 ? 'text-green-500' : 'text-orange-500'}`} />
            <h2 className="mt-4 text-2xl font-bold text-gray-900">Quiz Complete!</h2>
            <p className="mt-2 text-4xl font-bold text-campus-purple-600">{results?.score || 0}%</p>
            <p className="text-sm text-gray-500 mt-1">
              {results?.correct || 0} out of {results?.total || 0} correct
            </p>
            <p className="text-xs text-gray-400 mt-2">Time: {formatTime(timer)}</p>
            <div className="mt-6 flex justify-center gap-3">
              <button onClick={() => setMode('setup')} className="btn-primary">
                New Quiz
              </button>
              <button onClick={() => { setMode('active'); setCurrentIdx(0); }} className="btn-secondary">
                Review Answers
              </button>
            </div>
          </Card>
        </motion.div>
      </div>
    );
  }

  return <PageLoader />;
}
