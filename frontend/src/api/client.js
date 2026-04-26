import axios from 'axios';

const BASE = 'http://localhost:8080';
const api  = axios.create({ baseURL: BASE, timeout: 120000 });

export const checkHealth   = ()                             => api.get('/health');
export const analyzeCode   = (code, problem)                => api.post('/analyze', { code, problem });
export const traceCode     = (code, input)                  => api.post('/trace',   { code, input });
export const getSuggestions= (code, problem, timing_data)   => api.post('/suggest', { code, problem, timing_data: JSON.stringify(timing_data) });
