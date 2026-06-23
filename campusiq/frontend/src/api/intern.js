import api from './axios';

// Resume
export const uploadResume = (formData) =>
  api.post('/api/intern/resume/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const getResumeData = () => api.get('/api/intern/resume');

export const getSkills = () => api.get('/api/intern/resume/skills');

// Jobs
export const getJobs = (params) => api.get('/api/intern/jobs', { params });

export const getJobDetails = (id) => api.get(`/api/intern/jobs/${id}`);

export const getJobFitScore = (jobId) =>
  api.get(`/api/intern/jobs/${jobId}/fit-score`);

// Skill Gaps
export const getSkillGaps = (jobId) =>
  api.get(`/api/intern/skill-gaps`, { params: { jobId } });

export const getSkillRecommendations = () =>
  api.get('/api/intern/skill-gaps/recommendations');

// Applications
export const getApplications = () => api.get('/api/intern/applications');

export const createApplication = (data) =>
  api.post('/api/intern/applications', data);

export const updateApplicationStatus = (id, status) =>
  api.patch(`/api/intern/applications/${id}`, { status });

export const deleteApplication = (id) =>
  api.delete(`/api/intern/applications/${id}`);

// Cold Email
export const generateColdEmail = (data) =>
  api.post('/api/intern/cold-email/generate', data);

export const getColdEmailTemplates = () =>
  api.get('/api/intern/cold-email/templates');
