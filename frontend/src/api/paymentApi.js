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

  confirmSandboxPayment: async (orderCode) => {
    const response = await axiosClient.post(`/payments/${encodeURIComponent(orderCode)}/confirm-sandbox`);
    return response.data;
  },

  // Opens (or reopens) Stripe's payment page for an order
  startStripeCheckout: async (orderCode) => {
    const response = await axiosClient.post(`/payments/${encodeURIComponent(orderCode)}/stripe/checkout`);
    return response.data;
  },

  // Asks the server to check with Stripe whether the order has been paid
  verifyStripePayment: async (orderCode) => {
    const response = await axiosClient.post(`/payments/${encodeURIComponent(orderCode)}/stripe/verify`);
    return response.data;
  },

  // Staff only: devices of every customer
  getIssuedDevices: async () => {
    const response = await axiosClient.get('/orders/devices');
    return response.data;
  },

  getWalletSummary: async (customerId) => {
    const response = await axiosClient.get(`/wallet/${encodeURIComponent(customerId)}`);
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
