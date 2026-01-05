import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Users, Database, Activity, ShieldAlert, Cpu, AlertTriangle, RefreshCw } from 'lucide-react';
import { TRANSITION_CLASS } from '../constants';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../App';
import { apiRequest } from '../services/api';

// API Types
interface ApiUser {
    id: number;
    username: string;
    email: string;
    is_active: boolean;
    is_admin: boolean;
    role_id: number | null;
    role?: {
        id: number;
        name: string;
        description: string;
    };
    created_at: string;
}

interface ThreadsStatus {
    active_downloads: number;
    queue_size: number;
    max_concurrent: number;
    can_change: boolean;
}

interface SystemStats {
    users: {
        total: number;
        active: number;
        by_role: Record<string, number>;
    };
    downloads: {
        total: number;
        by_status: Record<string, number>;
        queue: any;
    };
    database: {
        type: string;
    };
}

interface DatabaseInfo {
    type: string;
    host?: string;
    port?: number;
    database?: string;
    user?: string;
    path?: string;
    url_masked: string;
}

// Spotify Config Interface
interface SpotifyConfig {
    client_id: string;
    client_secret: string;
    redirect_uri: string;
    download_path: string;
}

// Spotify Configuration Card Component
const SpotifyConfigCard: React.FC<{ token: string | null; addToast: (msg: string, type?: 'success' | 'error' | 'info') => void }> = ({ token, addToast }) => {
    const [spotifyConfig, setSpotifyConfig] = useState<SpotifyConfig>({
        client_id: '',
        client_secret: '',
        redirect_uri: 'http://127.0.0.1:8801/spotify/callback',
        download_path: './downloads'
    });
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [hasConfig, setHasConfig] = useState(false);
    const [showSecret, setShowSecret] = useState(false);

    // Fetch existing config
    useEffect(() => {
        const fetchConfig = async () => {
            if (!token) return;
            setIsLoading(true);
            try {
                const config = await apiRequest<SpotifyConfig & { id: number }>('/spotify/config', 'GET', undefined, token);
                setSpotifyConfig({
                    client_id: config.client_id,
                    client_secret: config.client_secret,
                    redirect_uri: config.redirect_uri,
                    download_path: config.download_path
                });
                setHasConfig(true);
            } catch {
                // No config yet
                setHasConfig(false);
            } finally {
                setIsLoading(false);
            }
        };
        fetchConfig();
    }, [token]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSpotifyConfig({ ...spotifyConfig, [e.target.name]: e.target.value });
    };

    const saveConfig = async () => {
        if (!token) return;
        if (!spotifyConfig.client_id || !spotifyConfig.client_secret) {
            addToast('Client ID e Client Secret são obrigatórios', 'error');
            return;
        }
        setIsSaving(true);
        try {
            await apiRequest('/spotify/config', 'POST', spotifyConfig, token);
            addToast('Configuração do Spotify salva com sucesso!', 'success');
            setHasConfig(true);
        } catch (error: any) {
            addToast(error.message || 'Erro ao salvar configuração', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Card className="md:col-span-2 border border-green-500/20">
            <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2">
                    <svg className="w-5 h-5 text-spotGreen" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.48.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                    </svg>
                    Configuração do Spotify
                </h3>
                {hasConfig && (
                    <span className="text-xs text-green-400 bg-green-400/10 px-2 py-1 rounded-full">
                        ✓ Configurado
                    </span>
                )}
            </div>

            {isLoading ? (
                <div className="text-center py-8 text-gray-400">Carregando...</div>
            ) : (
                <>
                    <p className="text-sm text-gray-400 mb-6">
                        Obtenha suas credenciais em{' '}
                        <a
                            href="https://developer.spotify.com/dashboard"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-spotGreen hover:underline"
                        >
                            developer.spotify.com/dashboard
                        </a>
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                            label="Client ID"
                            name="client_id"
                            placeholder="Seu Spotify Client ID"
                            value={spotifyConfig.client_id}
                            onChange={handleChange}
                        />
                        <div className="relative">
                            <Input
                                label="Client Secret"
                                name="client_secret"
                                type={showSecret ? 'text' : 'password'}
                                placeholder="Seu Spotify Client Secret"
                                value={spotifyConfig.client_secret}
                                onChange={handleChange}
                            />
                            <button
                                type="button"
                                onClick={() => setShowSecret(!showSecret)}
                                className="absolute right-3 top-9 text-gray-400 hover:text-white text-sm"
                            >
                                {showSecret ? 'Ocultar' : 'Mostrar'}
                            </button>
                        </div>
                        <Input
                            label="Redirect URI (Fixo no Backend)"
                            name="redirect_uri"
                            value="http://127.0.0.1:8801/spotify/callback"
                            disabled
                            className="opacity-60 cursor-not-allowed"
                        // onChange={handleChange} - Disabled
                        />
                        <Input
                            label="Caminho de Download"
                            name="download_path"
                            placeholder="./downloads"
                            value={spotifyConfig.download_path}
                            onChange={handleChange}
                        />
                    </div>

                    <div className="mt-6 pt-6 border-t border-white/10 flex justify-end">
                        <Button onClick={saveConfig} isLoading={isSaving}>
                            {hasConfig ? 'Atualizar Configuração' : 'Salvar Configuração'}
                        </Button>
                    </div>
                </>
            )}
        </Card>
    );
};

const Admin = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { addToast } = useToast();
    const { token, user } = useAuth();

    // Determine active tab based on URL
    const activeTab = location.pathname.includes('system') ? 'system' : 'users';

    // --- State ---
    const [users, setUsers] = useState<ApiUser[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [threadsStatus, setThreadsStatus] = useState<ThreadsStatus | null>(null);
    const [maxThreads, setMaxThreads] = useState(3);
    const [systemStats, setSystemStats] = useState<SystemStats | null>(null);
    const [dbInfo, setDbInfo] = useState<DatabaseInfo | null>(null);
    const [isSavingThreads, setIsSavingThreads] = useState(false);

    // Modals State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState<ApiUser | null>(null);

    // Edit Form State
    const [editForm, setEditForm] = useState<{
        email?: string;
        is_active?: boolean;
        role_id?: number;
    }>({});

    // --- Fetch Functions ---

    const fetchUsers = useCallback(async () => {
        if (!token) return;
        try {
            const data = await apiRequest<ApiUser[]>('/admin/users', 'GET', undefined, token);
            setUsers(data);
        } catch (error: any) {
            console.error('Failed to fetch users:', error);
            addToast(error.message || 'Falha ao carregar usuários', 'error');
        }
    }, [token, addToast]);

    const fetchThreadsStatus = useCallback(async () => {
        if (!token) return;
        try {
            const data = await apiRequest<ThreadsStatus>('/admin/system/threads', 'GET', undefined, token);
            setThreadsStatus(data);
            setMaxThreads(data.max_concurrent);
        } catch (error: any) {
            console.error('Failed to fetch threads status:', error);
        }
    }, [token]);

    const fetchSystemStats = useCallback(async () => {
        if (!token) return;
        try {
            const data = await apiRequest<SystemStats>('/admin/system/stats', 'GET', undefined, token);
            setSystemStats(data);
        } catch (error: any) {
            console.error('Failed to fetch system stats:', error);
        }
    }, [token]);

    const fetchDbInfo = useCallback(async () => {
        if (!token) return;
        try {
            const data = await apiRequest<DatabaseInfo>('/admin/system/info', 'GET', undefined, token);
            setDbInfo(data);
        } catch (error: any) {
            console.error('Failed to fetch db info:', error);
        }
    }, [token]);

    // Initial load
    useEffect(() => {
        const loadData = async () => {
            setIsLoading(true);
            if (activeTab === 'users') {
                await fetchUsers();
            } else {
                await Promise.all([fetchThreadsStatus(), fetchSystemStats(), fetchDbInfo()]);
            }
            setIsLoading(false);
        };
        loadData();
    }, [activeTab, fetchUsers, fetchThreadsStatus, fetchSystemStats, fetchDbInfo]);

    // --- Handlers ---

    const handleTabChange = (tab: 'users' | 'system') => {
        navigate(`/admin/${tab}`);
    };

    const openDeleteModal = (user: ApiUser) => {
        setSelectedUser(user);
        setIsDeleteModalOpen(true);
    };

    const confirmDelete = async () => {
        if (!selectedUser || !token) return;
        try {
            await apiRequest(`/admin/users/${selectedUser.id}`, 'DELETE', undefined, token);
            setUsers(users.filter(u => u.id !== selectedUser.id));
            addToast(`Usuário ${selectedUser.username} excluído com sucesso.`, 'success');
            setIsDeleteModalOpen(false);
            setSelectedUser(null);
        } catch (error: any) {
            addToast(error.message || 'Falha ao excluir usuário', 'error');
        }
    };

    const openEditModal = (user: ApiUser) => {
        setSelectedUser(user);
        setEditForm({
            email: user.email,
            is_active: user.is_active,
            role_id: user.role_id || undefined
        });
        setIsEditModalOpen(true);
    };

    const handleEditChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            setEditForm({ ...editForm, [name]: (e.target as HTMLInputElement).checked });
        } else if (name === 'role_id') {
            setEditForm({ ...editForm, [name]: parseInt(value) });
        } else {
            setEditForm({ ...editForm, [name]: value });
        }
    };

    const saveEdit = async () => {
        if (!selectedUser || !token) return;
        try {
            const updated = await apiRequest<ApiUser>(
                `/admin/users/${selectedUser.id}`,
                'PUT',
                editForm,
                token
            );
            setUsers(users.map(u => u.id === selectedUser.id ? updated : u));
            addToast(`Usuário ${updated.username} atualizado.`, 'success');
            setIsEditModalOpen(false);
            setSelectedUser(null);
        } catch (error: any) {
            addToast(error.message || 'Falha ao atualizar usuário', 'error');
        }
    };

    const saveThreadsConfig = async () => {
        if (!token) return;
        setIsSavingThreads(true);
        try {
            const result = await apiRequest<ThreadsStatus>(
                '/admin/system/threads',
                'PUT',
                { max_concurrent_downloads: maxThreads },
                token
            );
            setThreadsStatus(result);
            addToast(`Configuração atualizada: ${maxThreads} threads máximas`, 'success');
        } catch (error: any) {
            addToast(error.message || 'Falha ao atualizar threads', 'error');
        } finally {
            setIsSavingThreads(false);
        }
    };

    const getRoleName = (user: ApiUser): string => {
        if (user.role?.name) return user.role.name;
        if (user.is_admin) return 'admin';
        return 'user';
    };

    const getRoleStyle = (roleName: string): string => {
        switch (roleName) {
            case 'master': return 'bg-red-500/20 text-red-400';
            case 'admin': return 'bg-purple-500/20 text-purple-400';
            default: return 'bg-blue-500/20 text-blue-400';
        }
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold flex items-center gap-3">
                    <ShieldAlert className="text-red-500" />
                    Console Admin
                </h1>
                <div className="flex bg-white/5 rounded-lg p-1">
                    <button
                        onClick={() => handleTabChange('users')}
                        className={`px-4 py-2 rounded-md text-sm font-medium ${TRANSITION_CLASS} ${activeTab === 'users' ? 'bg-spotGreen text-black shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        Gestão de Usuários
                    </button>
                    <button
                        onClick={() => handleTabChange('system')}
                        className={`px-4 py-2 rounded-md text-sm font-medium ${TRANSITION_CLASS} ${activeTab === 'system' ? 'bg-spotGreen text-black shadow-lg' : 'text-gray-400 hover:text-white'}`}
                    >
                        Controle do Sistema Master
                    </button>
                </div>
            </div>

            {isLoading ? (
                <div className="text-center py-20 text-gray-400">Carregando...</div>
            ) : (
                <>
                    {/* --- USERS TAB --- */}
                    {activeTab === 'users' && (
                        <Card className="overflow-hidden p-0">
                            <div className="p-4 border-b border-white/10 flex justify-between items-center">
                                <span className="text-sm text-gray-400">{users.length} usuários</span>
                                <Button variant="ghost" size="sm" onClick={fetchUsers}>
                                    <RefreshCw size={14} className="mr-1" /> Atualizar
                                </Button>
                            </div>
                            <table className="w-full text-left">
                                <thead className="bg-white/5 text-gray-400 uppercase text-xs font-bold">
                                    <tr>
                                        <th className="p-6">Usuário</th>
                                        <th className="p-6">Função</th>
                                        <th className="p-6">Status</th>
                                        <th className="p-6 text-right">Ações</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {users.map(user => {
                                        const roleName = getRoleName(user);
                                        return (
                                            <tr key={user.id} className="hover:bg-white/5 transition-colors">
                                                <td className="p-6">
                                                    <div className="font-bold">{user.username}</div>
                                                    <div className="text-xs text-gray-500">{user.email}</div>
                                                </td>
                                                <td className="p-6">
                                                    <span className={`px-2 py-1 rounded-full text-xs font-bold capitalize ${getRoleStyle(roleName)}`}>
                                                        {roleName}
                                                    </span>
                                                </td>
                                                <td className="p-6">
                                                    <span className={`flex items-center gap-2 ${user.is_active ? 'text-green-400' : 'text-yellow-400'}`}>
                                                        <span className={`w-2 h-2 rounded-full ${user.is_active ? 'bg-green-400' : 'bg-yellow-400'}`}></span>
                                                        {user.is_active ? 'Ativo' : 'Inativo'}
                                                    </span>
                                                </td>
                                                <td className="p-6 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <Button size="sm" variant="ghost" className="text-red-400 hover:bg-red-400/10 hover:text-red-300" onClick={() => openDeleteModal(user)}>Excluir</Button>
                                                        <Button size="sm" variant="ghost" onClick={() => openEditModal(user)}>Editar</Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </Card>
                    )}

                    {/* --- SYSTEM TAB --- */}
                    {activeTab === 'system' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Threads Control */}
                            <Card>
                                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                                    <Cpu size={20} className="text-blue-400" /> Gerenciamento de Threads
                                </h3>
                                <div className="space-y-6">
                                    <div>
                                        <label className="text-sm text-gray-400 mb-2 block">Máximo de Downloads Simultâneos</label>
                                        <div className="flex gap-4 items-center">
                                            <input
                                                type="range"
                                                min="1"
                                                max="50"
                                                value={maxThreads}
                                                onChange={(e) => setMaxThreads(parseInt(e.target.value))}
                                                className="flex-1 accent-spotGreen h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                                            />
                                            <span className="font-mono text-xl font-bold w-12 text-center">{maxThreads}</span>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-2">Mais threads exigem mais CPU/RAM.</p>
                                    </div>
                                    {threadsStatus && (
                                        <div className="grid grid-cols-3 gap-4 text-center">
                                            <div className="bg-white/5 rounded-lg p-3">
                                                <div className="text-2xl font-bold text-spotGreen">{threadsStatus.active_downloads}</div>
                                                <div className="text-xs text-gray-500">Ativos</div>
                                            </div>
                                            <div className="bg-white/5 rounded-lg p-3">
                                                <div className="text-2xl font-bold text-yellow-400">{threadsStatus.queue_size}</div>
                                                <div className="text-xs text-gray-500">Na Fila</div>
                                            </div>
                                            <div className="bg-white/5 rounded-lg p-3">
                                                <div className="text-2xl font-bold">{threadsStatus.max_concurrent}</div>
                                                <div className="text-xs text-gray-500">Máximo</div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="mt-8 pt-6 border-t border-white/10 flex justify-end">
                                    <Button onClick={saveThreadsConfig} isLoading={isSavingThreads}>Aplicar Configuração</Button>
                                </div>
                            </Card>

                            {/* Database Info */}
                            <Card>
                                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                                    <Database size={20} className="text-purple-400" /> Banco de Dados
                                </h3>
                                {dbInfo && (
                                    <div className="space-y-4">
                                        <div className="bg-white/5 rounded-lg p-4">
                                            <div className="text-xs text-gray-500 uppercase mb-1">Tipo</div>
                                            <div className="font-bold text-lg uppercase">{dbInfo.type}</div>
                                        </div>
                                        {dbInfo.host && (
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <div className="text-xs text-gray-500">Host</div>
                                                    <div className="font-mono">{dbInfo.host}</div>
                                                </div>
                                                <div>
                                                    <div className="text-xs text-gray-500">Porta</div>
                                                    <div className="font-mono">{dbInfo.port}</div>
                                                </div>
                                            </div>
                                        )}
                                        {dbInfo.database && (
                                            <div>
                                                <div className="text-xs text-gray-500">Database</div>
                                                <div className="font-mono">{dbInfo.database}</div>
                                            </div>
                                        )}
                                        {dbInfo.path && (
                                            <div>
                                                <div className="text-xs text-gray-500">Caminho</div>
                                                <div className="font-mono text-sm break-all">{dbInfo.path}</div>
                                            </div>
                                        )}
                                    </div>
                                )}
                                <div className="mt-6 pt-6 border-t border-white/10 flex justify-between items-center">
                                    <span className="text-xs text-green-500 flex items-center gap-1"><Activity size={12} /> Conexão Estável</span>
                                    <Button variant="ghost" size="sm" onClick={fetchDbInfo}>
                                        <RefreshCw size={14} className="mr-1" /> Atualizar
                                    </Button>
                                </div>
                            </Card>

                            {/* System Stats */}
                            {systemStats && (
                                <Card className="md:col-span-2">
                                    <h3 className="font-bold text-lg mb-4">Estatísticas do Sistema</h3>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        <div className="bg-white/5 rounded-lg p-4 text-center">
                                            <div className="text-3xl font-bold">{systemStats.users.total}</div>
                                            <div className="text-xs text-gray-500">Total Usuários</div>
                                        </div>
                                        <div className="bg-white/5 rounded-lg p-4 text-center">
                                            <div className="text-3xl font-bold text-green-400">{systemStats.users.active}</div>
                                            <div className="text-xs text-gray-500">Usuários Ativos</div>
                                        </div>
                                        <div className="bg-white/5 rounded-lg p-4 text-center">
                                            <div className="text-3xl font-bold">{systemStats.downloads.total}</div>
                                            <div className="text-xs text-gray-500">Total Downloads</div>
                                        </div>
                                        <div className="bg-white/5 rounded-lg p-4 text-center">
                                            <div className="text-3xl font-bold text-spotGreen">
                                                {systemStats.downloads.by_status.concluido || 0}
                                            </div>
                                            <div className="text-xs text-gray-500">Concluídos</div>
                                        </div>
                                    </div>
                                </Card>
                            )}

                            {/* Spotify Configuration */}
                            <SpotifyConfigCard token={token} addToast={addToast} />
                        </div>
                    )}
                </>
            )}

            {/* --- MODALS --- */}

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                title="Confirmar Exclusão"
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setIsDeleteModalOpen(false)}>Cancelar</Button>
                        <Button variant="danger" onClick={confirmDelete}>Excluir Usuário</Button>
                    </>
                }
            >
                <div className="flex gap-4 items-center">
                    <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center text-red-500 flex-shrink-0">
                        <AlertTriangle size={24} />
                    </div>
                    <div>
                        <p className="text-white font-medium">Tem certeza que deseja excluir <span className="text-red-400 font-bold">{selectedUser?.username}</span>?</p>
                        <p className="text-sm text-gray-400 mt-1">Esta ação não pode ser desfeita. Todos os dados e downloads do usuário serão removidos.</p>
                    </div>
                </div>
            </Modal>

            {/* Edit User Modal */}
            <Modal
                isOpen={isEditModalOpen}
                onClose={() => setIsEditModalOpen(false)}
                title="Editar Usuário"
                footer={
                    <>
                        <Button variant="ghost" onClick={() => setIsEditModalOpen(false)}>Cancelar</Button>
                        <Button onClick={saveEdit}>Salvar Alterações</Button>
                    </>
                }
            >
                <div className="space-y-4">
                    <div>
                        <label className="text-sm text-gray-400 block mb-1">Usuário</label>
                        <div className="font-bold text-lg">{selectedUser?.username}</div>
                    </div>
                    <Input
                        label="Email"
                        name="email"
                        value={editForm.email || ''}
                        onChange={handleEditChange}
                    />

                    <div className="flex flex-col gap-1.5 w-full">
                        <label className="text-sm font-medium text-white ml-1">Status</label>
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input
                                type="checkbox"
                                name="is_active"
                                checked={editForm.is_active ?? true}
                                onChange={handleEditChange}
                                className="w-5 h-5 rounded accent-spotGreen"
                            />
                            <span>Usuário Ativo</span>
                        </label>
                    </div>
                </div>
            </Modal>

        </div>
    );
};

export default Admin;
