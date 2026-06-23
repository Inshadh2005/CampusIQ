import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import {
  HiOutlineHome,
  HiOutlineBriefcase,
  HiOutlineDocumentText,
  HiOutlineAcademicCap,
  HiOutlineBookOpen,
  HiOutlineCalendar,
  HiOutlineClipboardCheck,
  HiOutlineChartBar,
  HiOutlineCalculator,
  HiOutlineUsers,
  HiOutlineChatAlt2,
  HiOutlineClock,
  HiOutlineLightBulb,
  HiOutlineMail,
  HiOutlineX,
} from 'react-icons/hi';
import { FiTarget, FiTrendingUp } from 'react-icons/fi';

const navigation = [
  { name: 'Dashboard', href: '/', icon: HiOutlineHome },
  {
    section: 'InternMatch',
    color: 'campus-blue',
    items: [
      { name: 'Job Board', href: '/intern/jobs', icon: HiOutlineBriefcase },
      { name: 'Resume', href: '/intern/resume', icon: HiOutlineDocumentText },
      { name: 'Skill Gaps', href: '/intern/skills', icon: FiTarget },
      { name: 'Applications', href: '/intern/applications', icon: HiOutlineClipboardCheck },
      { name: 'Cold Email', href: '/intern/cold-email', icon: HiOutlineMail },
    ],
  },
  {
    section: 'StudyBot',
    color: 'campus-purple',
    items: [
      { name: 'Upload Notes', href: '/study/upload', icon: HiOutlineBookOpen },
      { name: 'Quiz', href: '/study/quiz', icon: HiOutlineLightBulb },
      { name: 'Heatmap', href: '/study/heatmap', icon: HiOutlineChartBar },
      { name: 'Flashcards', href: '/study/flashcards', icon: HiOutlineAcademicCap },
    ],
  },
  {
    section: 'Attendance',
    color: 'campus-green',
    items: [
      { name: 'Timetable', href: '/attendance/timetable', icon: HiOutlineCalendar },
      { name: 'Daily Log', href: '/attendance/log', icon: HiOutlineClipboardCheck },
      { name: 'Prediction', href: '/attendance/prediction', icon: FiTrendingUp },
      { name: 'Marks & CGPA', href: '/attendance/marks', icon: HiOutlineCalculator },
    ],
  },
  {
    section: 'MentorLink',
    color: 'campus-orange',
    items: [
      { name: 'Find Mentor', href: '/mentor/find', icon: HiOutlineUsers },
      { name: 'Book Session', href: '/mentor/book', icon: HiOutlineClock },
      { name: 'Q&A Feed', href: '/mentor/qa', icon: HiOutlineChatAlt2 },
    ],
  },
];

export default function Sidebar({ open, onClose }) {
  const location = useLocation();

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-gray-100">
        <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-campus-blue-600 to-campus-purple-600 flex items-center justify-center">
          <span className="text-white font-bold text-lg">C</span>
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900">CampusIQ</h1>
          <p className="text-xs text-gray-500">Smart Campus Platform</p>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden ml-auto p-1 text-gray-400 hover:text-gray-600"
        >
          <HiOutlineX className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-4 space-y-6">
        {navigation.map((item, idx) => {
          if (item.href) {
            return (
              <NavLink
                key={item.name}
                to={item.href}
                end
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                    isActive
                      ? 'bg-campus-blue-50 text-campus-blue-700'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  )
                }
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {item.name}
              </NavLink>
            );
          }

          return (
            <div key={item.section}>
              <p className="px-3 mb-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {item.section}
              </p>
              <div className="space-y-1">
                {item.items.map((subItem) => (
                  <NavLink
                    key={subItem.href}
                    to={subItem.href}
                    className={({ isActive }) =>
                      clsx(
                        'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-200',
                        isActive
                          ? `bg-${item.color}-50/80 text-${item.color}-700 font-medium`
                          : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      )
                    }
                  >
                    <subItem.icon className="h-4.5 w-4.5 shrink-0" />
                    {subItem.name}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-gray-100">
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gradient-to-r from-campus-blue-50 to-campus-purple-50">
          <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-xs text-gray-600">AI Services Active</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile sidebar */}
      <motion.aside
        initial={{ x: -280 }}
        animate={{ x: open ? 0 : -280 }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="fixed inset-y-0 left-0 z-50 w-[280px] bg-white border-r border-gray-200 lg:hidden"
      >
        {sidebarContent}
      </motion.aside>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-[280px] lg:flex-col lg:border-r lg:border-gray-200 lg:bg-white">
        {sidebarContent}
      </aside>
    </>
  );
}
