import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from 'recharts';
import { HiOutlineLightBulb, HiOutlineExternalLink } from 'react-icons/hi';
import { FiTarget } from 'react-icons/fi';
import { getSkillGaps, getSkillRecommendations } from '../../api/intern';
import Card, { EmptyState } from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';

export default function SkillGaps() {
  const [selectedJob, setSelectedJob] = useState(null);

  const { data: gaps, isLoading } = useQuery({
    queryKey: ['skill-gaps', selectedJob],
    queryFn: async () => {
      const res = await getSkillGaps(selectedJob);
      return res.data;
    },
  });

  const { data: recommendations } = useQuery({
    queryKey: ['skill-recommendations'],
    queryFn: async () => {
      const res = await getSkillRecommendations();
      return res.data.recommendations || [];
    },
  });

  const chartData = gaps?.skills?.map((skill) => ({
    name: skill.name,
    yours: skill.userLevel || 0,
    required: skill.requiredLevel || 0,
    gap: Math.max(0, (skill.requiredLevel || 0) - (skill.userLevel || 0)),
  })) || [];

  const radarData = chartData.slice(0, 8).map((s) => ({
    skill: s.name,
    You: s.yours * 20,
    Required: s.required * 20,
  }));

  if (isLoading) return <PageLoader message="Analyzing skill gaps..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Skill Gap Analysis</h1>
        <p className="page-subtitle">Compare your skills against job requirements</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Bar Chart */}
        <Card className="lg:col-span-2">
          <h3 className="font-semibold text-gray-900 mb-4">Skills Comparison</h3>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={100} />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0' }}
                />
                <Bar dataKey="yours" fill="#3b82f6" name="Your Level" radius={[0, 4, 4, 0]} />
                <Bar dataKey="required" fill="#e2e8f0" name="Required" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={FiTarget}
              title="No skill data yet"
              description="Upload your resume and browse jobs to see skill gaps"
            />
          )}
        </Card>

        {/* Radar Chart */}
        <Card>
          <h3 className="font-semibold text-gray-900 mb-4">Skill Radar</h3>
          {radarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="skill" tick={{ fontSize: 10 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Radar name="You" dataKey="You" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
                <Radar name="Required" dataKey="Required" stroke="#9333ea" fill="#9333ea" fillOpacity={0.1} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] flex items-center justify-center">
              <p className="text-sm text-gray-400">No data available</p>
            </div>
          )}
        </Card>
      </div>

      {/* Gap Details */}
      {gaps?.skills?.length > 0 && (
        <Card>
          <h3 className="font-semibold text-gray-900 mb-4">Detailed Gaps</h3>
          <div className="space-y-3">
            {gaps.skills
              .filter((s) => (s.requiredLevel || 0) > (s.userLevel || 0))
              .map((skill, idx) => (
                <motion.div
                  key={skill.name}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="flex items-center gap-4 p-3 rounded-lg bg-gray-50"
                >
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-gray-900">{skill.name}</span>
                      <span className="text-xs text-red-600 font-medium">
                        Gap: {(skill.requiredLevel || 0) - (skill.userLevel || 0)} levels
                      </span>
                    </div>
                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-campus-blue-500 rounded-full transition-all duration-500"
                        style={{ width: `${((skill.userLevel || 0) / 5) * 100}%` }}
                      />
                    </div>
                    <div className="flex justify-between mt-1">
                      <span className="text-xs text-gray-500">Your: {skill.userLevel}/5</span>
                      <span className="text-xs text-gray-500">Required: {skill.requiredLevel}/5</span>
                    </div>
                  </div>
                </motion.div>
              ))}
          </div>
        </Card>
      )}

      {/* Recommendations */}
      {recommendations?.length > 0 && (
        <Card>
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <HiOutlineLightBulb className="h-5 w-5 text-yellow-500" />
            Recommended Learning
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recommendations.map((rec, idx) => (
              <div key={idx} className="p-4 rounded-lg border border-gray-200 hover:border-campus-blue-200 hover:bg-campus-blue-50/30 transition-all">
                <h4 className="font-medium text-gray-900 text-sm">{rec.title}</h4>
                <p className="text-xs text-gray-500 mt-1">{rec.platform}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-campus-blue-600">{rec.skill}</span>
                  {rec.url && (
                    <a href={rec.url} target="_blank" rel="noopener" className="text-campus-blue-600 hover:text-campus-blue-700">
                      <HiOutlineExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
