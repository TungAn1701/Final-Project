import axiosClient from './axiosClient';

export const paymentApi = {
  createDeviceOrder: async ({
    customerId,
    deviceSize,
    quantity = 1,
    gateway = 'MOMO',
    recipientName,
    phoneNumber,
    shippingAddress,
    notes = '',
  }) => {
    const response = await axiosClient.post('/orders/device', {
      customerId,
      deviceSize,
      quantity,
      gateway,
      recipientName,
      phoneNumber,
      shippingAddress,
      notes,
    });
    return response.data;
  },

  createCreditOrder: async ({ customerId, packageId, gateway = 'MOMO' }) => {
    const response = await axiosClient.post('/orders/credits', {
      customerId,
      packageId,
      gateway,
    });
    return response.data;
  },

  confirmSandboxPayment: async (orderCode) => {
    const response = await axiosClient.post(`/payments/${encodeURIComponent(orderCode)}/confirm-sandbox`);
    return response.data;
  },

  getWalletSummary: async (customerId) => {
    const response = await axiosClient.get(`/wallet/${encodeURIComponent(customerId)}`);
    return response.data;
  },

  consumeScanCredit: async (customerId, { sensorCode, sessionId }) => {
    const response = await axiosClient.post(`/wallet/${encodeURIComponent(customerId)}/consume`, {
      sensorCode,
      sessionId,
    });
    return response.data;
  },

  activateDeviceBySerial: async (customerId, { sensorCode, deviceSize = 'M', deviceLabel = '' }) => {
    const response = await axiosClient.post(
      `/wallet/${encodeURIComponent(customerId)}/devices/activate`,
      {
        sensorCode,
        deviceSize,
        deviceLabel,
      }
    );
    return response.data;
  },
};
