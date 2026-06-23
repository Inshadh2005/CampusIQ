import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { HiOutlineCheck, HiOutlineX, HiOutlineCalendar, HiOutlineChevronLeft, HiOutlineChevronRight } from 'react-icons/hi';
import { format, addDays, subDays, startOfWeek, eachDayOfInterval, isToday, isSameDay } from 'date-fns';
import { getDailyLog, markAttendance, getAttendanceSummary } from '../../api/attendance';
import Card from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import clsx from 'clsx';

export default function DailyLog() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const queryClient = useQueryClient();

  const dateStr = format(selectedDate, 'yyyy-MM-dd');

  const { data: dailyLog, isLoading } = useQuery({
    queryKey: ['daily-log', dateStr],
    queryFn: async () => {
      const res = await getDailyLog(dateStr);
      return res.data.classes || [];
    },
  });

  const { data: summary } = useQuery({
    queryKey: ['attendance-summary'],
    queryFn: async () => {
      const res = await getAttendanceSummary();
      return res.data;
    },
  });

  const markMutation = useMutation({
    mutationFn: (data) => markAttendance(data),
    onSuccess: () => {
      toast.success('Attendance updated!');
      queryClient.invalidateQueries(['daily-log']);
      queryClient.invalidateQueries(['attendance-summary']);
    },
    onError: () => toast.error('Failed to update'),
  });

  const handleMark = (classId, status) => {
    markMutation.mutate({ date: dateStr, classId, status });
  };

  const weekDays = eachDayOfInterval({
    start: weekStart,
    end: addDays(weekStart, 6),
  });

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Daily Attendance Log</h1>
        <p className="page-subtitle">Mark your attendance for each class</p>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <p className="text-xs text-gray-500 uppercase font-medium">Overall</p>
            <p className={clsx('text-2xl font-bold mt-1', (summary.overall || 0) >= 75 ? 'text-green-600' : 'text-red-600')}>
              {summary.overall || 0}%
            </p>
          </Card>
          <Card>
            <p className="text-xs text-gray-500 uppercase font-medium">Present</p>
            <p className="text-2xl font-bold text-green-600 mt-1">{summary.present || 0}</p>
          </Card>
          <Card>
            <p className="text-xs text-gray-500 uppercase font-medium">Absent</p>
            <p className="text-2xl font-bold text-red-600 mt-1">{summary.absent || 0}</p>
          </Card>
          <Card>
            <p className="text-xs text-gray-500 uppercase font-medium">This Week</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{summary.thisWeek || 0}%</p>
          </Card>
        </div>
      )}

      {/* Week Calendar */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => setWeekStart(subDays(weekStart, 7))}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <HiOutlineChevronLeft className="h-5 w-5 text-gray-600" />
          </button>
          <h3 className="font-semibold text-gray-900">
            {format(weekStart, 'MMM d')} - {format(addDays(weekStart, 6), 'MMM d, yyyy')}
          </h3>
          <button
            onClick={() => setWeekStart(addDays(weekStart, 7))}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <HiOutlineChevronRight className="h-5 w-5 text-gray-600" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {weekDays.map((day) => (
            <button
              key={day.toISOString()}
              onClick={() => setSelectedDate(day)}
              className={clsx(
                'flex flex-col items-center p-3 rounded-xl transition-all',
                isSameDay(day, selectedDate)
                  ? 'bg-campus-green-500 text-white shadow-md'
                  : isToday(day)
                  ? 'bg-campus-green-50 text-campus-green-700 border border-campus-green-200'
                  : 'hover:bg-gray-50 text-gray-700'
              )}
            >
              <span className="text-xs font-medium">{format(day, 'EEE')}</span>
              <span className="text-lg font-bold mt-0.5">{format(day, 'd')}</span>
            </button>
          ))}
        </div>
      </Card>

      {/* Classes for Selected Day */}
      <Card>
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <HiOutlineCalendar className="h-5 w-5 text-campus-green-600" />
          Classes on {format(selectedDate, 'EEEE, MMM d')}
        </h3>

        {dailyLog?.length > 0 ? (
          <div className="space-y-3">
            {dailyLog.map((cls, idx) => (
              <motion.div
                key={cls._id || idx}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="flex items-center justify-between p-4 rounded-xl border border-gray-200 hover:border-gray-300 transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className={clsx(
                    'h-10 w-10 rounded-lg flex items-center justify-center text-sm font-bold',
                    cls.status === 'present' ? 'bg-green-100 text-green-700' :
                    cls.status === 'absent' ? 'bg-red-100 text-red-700' :
                    'bg-gray-100 text-gray-600'
                  )}>
                    {cls.subject?.charAt(0) || 'C'}
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{cls.subject || cls.name}</p>
                    <p className="text-xs text-gray-500">{cls.time || 'No time set'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleMark(cls._id || idx, 'present')}
                    className={clsx(
                      'p-2 rounded-lg transition-all',
                      cls.status === 'present'
                        ? 'bg-green-500 text-white'
                        : 'bg-gray-100 text-gray-400 hover:bg-green-100 hover:text-green-600'
                    )}
                  >
                    <HiOutlineCheck className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => handleMark(cls._id || idx, 'absent')}
                    className={clsx(
                      'p-2 rounded-lg transition-all',
                      cls.status === 'absent'
                        ? 'bg-red-500 text-white'
                        : 'bg-gray-100 text-gray-400 hover:bg-red-100 hover:text-red-600'
                    )}
                  >
                    <HiOutlineX className="h-5 w-5" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-sm text-gray-500">No classes scheduled for this day</p>
          </div>
        )}
      </Card>
    </div>
  );
}
