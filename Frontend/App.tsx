import React, { createContext, useContext, useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { User, AuthState, UserRole } from './types';
import { apiRequest } from './services/api';
import { ToastProvider, useToast } from './components/ui/Toast';

// --- Pages ---
import Home from './pages/Home';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Library from './pages/Library';
import Admin from './pages/Admin';
import { Sidebar } from './components/layout/Sidebar';

// --- Auth Context ---
interface AuthContextType extends AuthState {
  login: (u: string, p: string) => Promise<void>;
  logout: () => void;
  refreshUserData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({
    token: localStorage.getItem('spotdown_token'),
    user: null,
    isAuthenticated: false,
    isLoading: true,
  });

  const { addToast } = useToast();

  // Fetch User from API using token
  const fetchUserFromAPI = async (token: string) => {
    try {
      const userData = await apiRequest<User>('/users/me', 'GET', undefined, token);

      // Map backend role to frontend UserRole
      let role = UserRole.USER;
      if (userData.role?.name === 'master') role = UserRole.MASTER;
      else if (userData.role?.name === 'admin') role = UserRole.ADMIN;

      const user: User = {
        ...userData,
        role: role,
        is_superuser: userData.is_admin || role === UserRole.MASTER || role === UserRole.ADMIN,
        spotify_configured: false // Will be checked separately
      };

      // Check if Spotify is configured
      try {
        await apiRequest('/spotify/config', 'GET', undefined, token);
        user.spotify_configured = true;
      } catch {
        user.spotify_configured = false;
      }

      localStorage.setItem('spotdown_user', JSON.stringify(user));
      setState({
        token,
        user,
        isAuthenticated: true,
        isLoading: false
      });
    } catch (error) {
      console.error('Failed to fetch user:', error);
      // Token might be expired, clear it
      localStorage.removeItem('spotdown_token');
      localStorage.removeItem('spotdown_user');
      setState({ token: null, user: null, isAuthenticated: false, isLoading: false });
    }
  };

  useEffect(() => {
    if (state.token) {
      fetchUserFromAPI(state.token);
    } else {
      setState(s => ({ ...s, isLoading: false }));
    }
    // eslint-disable-next-line
  }, []);

  const login = async (username: string, password: string) => {
    try {
      // Call real API for token
      const response = await apiRequest<{
        access_token: string;
        refresh_token: string;
        token_type: string;
        expires_in: number;
      }>('/token', 'POST', { username, password });

      const token = response.access_token;

      // Store tokens
      localStorage.setItem('spotdown_token', token);
      localStorage.setItem('spotdown_refresh_token', response.refresh_token);

      // Fetch user data
      await fetchUserFromAPI(token);

      addToast(`Bem-vindo de volta, ${username}!`, 'success');
    } catch (error: any) {
      console.error('Login failed:', error);
      addToast(error.message || 'Falha no login. Verifique suas credenciais.', 'error');
      throw error;
    }
  };

  const refreshUserData = async () => {
    if (state.token) {
      await fetchUserFromAPI(state.token);
    }
  };

  const logout = () => {
    localStorage.removeItem('spotdown_token');
    localStorage.removeItem('spotdown_refresh_token');
    localStorage.removeItem('spotdown_user');
    setState({ token: null, user: null, isAuthenticated: false, isLoading: false });
    addToast('Logout realizado com sucesso', 'info');
  };

  return (
    <AuthContext.Provider value={{ ...state, login, logout, refreshUserData }}>
      {!state.isLoading && children}
    </AuthContext.Provider>
  );
};

// --- Layouts ---

const DashboardLayout = () => {
  const { user, logout } = useAuth();
  return (
    <div className="flex min-h-screen bg-[#121212] text-white font-sans">
      <Sidebar user={user} onLogout={logout} />
      <main className="flex-1 ml-64 p-4 md:p-8 overflow-x-hidden">
        <Outlet />
      </main>
    </div>
  );
};

// --- Route Guards ---

const ProtectedRoute = ({ children, requireAdmin = false }: { children: React.ReactNode, requireAdmin?: boolean }) => {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (requireAdmin && !user?.is_superuser) return <Navigate to="/dashboard" replace />;

  return <>{children}</>;
};

// --- Main App ---

const App = () => {
  return (
    <ToastProvider>
      <AuthProvider>
        <Router>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Auth />} />
            <Route path="/register" element={<Auth />} />

            {/* Protected Routes */}
            <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/library" element={<Library />} />

              {/* Admin Routes */}
              <Route path="/admin" element={<Navigate to="/admin/users" replace />} />

              {/* We map specific sub-routes to Admin component so Admin can read location.pathname */}
              <Route path="/admin/users" element={
                <ProtectedRoute requireAdmin>
                  <Admin />
                </ProtectedRoute>
              } />
              <Route path="/admin/system" element={
                <ProtectedRoute requireAdmin>
                  <Admin />
                </ProtectedRoute>
              } />
            </Route>

            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </Router>
      </AuthProvider>
    </ToastProvider>
  );
};

export default App;