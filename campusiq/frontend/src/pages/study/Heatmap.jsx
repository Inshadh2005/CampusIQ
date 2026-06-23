import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Treemap, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { HiOutlineExclamation, HiOutlineTrendingUp, HiOutlineLightBulb } from 'react-icons/hi';
import { getTopicHeatmap, getWeakTopics } from '../../api/study';
import Card, { EmptyState } from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';

const COLORS = {
  high: '#ef4444',
  medium: '#f97316',
  low: '#22c55e',
};

export default function Heatmap() {
  const { data: heatmapData, isLoading } = useQuery({
    queryKey: ['topic-heatmap'],
    queryFn: async () => {
      const res = await getTopicHeatmap();
      return res.data;
    },
  });

  const { data: weakTopics } = useQuery({
    queryKey: ['weak-topics'],
    queryFn: async () => {
      const res = await getWeakTopics();
      return res.data.topics || [];
    },
  });

  if (isLoading) return <PageLoader message="Analyzing your performance..." />;

  const treemapData = heatmapData?.topics?.map((t) => ({
    name: t.name,
    size: t.attempts || 1,
    weakness: t.weaknessScore || 0,
    fill: t.weaknessScore >= 70 ? COLORS.high : t.weaknessScore >= 40 ? COLORS.medium : COLORS.low,
  })) || [];

  const barData = weakTopics?.slice(0, 10).map((t) => ({
    topic: t.name?.length > 15 ? t.name.substring(0, 15) + '...' : t.name,
    score: t.avgScore || 0,
    attempts: t.attempts || 0,
  })) || [];

  const CustomTreemapContent = ({ x, y, width, height, name, weakness }) => {
    if (width < 40 || height < 30) return null;
    return (
      <g>
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          rx={6}
          fill={weakness >= 70 ? COLORS.high : weakness >= 40 ? COLORS.medium : COLORS.low}
          fillOpacity={0.2}
          stroke={weakness >= 70 ? COLORS.high : weakness >= 40 ? COLORS.medium : COLORS.low}
          strokeWidth={2}
        />
        <text
          x={x + width / 2}
          y={y + height / 2 - 6}
          textAnchor="middle"
          fill="#374151"
          fontSize={11}
          fontWeight={600}
        >
          {name?.length > 12 ? name.substring(0, 12) + '...' : name}
        </text>
        <text
          x={x + width / 2}
          y={y + height / 2 + 10}
          textAnchor="middle"
          fill="#6b7280"
          fontSize={10}
        >
          {weakness}% weak
        </text>
      </g>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Topic Weakness Heatmap</h1>
        <p className="page-subtitle">Visualize your strengths and weaknesses across topics</p>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-red-500" />
          <span className="text-xs text-gray-600">High Weakness (&gt;70%)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-orange-500" />
          <span className="text-xs text-gray-600">Medium (40-70%)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-green-500" />
          <span className="text-xs text-gray-600">Strong (&lt;40%)</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Treemap */}
        <Card className="lg:col-span-2">
          <h3 className="font-semibold text-gray-900 mb-4">Topic Heatmap</h3>
          {treemapData.length > 0 ? (
            <ResponsiveContainer width="100%" height={350}>
              <Treemap
                data={treemapData}
                dataKey="size"
                nameKey="name"
                content={<CustomTreemapContent />}
              >
                <Tooltip
                  content={({ payload }) => {
                    if (!payload?.[0]) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-white p-3 rounded-lg shadow-lg border text-sm">
                        <p className="font-medium">{d.name}</p>
                        <p className="text-gray-500">Weakness: {d.weakness}%</p>
                        <p className="text-gray-500">Attempts: {d.size}</p>
                      </div>
                    );
                  }}
                />
              </Treemap>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={HiOutlineTrendingUp}
              title="No data yet"
              description="Take some quizzes to see your topic heatmap"
            />
          )}
        </Card>

        {/* Weak Topics List */}
        <Card>
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <HiOutlineExclamation className="h-5 w-5 text-red-500" />
            Focus Areas
          </h3>
          {weakTopics?.length > 0 ? (
            <div className="space-y-3">
              {weakTopics.slice(0, 8).map((topic, idx) => (
                <motion.div
                  key={topic.name}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="flex items-center gap-3"
                >
                  <span className="text-xs font-medium text-gray-400 w-5">{idx + 1}</span>
                  <div className="flex-1">
                    <div className="flex justify-between mb-1">
                      <span className="text-sm text-gray-900">{topic.name}</span>
                      <span className="text-xs text-red-600">{topic.avgScore || 0}%</span>
                    </div>
                    <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          (topic.avgScore || 0) < 40 ? 'bg-red-500' : 'bg-orange-500'
                        }`}
                        style={{ width: `${topic.avgScore || 0}%` }}
                      />
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 text-center py-8">No weak topics detected</p>
          )}
        </Card>
      </div>

      {/* Bar Chart */}
      {barData.length > 0 && (
        <Card>
          <h3 className="font-semibold text-gray-900 mb-4">Performance by Topic</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={barData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0' }} />
              <Bar dataKey="score" fill="#a855f7" radius={[4, 4, 0, 0]} name="Avg Score %" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}
    </div>
  );
}
