import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Area, AreaChart } from 'recharts';
import { HiOutlineExclamation, HiOutlineTrendingUp, HiOutlineShieldCheck } from 'react-icons/hi';
import { getAttendancePrediction, getAttendanceAlerts } from '../../api/attendance';
import Card, { EmptyState } from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';
import clsx from 'clsx';

export default function Prediction() {
  const { data: prediction, isLoading } = useQuery({
    queryKey: ['attendance-prediction'],
    queryFn: async () => {
      const res = await getAttendancePrediction();
      return res.data;
    },
  });

  const { data: alerts } = useQuery({
    queryKey: ['attendance-alerts'],
    queryFn: async () => {
      const res = await getAttendanceAlerts();
      return res.data.alerts || [];
    },
  });

  if (isLoading) return <PageLoader message="Calculating predictions..." />;

  const chartData = prediction?.history?.map((entry) => ({
    date: entry.date,
    attendance: entry.percentage,
    predicted: entry.predicted,
  })) || [];

  const subjectData = prediction?.bySubject || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Attendance Prediction</h1>
        <p className="page-subtitle">AI-powered attendance forecasting and alerts</p>
      </div>

      {/* Alerts */}
      {alerts?.length > 0 && (
        <div className="space-y-3">
          {alerts.map((alert, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.1 }}
              className={clsx(
                'flex items-start gap-3 p-4 rounded-xl border',
                alert.severity === 'critical' ? 'bg-red-50 border-red-200' :
                alert.severity === 'warning' ? 'bg-yellow-50 border-yellow-200' :
                'bg-blue-50 border-blue-200'
              )}
            >
              <HiOutlineExclamation className={clsx(
                'h-5 w-5 shrink-0 mt-0.5',
                alert.severity === 'critical' ? 'text-red-600' :
                alert.severity === 'warning' ? 'text-yellow-600' : 'text-blue-600'
              )} />
              <div>
                <p className={clsx(
                  'font-medium text-sm',
                  alert.severity === 'critical' ? 'text-red-900' :
                  alert.severity === 'warning' ? 'text-yellow-900' : 'text-blue-900'
                )}>
                  {alert.subject}: {alert.message}
                </p>
                <p className="text-xs text-gray-600 mt-0.5">
                  Current: {alert.current}% | Min required: 75%
                  {alert.classesNeeded && ` | Need ${alert.classesNeeded} more classes`}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Prediction Chart */}
      <Card>
        <h3 className="font-semibold text-gray-900 mb-4">Attendance Trend & Forecast</h3>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="attendanceGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0' }} />
              <ReferenceLine y={75} stroke="#ef4444" strokeDasharray="5 5" label={{ value: 'Min 75%', fill: '#ef4444', fontSize: 11 }} />
              <Area type="monotone" dataKey="attendance" stroke="#22c55e" fill="url(#attendanceGradient)" strokeWidth={2} name="Actual" />
              <Line type="monotone" dataKey="predicted" stroke="#3b82f6" strokeDasharray="5 5" strokeWidth={2} name="Predicted" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState icon={HiOutlineTrendingUp} title="No data yet" description="Start tracking attendance to see predictions" />
        )}
      </Card>

      {/* Subject-wise Breakdown */}
      <Card>
        <h3 className="font-semibold text-gray-900 mb-4">Subject-wise Attendance</h3>
        {subjectData.length > 0 ? (
          <div className="space-y-4">
            {subjectData.map((subject, idx) => (
              <motion.div
                key={subject.name}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">{subject.name}</span>
                    {subject.percentage >= 75 ? (
                      <HiOutlineShieldCheck className="h-4 w-4 text-green-500" />
                    ) : (
                      <HiOutlineExclamation className="h-4 w-4 text-red-500" />
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500">
                      {subject.attended}/{subject.total} classes
                    </span>
                    <span className={clsx(
                      'text-sm font-bold',
                      subject.percentage >= 75 ? 'text-green-600' : 'text-red-600'
                    )}>
                      {subject.percentage}%
                    </span>
                  </div>
                </div>
                <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${subject.percentage}%` }}
                    transition={{ duration: 0.5, delay: idx * 0.1 }}
                    className={clsx(
                      'h-full rounded-full',
                      subject.percentage >= 75 ? 'bg-green-500' :
                      subject.percentage >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                    )}
                  />
                </div>
                {subject.prediction && (
                  <p className="text-xs text-gray-500 mt-1">
                    Predicted end of semester: {subject.prediction}%
                    {subject.classesCanSkip > 0 && ` (Can skip ${subject.classesCanSkip} more)`}
                  </p>
                )}
              </motion.div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400 text-center py-8">No subject data available</p>
        )}
      </Card>
    </div>
  );
}
