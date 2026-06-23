import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('campusiq_token'));
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Load user on mount if token exists
  useEffect(() => {
    if (token) {
      fetchUser();
    } else {
      setLoading(false);
    }
  }, []);

  const fetchUser = async () => {
    try {
      const res = await api.get('/api/auth/me');
      setUser(res.data.user);
    } catch (err) {
      localStorage.removeItem('campusiq_token');
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      const res = await api.post('/api/auth/login', { email, password });
      const { token: newToken, user: userData } = res.data;
      localStorage.setItem('campusiq_token', newToken);
      setToken(newToken);
      setUser(userData);
      toast.success(`Welcome back, ${userData.name}!`);
      navigate('/');
      return { success: true };
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed';
      toast.error(msg);
      return { success: false, error: msg };
    }
  };

  const register = async (data) => {
    try {
      const res = await api.post('/api/auth/register', data);
      const { token: newToken, user: userData } = res.data;
      localStorage.setItem('campusiq_token', newToken);
      setToken(newToken);
      setUser(userData);
      toast.success('Account created successfully!');
      navigate('/');
      return { success: true };
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed';
      toast.error(msg);
      return { success: false, error: msg };
    }
  };

  const logout = useCallback(() => {
    localStorage.removeItem('campusiq_token');
    setToken(null);
    setUser(null);
    navigate('/login');
    toast.success('Logged out successfully');
  }, [navigate]);

  const refreshToken = async () => {
    try {
      const res = await api.post('/api/auth/refresh');
      const { token: newToken } = res.data;
      localStorage.setItem('campusiq_token', newToken);
      setToken(newToken);
      return newToken;
    } catch (err) {
      logout();
      return null;
    }
  };

  // Auto-refresh token every 25 minutes
  useEffect(() => {
    if (!token) return;
    const interval = setInterval(() => {
      refreshToken();
    }, 25 * 60 * 1000);
    return () => clearInterval(interval);
  }, [token]);

  const value = {
    user,
    token,
    loading,
    login,
    register,
    logout,
    refreshToken,
    isAuthenticated: !!token && !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
