import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../api/authApi';

const AuthContext = createContext(null);

export const ROLES = {
  ADMIN: 'ADMIN',
  CLINICIAN: 'CLINICIAN',
  TECHNICIAN: 'TECHNICIAN',
  CUSTOMER: 'CUSTOMER',
};

// Preset accounts for unified login testing (Admin vs Buyer/Customer)
export const DEMO_ACCOUNTS = [
  {
    username: 'admin',
    role: ROLES.ADMIN,
    displayName: 'Quản Trị Viên Hệ Thống (Admin)',
    department: 'Quản lý Cảm biến & Cấp mã đo 1 lần',
    customerId: null,
  },
  {
    username: 'dr_nguyen',
    role: ROLES.CLINICIAN,
    displayName: 'Admin / Chuyên Gia Nguyễn Văn An',
    department: 'Quản lý Cảm biến & Cấp mã đo 1 lần',
    customerId: null,
  },
  {
    username: 'patient_le',
    role: ROLES.CUSTOMER,
    displayName: 'Lê Hoàng Nam (Người mua hàng)',
    department: 'Cảm biến: SN-INS-2026-8801 • Mã KH: CUST-8801',
    customerId: 'CUST-8801',
  },
];

// Local fallback account resolver when backend gateway is offline during UI preview
const OFFLINE_ACCOUNT_DIRECTORY = {
  admin: {
    role: ROLES.ADMIN,
    displayName: 'Quản Trị Viên Hệ Thống (Admin)',
    department: 'Trung tâm Quản lý Cảm biến & Cấp mã đo',
    customerId: null,
  },
  dr_nguyen: {
    role: ROLES.CLINICIAN,
    displayName: 'Quản Trị Viên: Nguyễn Văn An',
    department: 'Trung tâm Quản lý Cảm biến & Cấp mã đo',
    customerId: null,
  },
  tech_tran: {
    role: ROLES.TECHNICIAN,
    displayName: 'Quản Trị Kỹ Thuật: Trần Minh Đức',
    department: 'Vận hành Thiết bị Cảm biến FSR',
    customerId: null,
  },
  patient_le: {
    role: ROLES.CUSTOMER,
    displayName: 'Lê Hoàng Nam',
    department: 'Khách hàng sở hữu cảm biến • CUST-8801',
    customerId: 'CUST-8801',
  },
  customer: {
    role: ROLES.CUSTOMER,
    displayName: 'Lê Hoàng Nam',
    department: 'Khách hàng sở hữu cảm biến • CUST-8801',
    customerId: 'CUST-8801',
  },
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('insole_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => localStorage.getItem('insole_access_token') || null);
  const [loading, setLoading] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState('CHECKING'); // UP | OFFLINE | CHECKING

  // Check Gateway health status periodically
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const res = await authApi.checkGatewayHealth();
        if (res && (res.status === 'UP' || res.service === 'api-gateway')) {
          setGatewayStatus('UP');
        } else {
          setGatewayStatus('OFFLINE');
        }
      } catch {
        setGatewayStatus('OFFLINE');
      }
    };
    checkStatus();
    const interval = setInterval(checkStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  // Unified Login: No role selection required; role is resolved from the account
  const login = async (username, password, explicitRole = '') => {
    setLoading(true);
    const cleanUser = (username || '').trim();
    try {
      const data = await authApi.login(cleanUser, password, explicitRole);
      const resolvedRole = data.role
        ? data.role.toUpperCase()
        : cleanUser.toLowerCase() === 'admin'
        ? ROLES.ADMIN
        : ROLES.CUSTOMER;

      const isStaff =
        resolvedRole === ROLES.ADMIN ||
        resolvedRole === ROLES.CLINICIAN ||
        resolvedRole === ROLES.TECHNICIAN;

      const userObj = {
        username: data.username || cleanUser,
        role: resolvedRole,
        displayName:
          data.displayName ||
          (isStaff ? `Admin: ${cleanUser}` : `Khách hàng: ${cleanUser}`),
        department: isStaff
          ? 'Quản trị Hệ thống & Cấp mã đo'
          : 'Khách hàng sở hữu cảm biến',
        customerId: data.customerId || (!isStaff ? 'CUST-8801' : null),
      };

      setToken(data.accessToken);
      setUser(userObj);
      localStorage.setItem('insole_access_token', data.accessToken);
      localStorage.setItem('insole_user', JSON.stringify(userObj));
      return { success: true, user: userObj };
    } catch (err) {
      // If backend gateway is unreachable (network error / 502 / 503 / 504), fallback for preset demo accounts
      if (!err.response || err.response.status >= 500) {
        const fallbackAcc = OFFLINE_ACCOUNT_DIRECTORY[cleanUser.toLowerCase()];
        if (fallbackAcc && password === 'password123') {
          const mockToken = `offline-jwt-${fallbackAcc.role.toLowerCase()}-${Date.now()}`;
          const userObj = {
            username: cleanUser,
            role: fallbackAcc.role,
            displayName: fallbackAcc.displayName,
            department: fallbackAcc.department,
            customerId: fallbackAcc.customerId,
          };
          setToken(mockToken);
          setUser(userObj);
          localStorage.setItem('insole_access_token', mockToken);
          localStorage.setItem('insole_user', JSON.stringify(userObj));
          return { success: true, user: userObj };
        }
      }

      console.error('Lỗi xác thực đăng nhập API:', err);
      const serverMsg = err.response?.data?.message;
      const errMsg =
        serverMsg ||
        (err.response?.status === 401
          ? 'Tên đăng nhập hoặc mật khẩu không chính xác.'
          : err.response?.status === 403
          ? 'Tài khoản không có quyền truy cập.'
          : err.response?.status === 400
          ? 'Thông tin đăng nhập không hợp lệ.'
          : 'Không thể kết nối đến máy chủ xác thực. (Gợi ý: Dùng tài khoản admin hoặc patient_le với mật khẩu password123).');
      return { success: false, error: errMsg };
    } finally {
      setLoading(false);
    }
  };

  // Customer Account Activation / Sign-up
  const registerPatient = async (identifier, username, password) => {
    setLoading(true);
    try {
      const data = await authApi.registerPatient(identifier, username, password);
      const userObj = {
        username: data.username || username,
        role: ROLES.CUSTOMER,
        displayName: data.displayName || `Khách hàng: ${username}`,
        department: 'Khách hàng sở hữu cảm biến',
        customerId: data.customerId || 'CUST-8801',
      };

      setToken(data.accessToken);
      setUser(userObj);
      localStorage.setItem('insole_access_token', data.accessToken);
      localStorage.setItem('insole_user', JSON.stringify(userObj));
      return { success: true, user: userObj };
    } catch (err) {
      console.error('Lỗi kích hoạt tài khoản khách hàng:', err);
      const serverMsg = err.response?.data?.message;
      const errMsg =
        serverMsg ||
        (err.response?.status === 404
          ? 'Không tìm thấy đơn hàng / mã khách hàng với thông tin này. Vui lòng liên hệ Admin.'
          : err.response?.status === 409
          ? 'Tên đăng nhập hoặc hồ sơ khách hàng này đã được kích hoạt.'
          : 'Không thể kích hoạt tài khoản. Vui lòng kiểm tra lại thông tin.');
      return { success: false, error: errMsg };
    } finally {
      setLoading(false);
    }
  };

  const loginAsDemo = async (demoAccount) => {
    return await login(demoAccount.username, 'password123');
  };

  // Logout & Revoke JWT Token in Redis Blacklist
  const logout = async () => {
    const activeToken = localStorage.getItem('insole_access_token');
    if (activeToken && !activeToken.startsWith('offline-jwt-')) {
      try {
        await authApi.logout();
      } catch (err) {
        console.warn('Không thể thu hồi token trên máy chủ khi đăng xuất:', err);
      }
    }
    setUser(null);
    setToken(null);
    localStorage.removeItem('insole_access_token');
    localStorage.removeItem('insole_user');
  };

  // Role Checker
  const hasRole = (allowedRoles) => {
    if (!user || !user.role) return false;
    if (Array.isArray(allowedRoles)) {
      return allowedRoles.includes(user.role);
    }
    return user.role === allowedRoles;
  };

  const isAdmin =
    user?.role === ROLES.ADMIN ||
    user?.role === ROLES.CLINICIAN ||
    user?.role === ROLES.TECHNICIAN;
  const isClinician = user?.role === ROLES.ADMIN || user?.role === ROLES.CLINICIAN;
  const isTechnician = user?.role === ROLES.TECHNICIAN;
  const isCustomer = user?.role === ROLES.CUSTOMER;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        gatewayStatus,
        login,
        registerPatient,
        loginAsDemo,
        logout,
        hasRole,
        isAdmin,
        isClinician,
        isTechnician,
        isCustomer,
        isAuthenticated: !!user && !!token,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
