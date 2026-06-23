import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  HiOutlineBriefcase,
  HiOutlineAcademicCap,
  HiOutlineCalendar,
  HiOutlineUsers,
  HiOutlineArrowRight,
  HiOutlineTrendingUp,
  HiOutlineClipboardCheck,
  HiOutlineLightBulb,
} from 'react-icons/hi';
import { useAuth } from '../context/AuthContext';
import Card, { StatCard } from '../components/Card';
import { PageLoader } from '../components/LoadingSpinner';
import api from '../api/axios';

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
};

export default function Dashboard() {
  const { user } = useAuth();

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const res = await api.get('/api/dashboard/stats');
      return res.data;
    },
    placeholderData: {
      internships: { applied: 0, interviews: 0, fitScore: 0 },
      study: { quizzesTaken: 0, avgScore: 0, flashcardsDue: 0 },
      attendance: { overall: 0, todayClasses: 0, alerts: 0 },
      mentor: { sessions: 0, questionsAsked: 0, matchScore: 0 },
    },
  });

  const modules = [
    {
      name: 'InternMatch',
      description: 'AI-powered internship matching & application tracking',
      icon: HiOutlineBriefcase,
      color: 'blue',
      href: '/intern/jobs',
      stats: [
        { label: 'Applications', value: stats?.internships?.applied || 0 },
        { label: 'Interviews', value: stats?.internships?.interviews || 0 },
      ],
    },
    {
      name: 'StudyBot',
      description: 'Smart quizzes, flashcards & weakness analysis',
      icon: HiOutlineAcademicCap,
      color: 'purple',
      href: '/study/upload',
      stats: [
        { label: 'Quizzes', value: stats?.study?.quizzesTaken || 0 },
        { label: 'Avg Score', value: `${stats?.study?.avgScore || 0}%` },
      ],
    },
    {
      name: 'Attendance',
      description: 'Track attendance, predict shortfalls & manage marks',
      icon: HiOutlineCalendar,
      color: 'green',
      href: '/attendance/timetable',
      stats: [
        { label: 'Overall', value: `${stats?.attendance?.overall || 0}%` },
        { label: 'Today', value: `${stats?.attendance?.todayClasses || 0} classes` },
      ],
    },
    {
      name: 'MentorLink',
      description: 'Find mentors, book sessions & ask questions',
      icon: HiOutlineUsers,
      color: 'orange',
      href: '/mentor/find',
      stats: [
        { label: 'Sessions', value: stats?.mentor?.sessions || 0 },
        { label: 'Questions', value: stats?.mentor?.questionsAsked || 0 },
      ],
    },
  ];

  const colorClasses = {
    blue: {
      bg: 'bg-campus-blue-50',
      border: 'border-campus-blue-200',
      icon: 'text-campus-blue-600',
      gradient: 'from-campus-blue-500 to-campus-blue-600',
    },
    purple: {
      bg: 'bg-campus-purple-50',
      border: 'border-campus-purple-200',
      icon: 'text-campus-purple-600',
      gradient: 'from-campus-purple-500 to-campus-purple-600',
    },
    green: {
      bg: 'bg-campus-green-50',
      border: 'border-campus-green-200',
      icon: 'text-campus-green-600',
      gradient: 'from-campus-green-500 to-campus-green-600',
    },
    orange: {
      bg: 'bg-campus-orange-50',
      border: 'border-campus-orange-200',
      icon: 'text-campus-orange-600',
      gradient: 'from-campus-orange-500 to-campus-orange-600',
    },
  };

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div>
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-2xl sm:text-3xl font-bold text-gray-900"
        >
          Welcome back, {user?.name?.split(' ')[0] || 'Student'} 👋
        </motion.h1>
        <p className="mt-1 text-gray-500">Here's what's happening across your campus tools</p>
      </div>

      {/* Quick Stats */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <motion.div variants={item}>
          <StatCard
            title="Fit Score"
            value={`${stats?.internships?.fitScore || 85}%`}
            change="+5% this week"
            trend="up"
            icon={HiOutlineTrendingUp}
            color="blue"
          />
        </motion.div>
        <motion.div variants={item}>
          <StatCard
            title="Quiz Streak"
            value={stats?.study?.quizzesTaken || 12}
            change="3 due today"
            icon={HiOutlineLightBulb}
            color="purple"
          />
        </motion.div>
        <motion.div variants={item}>
          <StatCard
            title="Attendance"
            value={`${stats?.attendance?.overall || 78}%`}
            change={stats?.attendance?.alerts > 0 ? `${stats.attendance.alerts} alerts` : 'On track'}
            trend={stats?.attendance?.overall >= 75 ? 'up' : 'down'}
            icon={HiOutlineClipboardCheck}
            color="green"
          />
        </motion.div>
        <motion.div variants={item}>
          <StatCard
            title="Mentor Sessions"
            value={stats?.mentor?.sessions || 3}
            change="Next: Tomorrow"
            icon={HiOutlineUsers}
            color="orange"
          />
        </motion.div>
      </motion.div>

      {/* Module Cards */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Your Modules</h2>
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {modules.map((module) => (
            <motion.div key={module.name} variants={item}>
              <Link to={module.href}>
                <Card hover className="group">
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-xl ${colorClasses[module.color].bg}`}>
                      <module.icon className={`h-6 w-6 ${colorClasses[module.color].icon}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-gray-900">{module.name}</h3>
                        <HiOutlineArrowRight className="h-4 w-4 text-gray-400 group-hover:text-gray-600 group-hover:translate-x-1 transition-all" />
                      </div>
                      <p className="mt-1 text-sm text-gray-500">{module.description}</p>
                      <div className="mt-3 flex items-center gap-4">
                        {module.stats.map((stat) => (
                          <div key={stat.label}>
                            <span className="text-lg font-bold text-gray-900">{stat.value}</span>
                            <span className="ml-1 text-xs text-gray-500">{stat.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Upload Resume', href: '/intern/resume', color: 'blue' },
            { label: 'Take Quiz', href: '/study/quiz', color: 'purple' },
            { label: 'Mark Attendance', href: '/attendance/log', color: 'green' },
            { label: 'Ask Question', href: '/mentor/qa', color: 'orange' },
          ].map((action) => (
            <Link
              key={action.label}
              to={action.href}
              className={`p-4 rounded-xl border ${colorClasses[action.color].border} ${colorClasses[action.color].bg} text-center hover:shadow-md transition-all duration-200`}
            >
              <span className={`text-sm font-medium ${colorClasses[action.color].icon}`}>
                {action.label}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
