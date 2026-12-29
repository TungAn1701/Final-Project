import axiosClient from './axiosClient';

export const aiApi = {
  getSensorConfig: async () => {
    const response = await axiosClient.get('/ai/sensor-config');
    return response.data;
  },

  predictStep: async (payload) => {
    const response = await axiosClient.post('/ai/predict/step', payload);
    return response.data;
  },

  predictSession: async (payload) => {
    const response = await axiosClient.post('/ai/predict/session', payload);
    return response.data;
  },
};
