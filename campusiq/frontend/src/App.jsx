import { Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import JobBoard from './pages/intern/JobBoard';
import ResumeUpload from './pages/intern/ResumeUpload';
import SkillGaps from './pages/intern/SkillGaps';
import ApplicationTracker from './pages/intern/ApplicationTracker';
import ColdEmail from './pages/intern/ColdEmail';
import Upload from './pages/study/Upload';
import Quiz from './pages/study/Quiz';
import Heatmap from './pages/study/Heatmap';
import Flashcards from './pages/study/Flashcards';
import Timetable from './pages/attendance/Timetable';
import DailyLog from './pages/attendance/DailyLog';
import Prediction from './pages/attendance/Prediction';
import Marks from './pages/attendance/Marks';
import FindMentor from './pages/mentor/FindMentor';
import BookSession from './pages/mentor/BookSession';
import QAFeed from './pages/mentor/QAFeed';

export default function App() {
  return (
    <AnimatePresence mode="wait">
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected Routes */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />

          {/* InternMatch */}
          <Route path="intern">
            <Route path="jobs" element={<JobBoard />} />
            <Route path="resume" element={<ResumeUpload />} />
            <Route path="skills" element={<SkillGaps />} />
            <Route path="applications" element={<ApplicationTracker />} />
            <Route path="cold-email" element={<ColdEmail />} />
          </Route>

          {/* StudyBot */}
          <Route path="study">
            <Route path="upload" element={<Upload />} />
            <Route path="quiz" element={<Quiz />} />
            <Route path="heatmap" element={<Heatmap />} />
            <Route path="flashcards" element={<Flashcards />} />
          </Route>

          {/* Attendance */}
          <Route path="attendance">
            <Route path="timetable" element={<Timetable />} />
            <Route path="log" element={<DailyLog />} />
            <Route path="prediction" element={<Prediction />} />
            <Route path="marks" element={<Marks />} />
          </Route>

          {/* MentorLink */}
          <Route path="mentor">
            <Route path="find" element={<FindMentor />} />
            <Route path="book" element={<BookSession />} />
            <Route path="qa" element={<QAFeed />} />
          </Route>
        </Route>

        {/* Catch all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}
