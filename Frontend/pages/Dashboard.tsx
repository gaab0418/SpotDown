import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Download, Link as LinkIcon, AlertCircle, Clock, CheckCircle, Music2, ListMusic, RefreshCw } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../App';
import { useToast } from '../components/ui/Toast';
import { TRANSITION_CLASS } from '../constants';

interface DownloadTask {
  id: number;
  download_id: string;
  spotify_id: string;
  type: string;
  name: string | null;
  artist: string | null;
  status: string;
  progress: number;
  file_path: string | null;
  error_message: string | null;
  created_at: string;
}

interface QueueStatus {
  active_downloads: number;
  queue_size: number;
  max_concurrent: number;
  user_max_downloads: number;
  user_max_label: string;
}

const Dashboard = () => {
  const { token, user, refreshUserData } = useAuth();
  const { addToast } = useToast();
  const [url, setUrl] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [queueStatus, setQueueStatus] = useState<QueueStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch downloads from API
  const fetchDownloads = useCallback(async () => {
    if (!token) return;
    try {
      const downloads = await apiRequest<DownloadTask[]>('/downloads', 'GET', undefined, token);
      setTasks(downloads);
    } catch (error) {
      console.error('Failed to fetch downloads:', error);
    }
  }, [token]);

  // Fetch queue status
  const fetchQueueStatus = useCallback(async () => {
    if (!token) return;
    try {
      const status = await apiRequest<QueueStatus>('/queue/status', 'GET', undefined, token);
      setQueueStatus(status);
    } catch (error) {
      console.error('Failed to fetch queue status:', error);
    }
  }, [token]);

  // Initial load and polling
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([fetchDownloads(), fetchQueueStatus()]);
      setIsLoading(false);
    };

    loadData();

    // Poll every 5 seconds for updates
    const interval = setInterval(() => {
      fetchDownloads();
      fetchQueueStatus();
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchDownloads, fetchQueueStatus]);

  const handleDownload = async () => {
    if (!url || !token) return;
    setIsProcessing(true);

    try {
      // 1. Extract ID from URL
      const extractRes = await apiRequest<{ id: string; type: string }>('/extract-id', 'POST', { url }, token);

      // 2. Start Download
      const downloadRes = await apiRequest<{ status: string; message: string; download_id: string }>(
        '/downloads',
        'POST',
        {
          spotify_id: extractRes.id,
          type: extractRes.type,
          priority: 5
        },
        token
      );

      addToast(downloadRes.message, 'success');
      setUrl('');

      // Refresh downloads list
      await fetchDownloads();
      await fetchQueueStatus();

    } catch (error: any) {
      console.error('Download failed:', error);
      addToast(error.message || 'Falha ao iniciar download. Verifique a URL.', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancelDownload = async (downloadId: string) => {
    if (!token) return;
    try {
      await apiRequest(`/downloads/${downloadId}`, 'DELETE', undefined, token);
      addToast('Download cancelado', 'info');
      await fetchDownloads();
    } catch (error: any) {
      addToast(error.message || 'Falha ao cancelar download', 'error');
    }
  };

  const handleReAuth = async () => {
    if (!token) return;
    try {
      const res = await apiRequest<{ auth_url: string }>('/spotify/auth-url', 'GET', undefined, token);
      if (res.auth_url) {
        window.open(res.auth_url, '_blank');
        addToast('Aba de autenticação aberta. Faça login e retorne aqui.', 'info');
      } else {
        addToast('URL de autenticação não recebida.', 'error');
      }
    } catch (error: any) {
      console.error(error);
      addToast(error.message || 'Erro ao obter URL de autenticação', 'error');
    }
  };

  const handleFileDownload = async (task: DownloadTask) => {
    if (!task.file_path || !token) {
      addToast('Arquivo não disponível', 'error');
      return;
    }

    try {
      const fileName = task.file_path.split(/[/\\]/).pop() || 'download.mp3';
      const response = await fetch(`${'http://localhost:8801'}/files/${encodeURIComponent(fileName)}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) throw new Error('Falha no download');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

    } catch (error) {
      console.error(error);
      addToast('Erro ao baixar arquivo', 'error');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'concluido': return 'text-spotGreen';
      case 'processando': return 'text-blue-400';
      case 'na_fila': return 'text-yellow-400';
      case 'erro': return 'text-red-500';
      case 'cancelado': return 'text-gray-500';
      default: return 'text-gray-400';
    }
  };

  const translateStatus = (status: string) => {
    const map: Record<string, string> = {
      'concluido': 'concluído',
      'processando': 'baixando',
      'na_fila': 'na fila',
      'erro': 'erro',
      'cancelado': 'cancelado'
    };
    return map[status] || status;
  };

  const completedCount = tasks.filter(t => t.status === 'concluido').length;
  const activeCount = tasks.filter(t => t.status === 'processando' || t.status === 'na_fila').length;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">

      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold mb-1">Bem-vindo de volta, {user?.username}</h1>
          <p className="text-gray-400">Pronto para expandir sua coleção offline?</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {user?.spotify_configured && (
            <Button
              variant="outline"
              size="sm"
              className="border-spotGreen text-spotGreen hover:bg-spotGreen hover:text-white"
              onClick={handleReAuth}
            >
              <RefreshCw size={16} className="mr-2" />
              Re-autenticar Spotify
            </Button>
          )}

          {!user?.spotify_configured && (
            <div className="bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 px-4 py-2 rounded-lg flex items-center gap-2 text-sm">
              <AlertCircle size={16} />
              <span>Credenciais do Spotify ausentes. Downloads podem falhar.</span>
              <Button variant="ghost" size="sm" className="text-white underline" onClick={() => window.location.hash = '#/settings'}>Configurar</Button>
            </div>
          )}
        </div>
      </div>

      {/* Main Input Area */}
      <Card className="border-spotGreen/20 shadow-[0_0_50px_-10px_rgba(29,185,84,0.15)] relative overflow-hidden">
        <div className="absolute top-0 right-0 p-32 bg-spotGreen/5 blur-[100px] rounded-full pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <Input
              label="Link do Spotify (Música, Álbum ou Playlist)"
              placeholder="https://open.spotify.com/track/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="bg-black/50"
            />
          </div>
          <Button
            size="lg"
            onClick={handleDownload}
            isLoading={isProcessing}
            disabled={!url}
            className="w-full md:w-auto"
          >
            <Download size={20} className="mr-2" />
            Iniciar Download
          </Button>
        </div>

        <div className="mt-4 flex gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1"><CheckCircle size={12} /> Tags Automáticas</span>
          <span className="flex items-center gap-1"><CheckCircle size={12} /> Alta Qualidade (320kbps)</span>
          <span className="flex items-center gap-1"><CheckCircle size={12} /> Capa Integrada</span>
        </div>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card hoverEffect>
          <h3 className="text-gray-400 text-sm font-medium uppercase mb-2">Total Baixado</h3>
          <div className="text-4xl font-bold">{completedCount}</div>
        </Card>
        <Card hoverEffect>
          <h3 className="text-gray-400 text-sm font-medium uppercase mb-2">Limite de Downloads</h3>
          <div className="text-4xl font-bold">{queueStatus?.user_max_label || '-'}</div>
        </Card>
        <Card hoverEffect>
          <h3 className="text-gray-400 text-sm font-medium uppercase mb-2">Fila Ativa</h3>
          <div className="text-4xl font-bold text-spotGreen">{activeCount}</div>
        </Card>
      </div>

      {/* Recent Activity / Queue */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Clock size={20} /> Atividade Recente
          </h2>
          <Button variant="ghost" size="sm" onClick={() => { fetchDownloads(); fetchQueueStatus(); }}>
            <RefreshCw size={16} className="mr-1" /> Atualizar
          </Button>
        </div>

        {isLoading ? (
          <div className="text-center py-10 text-gray-500">
            Carregando...
          </div>
        ) : (
          <div className="grid gap-3">
            {tasks.slice(0, 10).map((task) => (
              <Card key={task.download_id} className="p-4 flex items-center justify-between group hover:bg-white/5 cursor-default">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-lg ${task.type === 'playlist' ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'}`}>
                    {task.type === 'playlist' ? <ListMusic size={20} /> : <Music2 size={20} />}
                  </div>
                  <div>
                    <h4 className="font-bold text-white group-hover:text-spotGreen transition-colors">
                      {task.name || task.spotify_id}
                    </h4>
                    <p className="text-xs text-gray-500 capitalize">
                      {task.artist || task.type} • {new Date(task.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  {task.status === 'processando' && (
                    <div className="w-32 h-2 bg-gray-700 rounded-full overflow-hidden">
                      <div className="h-full bg-spotGreen animate-pulse" style={{ width: `${task.progress}%` }}></div>
                    </div>
                  )}
                  <span className={`text-sm font-medium capitalize ${getStatusColor(task.status)}`}>
                    {translateStatus(task.status)}
                  </span>
                  {task.status === 'erro' && task.error_message && (
                    <span className="text-xs text-red-400" title={task.error_message}>
                      <AlertCircle size={14} />
                    </span>
                  )}
                  {(task.status === 'na_fila' || task.status === 'processando') && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="opacity-0 group-hover:opacity-100 text-red-400"
                      onClick={() => handleCancelDownload(task.download_id)}
                    >
                      Cancelar
                    </Button>
                  )}
                  {task.status === 'concluido' && task.file_path && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="opacity-0 group-hover:opacity-100"
                      onClick={() => handleFileDownload(task)}
                    >
                      <Download size={16} />
                    </Button>
                  )}
                </div>
              </Card>
            ))}
            {tasks.length === 0 && (
              <div className="text-center py-10 text-gray-500 border border-dashed border-gray-700 rounded-xl">
                Nenhum download ainda. Cole um link acima para começar.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;