import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { HiOutlineUpload, HiOutlineCalendar, HiOutlineClock } from 'react-icons/hi';
import { uploadTimetable, getTimetable } from '../../api/attendance';
import Card, { EmptyState } from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const COLORS = ['bg-campus-blue-100 text-campus-blue-800', 'bg-campus-purple-100 text-campus-purple-800', 'bg-campus-green-100 text-campus-green-800', 'bg-campus-orange-100 text-campus-orange-800', 'bg-pink-100 text-pink-800', 'bg-indigo-100 text-indigo-800'];

export default function Timetable() {
  const [file, setFile] = useState(null);
  const queryClient = useQueryClient();

  const { data: timetable, isLoading } = useQuery({
    queryKey: ['timetable'],
    queryFn: async () => {
      const res = await getTimetable();
      return res.data.timetable;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (formData) => uploadTimetable(formData),
    onSuccess: () => {
      toast.success('Timetable uploaded and parsed!');
      queryClient.invalidateQueries(['timetable']);
      setFile(null);
    },
    onError: () => toast.error('Failed to parse timetable'),
  });

  const handleUpload = () => {
    if (!file) return;
    const formData = new FormData();
    formData.append('timetable', file);
    uploadMutation.mutate(formData);
  };

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Timetable</h1>
        <p className="page-subtitle">Upload and manage your class schedule</p>
      </div>

      {/* Upload Section */}
      {!timetable && (
        <Card>
          <h3 className="font-semibold text-gray-900 mb-4">Upload Timetable</h3>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <div className="relative border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-gray-400 transition-colors">
                <HiOutlineUpload className="mx-auto h-8 w-8 text-gray-400 mb-2" />
                <p className="text-sm text-gray-600">
                  {file ? file.name : 'Drop timetable image/PDF here'}
                </p>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => setFile(e.target.files[0])}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
            </div>
            <button
              onClick={handleUpload}
              disabled={!file || uploadMutation.isPending}
              className="btn-primary self-end"
            >
              {uploadMutation.isPending ? 'Processing...' : 'Upload'}
            </button>
          </div>
        </Card>
      )}

      {/* Timetable Grid */}
      {timetable?.schedule ? (
        <Card padding={false}>
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Weekly Schedule</h3>
            <button
              onClick={() => queryClient.invalidateQueries(['timetable'])}
              className="text-sm text-campus-blue-600 hover:text-campus-blue-700"
            >
              Refresh
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Day</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Classes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {DAYS.map((day) => {
                  const dayClasses = timetable.schedule[day.toLowerCase()] || timetable.schedule[day] || [];
                  return (
                    <tr key={day} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <span className="text-sm font-medium text-gray-900">{day}</span>
                      </td>
                      <td className="px-4 py-3">
                        {dayClasses.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {dayClasses.map((cls, idx) => (
                              <motion.div
                                key={idx}
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: idx * 0.05 }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${COLORS[idx % COLORS.length]}`}
                              >
                                <span className="flex items-center gap-1.5">
                                  <HiOutlineClock className="h-3 w-3" />
                                  {cls.time && <span>{cls.time}</span>}
                                  <span className="font-semibold">{cls.subject || cls.name || cls}</span>
                                </span>
                              </motion.div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">No classes</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        !timetable && (
          <EmptyState
            icon={HiOutlineCalendar}
            title="No timetable uploaded"
            description="Upload your class schedule to get started with attendance tracking"
          />
        )
      )}

      {/* Stats */}
      {timetable && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <p className="text-sm text-gray-500">Total Subjects</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{timetable.totalSubjects || 0}</p>
          </Card>
          <Card>
            <p className="text-sm text-gray-500">Classes/Week</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{timetable.classesPerWeek || 0}</p>
          </Card>
          <Card>
            <p className="text-sm text-gray-500">Hours/Week</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{timetable.hoursPerWeek || 0}</p>
          </Card>
          <Card>
            <p className="text-sm text-gray-500">Free Days</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{timetable.freeDays || 0}</p>
          </Card>
        </div>
      )}
    </div>
  );
}
