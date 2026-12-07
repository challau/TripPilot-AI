import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  timeout: 35_000,
});

api.interceptors.response.use(
  (response) => response.data?.data,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    const reported = error.response?.data?.error;
    const issue = new Error(reported?.message || (
      error.response ? 'TripPilot could not complete that request. Try again.' : 'Cannot reach TripPilot. Check your connection and try again.'
    ));
    issue.code = reported?.code;
    issue.status = error.response?.status;
    return Promise.reject(issue);
  },
);
