import api from './axios';

// Timetable
export const uploadTimetable = (formData) =>
  api.post('/api/attendance/timetable/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const getTimetable = () => api.get('/api/attendance/timetable');

export const updateTimetable = (data) =>
  api.put('/api/attendance/timetable', data);

// Daily Log
export const getDailyLog = (date) =>
  api.get('/api/attendance/log', { params: { date } });

export const markAttendance = (data) =>
  api.post('/api/attendance/log', data);

export const getAttendanceHistory = (params) =>
  api.get('/api/attendance/history', { params });

export const getAttendanceSummary = () =>
  api.get('/api/attendance/summary');

// Predictions
export const getAttendancePrediction = () =>
  api.get('/api/attendance/prediction');

export const getAttendanceAlerts = () =>
  api.get('/api/attendance/alerts');

// Marks
export const getMarks = () => api.get('/api/attendance/marks');

export const addMarks = (data) => api.post('/api/attendance/marks', data);

export const updateMarks = (id, data) =>
  api.put(`/api/attendance/marks/${id}`, data);

export const calculateCGPA = () => api.get('/api/attendance/marks/cgpa');

export const getSubjects = () => api.get('/api/attendance/subjects');
