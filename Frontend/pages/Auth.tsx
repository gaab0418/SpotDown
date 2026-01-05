import React, { useState } from 'react';
import { useAuth } from '../App';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { TRANSITION_CLASS } from '../constants';
import { useToast } from '../components/ui/Toast';
import { X } from 'lucide-react';

const Auth = () => {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const isRegister = location.pathname === '/register';

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const validateForm = () => {
    if (!formData.email.trim()) {
      addToast('Por favor, insira seu email', 'error');
      return false;
    }
    // Validação simples de email
    if (!formData.email.includes('@')) {
      addToast('Por favor, insira um email válido', 'error');
      return false;
    }
    if (!formData.password) {
      addToast('Por favor, insira sua senha', 'error');
      return false;
    }
    if (formData.password.length < 6) {
      addToast('A senha deve ter pelo menos 6 caracteres', 'error');
      return false;
    }
    if (isRegister && formData.password !== formData.confirmPassword) {
      addToast('As senhas não coincidem', 'error');
      return false;
    }
    return true;
  };

  // Gerar username a partir do email (parte antes do @)
  const generateUsername = (email: string): string => {
    const base = email.split('@')[0];
    // Adicionar timestamp para garantir unicidade
    return `${base}_${Date.now().toString(36)}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setLoading(true);

    try {
      if (isRegister) {
        // Register: Call real API
        const { apiRequest } = await import('../services/api');
        const username = generateUsername(formData.email);

        await apiRequest('/users/', 'POST', {
          username: username,
          email: formData.email,
          password: formData.password
        });
        addToast('Conta criada com sucesso! Por favor, faça login.', 'success');
        navigate('/login');
      } else {
        // Login flow - usando email como credencial
        await login(formData.email, formData.password);
        navigate('/dashboard');
      }
    } catch (err: any) {
      addToast(err.message || 'Falha na autenticação. Verifique suas credenciais.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Abstract bg */}
      <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1614680376593-902f74cf0d41?q=80&w=2574&auto=format&fit=crop')] bg-cover bg-center opacity-20 blur-sm"></div>
      <div className="absolute inset-0 bg-gradient-to-t from-[#121212] via-[#121212]/90 to-transparent"></div>

      <div className={`relative z-10 w-full max-w-md bg-spotBlack/80 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-2xl ${TRANSITION_CLASS} animate-in fade-in zoom-in duration-500`}>
        {/* Close Button */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors p-1 rounded-full hover:bg-white/10"
          aria-label="Fechar"
        >
          <X size={20} />
        </button>

        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold mb-2 text-white">{isRegister ? 'Criar Conta' : 'Bem-vindo de Volta'}</h2>
          <p className="text-gray-400 text-sm">
            {isRegister ? 'Junte-se à comunidade SpotDown hoje.' : 'Insira seus dados para acessar o painel.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Email"
            name="email"
            type="email"
            placeholder="seu@email.com"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
          />

          <Input
            label="Senha"
            name="password"
            type="password"
            placeholder="••••••••"
            value={formData.password}
            onChange={handleChange}
            autoComplete={isRegister ? "new-password" : "current-password"}
          />

          {isRegister && (
            <Input
              label="Confirmar Senha"
              name="confirmPassword"
              type="password"
              placeholder="••••••••"
              value={formData.confirmPassword}
              onChange={handleChange}
              autoComplete="new-password"
            />
          )}

          <Button type="submit" className="w-full mt-4" size="lg" isLoading={loading}>
            {isRegister ? 'Cadastrar' : 'Entrar'}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-gray-400">
          {isRegister ? 'Já tem uma conta? ' : "Não tem uma conta? "}
          <Link
            to={isRegister ? '/login' : '/register'}
            className={`text-white font-medium hover:text-spotGreen ${TRANSITION_CLASS}`}
          >
            {isRegister ? 'Entrar' : 'Cadastrar'}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Auth;