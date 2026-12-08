import api from './client';

export const fetchContests = (params = {}) =>
  api.get('/contests', { params });

export const fetchContestById = (id) =>
  api.get(`/contests/${id}`);

export const createContest = (data) =>
  api.post('/contests', data);

export const updateContest = (id, data) =>
  api.put(`/contests/${id}`, data);

export const deleteContest = (id) =>
  api.delete(`/contests/${id}`);

export const addContestEntry = (id, data) =>
  api.post(`/contests/${id}/entries`, data);

export const updateContestEntry = (contestId, entryId, data) =>
  api.patch(`/contests/${contestId}/entries/${entryId}`, data);

export const deleteContestEntry = (contestId, entryId) =>
  api.delete(`/contests/${contestId}/entries/${entryId}`);

export const voteForEntry = (contestId, entryId) =>
  api.post(`/contests/${contestId}/vote`, { entryId });

export const removeVote = (contestId) =>
  api.delete(`/contests/${contestId}/vote`);

export const moderateContestEntry = (contestId, entryId, status) =>
  api.patch(`/contests/${contestId}/entries/${entryId}/status`, {
    status
  });

export const fetchMyEntries = () =>
  api.get('/contests/my/entries');