import { api } from '@/api/request';

export const getExceptionInbox = () => api.get('/ceo/exception-inbox');
export const decideApproval = ({ approvalId, decision, decisionVersion }) =>
  api.post('/ceo/approval', { approvalId, decision, decisionVersion });
export const getCeoGovernance = () => api.get('/ceo/governance');
export const updateCeoDomains = (domains) => api.put('/ceo/governance/domains', domains);
export const updateCeoUserRole = (username, role) =>
  api.put(`/ceo/governance/users/${encodeURIComponent(username)}/role`, { role });
export const updateCeoUserAccess = (username, payload) =>
  api.put(`/ceo/governance/users/${encodeURIComponent(username)}/access`, payload);
export const updateCeoActors = (actors) => api.put('/ceo/governance/actors', actors);
