import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { motion } from 'framer-motion';
import { HiOutlinePlus, HiOutlineTrash, HiOutlineExternalLink } from 'react-icons/hi';
import { getApplications, createApplication, updateApplicationStatus, deleteApplication } from '../../api/intern';
import Card, { EmptyState } from '../../components/Card';
import Modal from '../../components/Modal';
import { PageLoader } from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';

const COLUMNS = [
  { id: 'wishlist', title: 'Wishlist', color: 'bg-gray-100 text-gray-700' },
  { id: 'applied', title: 'Applied', color: 'bg-blue-100 text-blue-700' },
  { id: 'interview', title: 'Interview', color: 'bg-purple-100 text-purple-700' },
  { id: 'offer', title: 'Offer', color: 'bg-green-100 text-green-700' },
  { id: 'rejected', title: 'Rejected', color: 'bg-red-100 text-red-700' },
];

export default function ApplicationTracker() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [newApp, setNewApp] = useState({ company: '', role: '', url: '', notes: '' });
  const queryClient = useQueryClient();

  const { data: applications, isLoading } = useQuery({
    queryKey: ['applications'],
    queryFn: async () => {
      const res = await getApplications();
      return res.data.applications || [];
    },
  });

  const addMutation = useMutation({
    mutationFn: (data) => createApplication(data),
    onSuccess: () => {
      toast.success('Application added!');
      queryClient.invalidateQueries(['applications']);
      setShowAddModal(false);
      setNewApp({ company: '', role: '', url: '', notes: '' });
    },
    onError: () => toast.error('Failed to add application'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }) => updateApplicationStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries(['applications']),
    onError: () => toast.error('Failed to update'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteApplication(id),
    onSuccess: () => {
      toast.success('Application removed');
      queryClient.invalidateQueries(['applications']);
    },
  });

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    updateMutation.mutate({ id: draggableId, status: destination.droppableId });
  };

  const getColumnApps = (columnId) =>
    applications?.filter((app) => app.status === columnId) || [];

  if (isLoading) return <PageLoader message="Loading applications..." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Application Tracker</h1>
          <p className="page-subtitle">Track your internship applications across stages</p>
        </div>
        <button onClick={() => setShowAddModal(true)} className="btn-primary">
          <HiOutlinePlus className="h-4 w-4 mr-1.5" />
          Add Application
        </button>
      </div>

      {/* Kanban Board */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
          {COLUMNS.map((column) => (
            <div key={column.id} className="flex-shrink-0 w-[280px]">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${column.color}`}>
                    {column.title}
                  </span>
                  <span className="text-xs text-gray-400">
                    {getColumnApps(column.id).length}
                  </span>
                </div>
              </div>

              <Droppable droppableId={column.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`min-h-[400px] rounded-xl p-2 transition-colors ${
                      snapshot.isDraggingOver ? 'bg-campus-blue-50' : 'bg-gray-50'
                    }`}
                  >
                    {getColumnApps(column.id).map((app, index) => (
                      <Draggable key={app._id} draggableId={app._id} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={`mb-2 p-3 rounded-lg bg-white border border-gray-200 shadow-sm ${
                              snapshot.isDragging ? 'shadow-lg rotate-2' : ''
                            } transition-all`}
                          >
                            <div className="flex items-start justify-between">
                              <div className="min-w-0">
                                <h4 className="text-sm font-medium text-gray-900 truncate">{app.role}</h4>
                                <p className="text-xs text-gray-500 mt-0.5">{app.company}</p>
                              </div>
                              <div className="flex items-center gap-1 ml-2">
                                {app.url && (
                                  <a href={app.url} target="_blank" rel="noopener" className="p-1 text-gray-400 hover:text-blue-600">
                                    <HiOutlineExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                )}
                                <button
                                  onClick={() => deleteMutation.mutate(app._id)}
                                  className="p-1 text-gray-400 hover:text-red-600"
                                >
                                  <HiOutlineTrash className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            {app.notes && (
                              <p className="mt-2 text-xs text-gray-400 line-clamp-2">{app.notes}</p>
                            )}
                            {app.appliedDate && (
                              <p className="mt-2 text-xs text-gray-400">
                                {new Date(app.appliedDate).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          ))}
        </div>
      </DragDropContext>

      {/* Add Modal */}
      <Modal open={showAddModal} onClose={() => setShowAddModal(false)} title="Add Application">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
            <input
              value={newApp.company}
              onChange={(e) => setNewApp({ ...newApp, company: e.target.value })}
              className="input-field"
              placeholder="e.g., Google"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <input
              value={newApp.role}
              onChange={(e) => setNewApp({ ...newApp, role: e.target.value })}
              className="input-field"
              placeholder="e.g., SWE Intern"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">URL (optional)</label>
            <input
              value={newApp.url}
              onChange={(e) => setNewApp({ ...newApp, url: e.target.value })}
              className="input-field"
              placeholder="https://..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              value={newApp.notes}
              onChange={(e) => setNewApp({ ...newApp, notes: e.target.value })}
              className="input-field"
              rows={3}
              placeholder="Any notes..."
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={() => addMutation.mutate({ ...newApp, status: 'wishlist' })}
              disabled={!newApp.company || !newApp.role}
              className="btn-primary flex-1"
            >
              Add to Wishlist
            </button>
            <button onClick={() => setShowAddModal(false)} className="btn-secondary">
              Cancel
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
