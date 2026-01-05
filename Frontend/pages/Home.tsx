import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { ArrowRight, Music, Shield, Zap } from 'lucide-react';
import { TRANSITION_CLASS } from '../constants';

const Home = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#121212] text-white flex flex-col relative overflow-hidden">
        {/* Background Gradients */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
            <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-spotGreen/20 rounded-full blur-[120px]"></div>
            <div className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] bg-blue-600/10 rounded-full blur-[120px]"></div>
        </div>

      {/* Navbar */}
      <nav className="relative z-50 flex justify-between items-center px-8 py-6 max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
            {/* Logo Image */}
            <img 
                src="/logo.png" 
                alt="SpotDown Logo" 
                className="w-10 h-10 object-contain hover:scale-105 transition-transform duration-300"
                onError={(e) => {
                    // Fallback visual if image is missing, just to keep layout
                    e.currentTarget.style.display = 'none'; 
                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                }}
            />
            {/* Fallback Icon (Hidden by default unless image fails) */}
            <div className="hidden w-10 h-10 bg-spotGreen rounded-full flex items-center justify-center">
                <Music size={20} className="text-black" />
            </div>
            
            <span className="text-xl font-bold">SpotDown</span>
        </div>
        <div className="flex gap-4">
            <Button variant="ghost" onClick={() => navigate('/login')}>Entrar</Button>
            <Button onClick={() => navigate('/register')}>Começar</Button>
        </div>
      </nav>

      {/* Hero */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-4 max-w-5xl mx-auto mt-[-80px]">
        <h1 className="text-5xl md:text-7xl font-black mb-6 leading-tight tracking-tight">
          Sua Música. <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-spotGreen to-blue-400">
            Offline. Para Sempre.
          </span>
        </h1>
        <p className="text-xl text-gray-400 mb-10 max-w-2xl">
          A maneira mais robusta, profissional e privada de fazer backup de suas playlists. 
          Alimentado por tecnologia avançada de threads e seguro para uso pessoal.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4">
            <Button size="lg" onClick={() => navigate('/register')} className="group">
                Criar Conta Grátis
                <ArrowRight size={20} className={`ml-2 group-hover:translate-x-1 ${TRANSITION_CLASS}`} />
            </Button>
            <Button size="lg" variant="secondary" onClick={() => navigate('/login')}>
                Acessar Painel
            </Button>
        </div>

        {/* Feature Grid (Mock) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-20 w-full">
            {[
                { icon: Zap, title: "Super Rápido", desc: "Motor de downloads multi-thread." },
                { icon: Shield, title: "Seguro e Privado", desc: "Seus dados ficam no seu servidor." },
                { icon: Music, title: "Alta Qualidade", desc: "Melhor bitrate de áudio disponível." }
            ].map((feature, idx) => (
                <div key={idx} className="p-6 rounded-2xl bg-white/5 border border-white/5 backdrop-blur-sm hover:bg-white/10 transition-colors">
                    <feature.icon className="w-10 h-10 text-spotGreen mb-4 mx-auto" />
                    <h3 className="text-lg font-bold mb-2">{feature.title}</h3>
                    <p className="text-gray-400 text-sm">{feature.desc}</p>
                </div>
            ))}
        </div>
      </main>
    </div>
  );
};

export default Home;