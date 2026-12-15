import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../api/authApi';

const AuthContext = createContext(null);

export const ROLES = {
  ADMIN: 'ADMIN',
  CLINICIAN: 'CLINICIAN',
  TECHNICIAN: 'TECHNICIAN',
  CUSTOMER: 'CUSTOMER',
};

// Preset accounts for unified login testing (Admin vs Customer B2C)
export const DEMO_ACCOUNTS = [
  {
    username: 'patient_le',
    role: ROLES.CUSTOMER,
    displayName: 'Lê Hoàng Nam (Khách hàng)',
    department: 'Thiết bị: SN-INS-2026-8801 • Quét không giới hạn',
    customerId: 'CUST-8801',
  },
  {
    username: 'admin',
    role: ROLES.ADMIN,
    displayName: 'Quản Trị Viên SoleSense (Admin)',
    department: 'Quản lý Người mua, Thiết bị & Phiên đo',
    customerId: null,
  },
];

// Local fallback account resolver when backend gateway is offline during UI preview
const OFFLINE_ACCOUNT_DIRECTORY = {
  admin: {
    role: ROLES.ADMIN,
    displayName: 'Quản Trị Viên SoleSense (Admin)',
    department: 'Quản lý Người mua, Thiết bị & Phiên đo',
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

      const isDemoCustomer =
        cleanUser.toLowerCase() === 'patient_le' || cleanUser.toLowerCase() === 'customer';
      const defaultCustomerId = isDemoCustomer
        ? 'CUST-8801'
        : `CUST-${cleanUser.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)}-${Math.floor(1000 + Math.random() * 9000)}`;

      const userObj = {
        username: data.username || cleanUser,
        role: resolvedRole,
        displayName:
          data.displayName ||
          (isStaff ? `Admin: ${cleanUser}` : `Khách hàng: ${cleanUser}`),
        department: isStaff
          ? 'Quản trị Hệ thống & Cấp mã đo'
          : isDemoCustomer
          ? 'Khách hàng sở hữu cảm biến • CUST-8801'
          : 'Khách hàng mới',
        customerId: data.customerId || (!isStaff ? defaultCustomerId : null),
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

  // Customer Sign-up (Đăng ký tài khoản khách hàng mới qua POST /api/v1/auth/register)
  const register = async (username, password, fullName = '', emailOrPhone = '') => {
    setLoading(true);
    const contact = (emailOrPhone || '').trim();
    const cleanFullName = (fullName || username).trim();
    const generatedCustId = `CUST-${Date.now().toString().slice(-4)}`;
    try {
      const data = await authApi.register({
        fullName: cleanFullName,
        username: username.trim(),
        contact,
        password,
      });
      const userObj = {
        username: data.username || username.trim(),
        role: ROLES.CUSTOMER,
        displayName: cleanFullName || data.displayName || `Khách hàng: ${username.trim()}`,
        department: 'Khách hàng mới (Chưa liên kết thiết bị)',
        customerId: data.customerId || generatedCustId,
      };

      setToken(data.accessToken);
      setUser(userObj);
      localStorage.setItem('insole_access_token', data.accessToken);
      localStorage.setItem('insole_user', JSON.stringify(userObj));
      return { success: true, user: userObj };
    } catch (err) {
      // Offline fallback: create customer account smoothly if server is offline
      if (!err.response || err.response.status >= 500) {
        const mockToken = `offline-jwt-customer-${Date.now()}`;
        const userObj = {
          username: username.trim(),
          role: ROLES.CUSTOMER,
          displayName: cleanFullName || `Khách hàng: ${username.trim()}`,
          department: 'Khách hàng mới (Chưa liên kết thiết bị)',
          customerId: generatedCustId,
        };
        setToken(mockToken);
        setUser(userObj);
        localStorage.setItem('insole_access_token', mockToken);
        localStorage.setItem('insole_user', JSON.stringify(userObj));
        return { success: true, user: userObj };
      }
      console.error('Lỗi đăng ký tài khoản khách hàng:', err);
      const serverMsg = err.response?.data?.message;
      return {
        success: false,
        error: serverMsg || 'Không thể đăng ký tài khoản. Vui lòng kiểm tra lại thông tin.',
      };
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
        register,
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
