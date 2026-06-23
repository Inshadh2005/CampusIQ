import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { HiOutlinePlus, HiOutlineCalculator, HiOutlineAcademicCap, HiOutlinePencil } from 'react-icons/hi';
import { getMarks, addMarks, calculateCGPA, getSubjects } from '../../api/attendance';
import Card, { EmptyState } from '../../components/Card';
import Modal from '../../components/Modal';
import { PageLoader } from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const GRADES = ['O', 'A+', 'A', 'B+', 'B', 'C', 'D', 'F'];
const GRADE_POINTS = { 'O': 10, 'A+': 9, 'A': 8, 'B+': 7, 'B': 6, 'C': 5, 'D': 4, 'F': 0 };

export default function Marks() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMark, setNewMark] = useState({ subject: '', type: 'internal', marks: '', maxMarks: '', credits: '' });
  const queryClient = useQueryClient();

  const { data: marks, isLoading } = useQuery({
    queryKey: ['marks'],
    queryFn: async () => {
      const res = await getMarks();
      return res.data.marks || [];
    },
  });

  const { data: cgpaData } = useQuery({
    queryKey: ['cgpa'],
    queryFn: async () => {
      const res = await calculateCGPA();
      return res.data;
    },
  });

  const addMutation = useMutation({
    mutationFn: (data) => addMarks(data),
    onSuccess: () => {
      toast.success('Marks added!');
      queryClient.invalidateQueries(['marks']);
      queryClient.invalidateQueries(['cgpa']);
      setShowAddModal(false);
      setNewMark({ subject: '', type: 'internal', marks: '', maxMarks: '', credits: '' });
    },
    onError: () => toast.error('Failed to add marks'),
  });

  // Local CGPA calculator
  const [calcRows, setCalcRows] = useState([{ subject: '', credits: '', grade: '' }]);
  const addCalcRow = () => setCalcRows([...calcRows, { subject: '', credits: '', grade: '' }]);
  const updateCalcRow = (idx, field, value) => {
    const updated = [...calcRows];
    updated[idx][field] = value;
    setCalcRows(updated);
  };

  const localCGPA = (() => {
    const validRows = calcRows.filter((r) => r.credits && r.grade);
    if (!validRows.length) return null;
    const totalCredits = validRows.reduce((sum, r) => sum + Number(r.credits), 0);
    const totalPoints = validRows.reduce((sum, r) => sum + Number(r.credits) * (GRADE_POINTS[r.grade] || 0), 0);
    return totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : null;
  })();

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Marks & CGPA</h1>
          <p className="page-subtitle">Track your academic performance</p>
        </div>
        <button onClick={() => setShowAddModal(true)} className="btn-primary">
          <HiOutlinePlus className="h-4 w-4 mr-1.5" />
          Add Marks
        </button>
      </div>

      {/* CGPA Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="text-center">
          <HiOutlineAcademicCap className="mx-auto h-8 w-8 text-campus-green-500 mb-2" />
          <p className="text-sm text-gray-500">Current CGPA</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{cgpaData?.cgpa || '—'}</p>
        </Card>
        <Card className="text-center">
          <p className="text-sm text-gray-500">Total Credits</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{cgpaData?.totalCredits || 0}</p>
        </Card>
        <Card className="text-center">
          <p className="text-sm text-gray-500">SGPA (Current Sem)</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{cgpaData?.sgpa || '—'}</p>
        </Card>
      </div>

      {/* Marks Table */}
      <Card padding={false}>
        <div className="p-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">Marks History</h3>
        </div>
        {marks.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Subject</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Marks</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Percentage</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Credits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {marks.map((mark, idx) => {
                  const pct = mark.maxMarks ? Math.round((mark.marks / mark.maxMarks) * 100) : 0;
                  return (
                    <tr key={mark._id || idx} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{mark.subject}</td>
                      <td className="px-4 py-3">
                        <span className={clsx(
                          'px-2 py-0.5 rounded-full text-xs font-medium',
                          mark.type === 'internal' ? 'bg-blue-100 text-blue-700' :
                          mark.type === 'external' ? 'bg-purple-100 text-purple-700' :
                          'bg-gray-100 text-gray-700'
                        )}>
                          {mark.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">{mark.marks}/{mark.maxMarks}</td>
                      <td className="px-4 py-3">
                        <span className={clsx(
                          'text-sm font-medium',
                          pct >= 80 ? 'text-green-600' : pct >= 60 ? 'text-yellow-600' : 'text-red-600'
                        )}>
                          {pct}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700">{mark.credits || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={HiOutlineCalculator}
            title="No marks recorded"
            description="Add your marks to track academic performance"
          />
        )}
      </Card>

      {/* CGPA Calculator */}
      <Card>
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <HiOutlineCalculator className="h-5 w-5 text-campus-green-600" />
          CGPA Calculator
        </h3>
        <div className="space-y-3">
          {calcRows.map((row, idx) => (
            <div key={idx} className="grid grid-cols-3 gap-3">
              <input
                value={row.subject}
                onChange={(e) => updateCalcRow(idx, 'subject', e.target.value)}
                className="input-field"
                placeholder="Subject"
              />
              <input
                value={row.credits}
                onChange={(e) => updateCalcRow(idx, 'credits', e.target.value)}
                type="number"
                className="input-field"
                placeholder="Credits"
              />
              <select
                value={row.grade}
                onChange={(e) => updateCalcRow(idx, 'grade', e.target.value)}
                className="input-field"
              >
                <option value="">Grade</option>
                {GRADES.map((g) => (
                  <option key={g} value={g}>{g} ({GRADE_POINTS[g]})</option>
                ))}
              </select>
            </div>
          ))}
          <button onClick={addCalcRow} className="text-sm text-campus-blue-600 hover:text-campus-blue-700 font-medium">
            + Add Subject
          </button>
          {localCGPA && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mt-4 p-4 rounded-xl bg-campus-green-50 border border-campus-green-200 text-center"
            >
              <p className="text-sm text-campus-green-700">Calculated CGPA</p>
              <p className="text-3xl font-bold text-campus-green-800 mt-1">{localCGPA}</p>
            </motion.div>
          )}
        </div>
      </Card>

      {/* Add Marks Modal */}
      <Modal open={showAddModal} onClose={() => setShowAddModal(false)} title="Add Marks">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <input
              value={newMark.subject}
              onChange={(e) => setNewMark({ ...newMark, subject: e.target.value })}
              className="input-field"
              placeholder="e.g., Data Structures"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <select
              value={newMark.type}
              onChange={(e) => setNewMark({ ...newMark, type: e.target.value })}
              className="input-field"
            >
              <option value="internal">Internal</option>
              <option value="external">External</option>
              <option value="lab">Lab</option>
              <option value="assignment">Assignment</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Marks Obtained</label>
              <input
                type="number"
                value={newMark.marks}
                onChange={(e) => setNewMark({ ...newMark, marks: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Max Marks</label>
              <input
                type="number"
                value={newMark.maxMarks}
                onChange={(e) => setNewMark({ ...newMark, maxMarks: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Credits</label>
            <input
              type="number"
              value={newMark.credits}
              onChange={(e) => setNewMark({ ...newMark, credits: e.target.value })}
              className="input-field"
              placeholder="e.g., 4"
            />
          </div>
          <button
            onClick={() => addMutation.mutate(newMark)}
            disabled={!newMark.subject || !newMark.marks}
            className="btn-primary w-full"
          >
            Save Marks
          </button>
        </div>
      </Modal>
    </div>
  );
}
