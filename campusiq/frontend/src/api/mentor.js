import api from './axios';

// Find Mentors
export const getMentors = (params) =>
  api.get('/api/mentor/find', { params });

export const getMentorProfile = (id) =>
  api.get(`/api/mentor/${id}`);

export const getCompatibilityScore = (mentorId) =>
  api.get(`/api/mentor/${mentorId}/compatibility`);

// Sessions
export const getMentorAvailability = (mentorId, date) =>
  api.get(`/api/mentor/${mentorId}/availability`, { params: { date } });

export const bookSession = (data) =>
  api.post('/api/mentor/sessions/book', data);

export const getMySessions = () =>
  api.get('/api/mentor/sessions');

export const cancelSession = (id) =>
  api.delete(`/api/mentor/sessions/${id}`);

export const rateSession = (id, data) =>
  api.post(`/api/mentor/sessions/${id}/rate`, data);

// Q&A Feed
export const getQuestions = (params) =>
  api.get('/api/mentor/qa', { params });

export const askQuestion = (data) =>
  api.post('/api/mentor/qa', data);

export const answerQuestion = (questionId, data) =>
  api.post(`/api/mentor/qa/${questionId}/answer`, data);

export const searchQuestions = (query) =>
  api.get('/api/mentor/qa/search', { params: { q: query } });

export const upvoteAnswer = (questionId, answerId) =>
  api.post(`/api/mentor/qa/${questionId}/answers/${answerId}/upvote`);
