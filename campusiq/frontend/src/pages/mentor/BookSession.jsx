import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { HiOutlineCalendar, HiOutlineClock, HiOutlineVideoCamera, HiOutlineCheck, HiOutlineChevronLeft, HiOutlineChevronRight } from 'react-icons/hi';
import { format, addDays, startOfWeek, eachDayOfInterval, isSameDay, isAfter } from 'date-fns';
import { getMentorAvailability, bookSession, getMySessions, cancelSession } from '../../api/mentor';
import Card, { EmptyState } from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import clsx from 'clsx';

export default function BookSession() {
  const [searchParams] = useSearchParams();
  const mentorId = searchParams.get('mentorId');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [topic, setTopic] = useState('');
  const queryClient = useQueryClient();

  const dateStr = format(selectedDate, 'yyyy-MM-dd');

  const { data: availability, isLoading: loadingSlots } = useQuery({
    queryKey: ['mentor-availability', mentorId, dateStr],
    queryFn: async () => {
      const res = await getMentorAvailability(mentorId, dateStr);
      return res.data.slots || [];
    },
    enabled: !!mentorId,
  });

  const { data: mySessions, isLoading: loadingSessions } = useQuery({
    queryKey: ['my-sessions'],
    queryFn: async () => {
      const res = await getMySessions();
      return res.data.sessions || [];
    },
  });

  const bookMutation = useMutation({
    mutationFn: (data) => bookSession(data),
    onSuccess: () => {
      toast.success('Session booked successfully!');
      queryClient.invalidateQueries(['my-sessions']);
      queryClient.invalidateQueries(['mentor-availability']);
      setSelectedSlot(null);
      setTopic('');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Booking failed'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id) => cancelSession(id),
    onSuccess: () => {
      toast.success('Session cancelled');
      queryClient.invalidateQueries(['my-sessions']);
    },
  });

  const handleBook = () => {
    if (!selectedSlot || !mentorId) return;
    bookMutation.mutate({
      mentorId,
      date: dateStr,
      slot: selectedSlot,
      topic,
    });
  };

  const weekDays = eachDayOfInterval({
    start: weekStart,
    end: addDays(weekStart, 6),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Book a Session</h1>
        <p className="page-subtitle">Schedule a mentoring session</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar & Slots */}
        <div className="lg:col-span-2 space-y-4">
          {/* Week Selector */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={() => setWeekStart(addDays(weekStart, -7))}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <HiOutlineChevronLeft className="h-5 w-5" />
              </button>
              <h3 className="font-semibold text-gray-900">
                {format(weekStart, 'MMM d')} - {format(addDays(weekStart, 6), 'MMM d, yyyy')}
              </h3>
              <button
                onClick={() => setWeekStart(addDays(weekStart, 7))}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <HiOutlineChevronRight className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((day) => (
                <button
                  key={day.toISOString()}
                  onClick={() => setSelectedDate(day)}
                  disabled={!isAfter(day, addDays(new Date(), -1))}
                  className={clsx(
                    'flex flex-col items-center p-3 rounded-xl transition-all',
                    isSameDay(day, selectedDate)
                      ? 'bg-campus-orange-500 text-white shadow-md'
                      : isAfter(day, addDays(new Date(), -1))
                      ? 'hover:bg-gray-50 text-gray-700'
                      : 'text-gray-300 cursor-not-allowed'
                  )}
                >
                  <span className="text-xs font-medium">{format(day, 'EEE')}</span>
                  <span className="text-lg font-bold mt-0.5">{format(day, 'd')}</span>
                </button>
              ))}
            </div>
          </Card>

          {/* Time Slots */}
          <Card>
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <HiOutlineClock className="h-5 w-5 text-campus-orange-500" />
              Available Slots — {format(selectedDate, 'EEEE, MMM d')}
            </h3>

            {!mentorId ? (
              <p className="text-sm text-gray-500 text-center py-8">Select a mentor first from the Find Mentor page</p>
            ) : loadingSlots ? (
              <PageLoader />
            ) : availability?.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {availability.map((slot) => (
                  <button
                    key={slot.time || slot}
                    onClick={() => setSelectedSlot(slot.time || slot)}
                    disabled={slot.booked}
                    className={clsx(
                      'py-3 px-4 rounded-xl text-sm font-medium border transition-all',
                      selectedSlot === (slot.time || slot)
                        ? 'bg-campus-orange-500 text-white border-campus-orange-500 shadow-md'
                        : slot.booked
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed border-gray-200'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-campus-orange-300 hover:bg-campus-orange-50'
                    )}
                  >
                    {slot.time || slot}
                    {slot.booked && <span className="block text-xs mt-0.5">Booked</span>}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 text-center py-8">No available slots for this date</p>
            )}

            {/* Book Form */}
            {selectedSlot && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 pt-4 border-t border-gray-100"
              >
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Topic / Agenda</label>
                    <input
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="input-field"
                      placeholder="What would you like to discuss?"
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-campus-orange-50">
                    <div className="text-sm">
                      <span className="font-medium text-gray-900">{format(selectedDate, 'MMM d')}</span>
                      <span className="text-gray-500"> at </span>
                      <span className="font-medium text-gray-900">{selectedSlot}</span>
                    </div>
                    <button
                      onClick={handleBook}
                      disabled={bookMutation.isPending}
                      className="btn-primary"
                    >
                      {bookMutation.isPending ? 'Booking...' : 'Confirm Booking'}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </Card>
        </div>

        {/* Upcoming Sessions */}
        <div>
          <Card>
            <h3 className="font-semibold text-gray-900 mb-4">Upcoming Sessions</h3>
            {mySessions?.length > 0 ? (
              <div className="space-y-3">
                {mySessions.map((session) => (
                  <div key={session._id} className="p-3 rounded-lg border border-gray-200">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{session.mentorName || 'Mentor'}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {session.date && format(new Date(session.date), 'MMM d')} • {session.slot || session.time}
                        </p>
                        {session.topic && (
                          <p className="text-xs text-gray-400 mt-1">{session.topic}</p>
                        )}
                      </div>
                      <span className={clsx(
                        'px-2 py-0.5 rounded-full text-xs font-medium',
                        session.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                        session.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                        'bg-gray-100 text-gray-700'
                      )}>
                        {session.status || 'pending'}
                      </span>
                    </div>
                    <div className="flex gap-2 mt-2">
                      {session.meetLink && (
                        <a href={session.meetLink} target="_blank" rel="noopener" className="text-xs text-campus-blue-600 flex items-center gap-1">
                          <HiOutlineVideoCamera className="h-3.5 w-3.5" /> Join
                        </a>
                      )}
                      <button
                        onClick={() => cancelMutation.mutate(session._id)}
                        className="text-xs text-red-600 hover:text-red-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={HiOutlineCalendar}
                title="No upcoming sessions"
                description="Book a session with a mentor"
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
