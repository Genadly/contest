
import api from './client';

export const fetchUsers = (params = {}) => {
  return api.get('/users', { params });
};

export const updateUserRole = (id, role) => {
  return api.patch(`/users/${id}/role`, { role });
};

export const deleteUser = (id) => {
  return api.delete(`/users/${id}`);
};

export const updateMyProfile = (data) => {
  return api.put('/users/me', data);
};

export const deleteMyAccount = (currentPassword) => {
  return api.delete('/users/me', {
    data: { currentPassword }
  });
};