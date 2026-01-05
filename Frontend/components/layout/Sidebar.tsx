import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Download, FolderOpen, Users, LogOut, HardDrive } from 'lucide-react';
import { TRANSITION_CLASS } from '../../constants';
import { User, UserRole } from '../../types';

interface SidebarProps {
  user: User | null;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ user, onLogout }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string) => location.pathname === path;

  // Role Checks
  const isMaster = user?.role === UserRole.MASTER;
  const isAdminOrMaster = user?.role === UserRole.ADMIN || isMaster;

  const NavItem = ({ to, icon: Icon, label }: { to: string, icon: any, label: string }) => (
    <Link
      to={to}
      className={`flex items-center gap-3 px-4 py-3 rounded-lg mb-1 ${TRANSITION_CLASS} ${
        isActive(to) 
          ? 'bg-spotGray text-white font-medium border-l-4 border-spotGreen' 
          : 'text-spotLightGray hover:text-white hover:bg-white/5'
      }`}
    >
      <Icon size={20} className={isActive(to) ? 'text-spotGreen' : ''} />
      <span>{label}</span>
    </Link>
  );

  return (
    <div className="w-64 h-screen bg-black flex flex-col border-r border-white/10 fixed left-0 top-0 z-50">
      <div className="p-6">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/dashboard')}>
            {/* Logo Image */}
            <img 
                src="/logo.png" 
                alt="SpotDown Logo" 
                className="w-10 h-10 object-contain"
                onError={(e) => {
                    // Fallback visual if image is missing
                    e.currentTarget.style.display = 'none'; 
                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                }}
            />
            {/* Fallback Icon */}
            <div className="hidden w-10 h-10 bg-spotGreen rounded-full flex items-center justify-center">
                <Download size={20} className="text-black" />
            </div>

            <h1 className="text-xl font-bold tracking-tight">SpotDown</h1>
        </div>
      </div>

      <div className="flex-1 px-3 py-4 flex flex-col gap-6 overflow-y-auto">
        <div>
            <h3 className="text-xs font-bold text-spotLightGray uppercase tracking-wider px-4 mb-3">Menu</h3>
            <NavItem to="/dashboard" icon={LayoutDashboard} label="Painel" />
            <NavItem to="/library" icon={FolderOpen} label="Minha Biblioteca" />
        </div>

        {isAdminOrMaster && (
             <div className="bg-gradient-to-b from-spotDark to-transparent rounded-xl p-2 border border-white/5 mt-auto mb-4">
                <h3 className="text-xs font-bold text-red-400 uppercase tracking-wider px-2 mb-3">Zona Admin</h3>
                
                {/* Visible to Admin AND Master */}
                <NavItem to="/admin/users" icon={Users} label="Gerenciar Usuários" />
                
                {/* Visible ONLY to Master */}
                {isMaster && (
                    <NavItem to="/admin/system" icon={HardDrive} label="Sistema & Threads" />
                )}
            </div>
        )}
      </div>

      <div className="p-4 border-t border-white/10">
        <button 
            onClick={onLogout}
            className={`flex items-center gap-3 px-4 py-3 w-full rounded-lg text-spotLightGray hover:text-red-400 hover:bg-red-400/10 ${TRANSITION_CLASS}`}
        >
            <LogOut size={20} />
            <span>Sair</span>
        </button>
      </div>
    </div>
  );
};