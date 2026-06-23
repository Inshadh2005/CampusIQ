import api from './axios';

// Document Upload
export const uploadDocument = (formData) =>
  api.post('/api/study/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const getDocuments = () => api.get('/api/study/documents');

export const deleteDocument = (id) => api.delete(`/api/study/documents/${id}`);

// Quiz
export const generateQuiz = (data) => api.post('/api/study/quiz/generate', data);

export const getQuizzes = () => api.get('/api/study/quizzes');

export const getQuiz = (id) => api.get(`/api/study/quizzes/${id}`);

export const submitQuizAnswers = (quizId, answers) =>
  api.post(`/api/study/quizzes/${quizId}/submit`, { answers });

export const getQuizResults = (quizId) =>
  api.get(`/api/study/quizzes/${quizId}/results`);

// Heatmap / Weaknesses
export const getTopicHeatmap = () => api.get('/api/study/heatmap');

export const getWeakTopics = () => api.get('/api/study/weak-topics');

// Flashcards
export const generateFlashcards = (data) =>
  api.post('/api/study/flashcards/generate', data);

export const getFlashcardDecks = () => api.get('/api/study/flashcards');

export const getFlashcardDeck = (id) => api.get(`/api/study/flashcards/${id}`);

export const reviewFlashcard = (deckId, cardId, quality) =>
  api.post(`/api/study/flashcards/${deckId}/review`, { cardId, quality });

export const getDueFlashcards = () => api.get('/api/study/flashcards/due');
