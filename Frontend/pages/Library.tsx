import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Music, Download, Trash2, RefreshCw, ListMusic, AlertCircle, Search, X, Archive, Filter } from 'lucide-react';
import { TRANSITION_CLASS, API_BASE_URL } from '../constants';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../App';
import { apiRequest } from '../services/api';

// API Types
interface LibraryItem {
  id: number;
  download_id: string;
  spotify_id: string;
  type: 'track' | 'playlist';
  name: string | null;
  artist: string | null;
  album: string | null;
  cover_url: string | null;
  file_path: string | null;
  file_size: number | null;
  created_at: string;
}

interface LibraryStats {
  total_items: number;
  total_size: number;
  by_type: Record<string, number>;
}

const Library = () => {
  const { token } = useAuth();
  const { addToast } = useToast();
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [stats, setStats] = useState<LibraryStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'track' | 'playlist'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'artist' | 'size'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Bulk action states
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const formatSize = (bytes: number | null) => {
    if (!bytes || bytes === 0) return '--';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const fetchLibrary = useCallback(async () => {
    if (!token) return;
    try {
      const params = new URLSearchParams();
      if (searchTerm) params.append('search', searchTerm);
      if (typeFilter !== 'all') params.append('type', typeFilter);
      params.append('sort_by', sortBy);
      params.append('sort_order', sortOrder);

      const queryString = params.toString();
      const url = `/library${queryString ? `?${queryString}` : ''}`;

      const data = await apiRequest<LibraryItem[]>(url, 'GET', undefined, token);
      setItems(data);
    } catch (error) {
      console.error('Failed to fetch library:', error);
    }
  }, [token, searchTerm, typeFilter, sortBy, sortOrder]);

  const fetchStats = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiRequest<LibraryStats>('/library/stats', 'GET', undefined, token);
      setStats(data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  }, [token]);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([fetchLibrary(), fetchStats()]);
      setIsLoading(false);
    };
    loadData();
  }, [fetchLibrary, fetchStats]);

  const handleDelete = async (downloadId: string) => {
    if (!token) return;
    try {
      await apiRequest(`/library/${downloadId}`, 'DELETE', undefined, token);
      addToast('Item removido da biblioteca', 'success');
      fetchLibrary();
      fetchStats();
    } catch (error: any) {
      addToast(error.message || 'Erro ao remover item', 'error');
    }
  };

  const handleDownload = async (item: LibraryItem) => {
    if (!item.file_path || !token) {
      addToast('Arquivo não disponível ou sessão inválida', 'error');
      return;
    }

    try {
      const fileName = item.file_path.split(/[/\\]/).pop() || 'download.mp3';
      const response = await fetch(`${API_BASE_URL}/files/${encodeURIComponent(fileName)}`, {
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

  const handleDownloadAll = async () => {
    if (!token || items.length === 0) return;

    setIsDownloadingAll(true);
    try {
      const response = await fetch(`${API_BASE_URL}/library/download-all`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Falha ao baixar biblioteca');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'spotdown_library.zip';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      addToast('Download da biblioteca iniciado!', 'success');
    } catch (error: any) {
      console.error(error);
      addToast(error.message || 'Erro ao baixar biblioteca', 'error');
    } finally {
      setIsDownloadingAll(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!token) return;

    setIsDeletingAll(true);
    try {
      const result = await apiRequest<{ deleted_count: number }>('/library/all', 'DELETE', undefined, token);
      addToast(`${result.deleted_count} itens removidos da biblioteca`, 'success');
      setShowDeleteModal(false);
      fetchLibrary();
      fetchStats();
    } catch (error: any) {
      addToast(error.message || 'Erro ao deletar biblioteca', 'error');
    } finally {
      setIsDeletingAll(false);
    }
  };

  const clearFilters = () => {
    setSearchTerm('');
    setTypeFilter('all');
    setSortBy('date');
    setSortOrder('desc');
  };

  const hasActiveFilters = searchTerm || typeFilter !== 'all' || sortBy !== 'date' || sortOrder !== 'desc';

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold">Minha Biblioteca</h1>
          {stats && (
            <p className="text-sm text-gray-400 mt-1">
              {stats.total_items} músicas • {formatSize(stats.total_size)} total
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { fetchLibrary(); fetchStats(); }}
            disabled={isLoading}
          >
            <RefreshCw size={16} className={`mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleDownloadAll}
            disabled={isDownloadingAll || items.length === 0}
          >
            <Archive size={16} className="mr-2" />
            {isDownloadingAll ? 'Baixando...' : 'Baixar Tudo'}
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setShowDeleteModal(true)}
            disabled={items.length === 0}
          >
            <Trash2 size={16} className="mr-2" />
            Deletar Tudo
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-4 items-center">
          {/* Search */}
          <div className="relative flex-1 w-full md:w-auto">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              placeholder="Buscar por nome ou artista..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-spotDark border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-spotGreen transition-colors"
            />
          </div>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as any)}
            className="px-4 py-2 bg-spotDark border border-gray-700 rounded-lg text-white focus:outline-none focus:border-spotGreen transition-colors cursor-pointer"
          >
            <option value="all">Todos os tipos</option>
            <option value="track">Tracks</option>
            <option value="playlist">Playlists</option>
          </select>

          {/* Sort By */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-4 py-2 bg-spotDark border border-gray-700 rounded-lg text-white focus:outline-none focus:border-spotGreen transition-colors cursor-pointer"
          >
            <option value="date">Data</option>
            <option value="name">Nome</option>
            <option value="artist">Artista</option>
            <option value="size">Tamanho</option>
          </select>

          {/* Sort Order */}
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as any)}
            className="px-4 py-2 bg-spotDark border border-gray-700 rounded-lg text-white focus:outline-none focus:border-spotGreen transition-colors cursor-pointer"
          >
            <option value="desc">Decrescente</option>
            <option value="asc">Crescente</option>
          </select>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X size={16} className="mr-1" />
              Limpar
            </Button>
          )}
        </div>
      </Card>

      {/* Content */}
      {isLoading ? (
        <div className="text-center py-20 text-gray-400">Carregando biblioteca...</div>
      ) : items.length === 0 ? (
        <div className="text-center py-20">
          <div className="flex justify-center mb-4">
            <AlertCircle size={48} className="text-gray-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-400 mb-2">
            {hasActiveFilters ? 'Nenhum resultado encontrado' : 'Sua biblioteca está vazia'}
          </h3>
          <p className="text-gray-500">
            {hasActiveFilters
              ? 'Tente ajustar os filtros de busca.'
              : 'Faça downloads no painel para ver suas músicas aqui.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((item) => (
            <Card
              key={item.download_id}
              hoverEffect
              className="group cursor-pointer p-0 overflow-hidden relative"
            >
              {/* Cover Image */}
              <div className="aspect-square relative bg-spotGray overflow-hidden">
                {item.cover_url ? (
                  <img
                    src={item.cover_url}
                    alt={item.name || 'Cover'}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-spotGray to-spotDark">
                    {item.type === 'playlist' ? (
                      <ListMusic size={48} className="text-gray-600" />
                    ) : (
                      <Music size={48} className="text-gray-600" />
                    )}
                  </div>
                )}

                {/* Hover Overlay */}
                <div className={`absolute inset-0 bg-black/70 flex items-center justify-center gap-3 opacity-0 group-hover:opacity-100 ${TRANSITION_CLASS} backdrop-blur-sm`}>
                  <button
                    type="button"
                    onClick={() => handleDownload(item)}
                    className="rounded-full w-12 h-12 bg-spotGreen text-black flex items-center justify-center hover:scale-110 shadow-xl transition-all"
                    title="Download"
                  >
                    <Download size={22} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.download_id)}
                    className="rounded-full w-12 h-12 bg-red-600 text-white flex items-center justify-center hover:scale-110 shadow-xl transition-all"
                    title="Apagar"
                  >
                    <Trash2 size={22} />
                  </button>
                </div>

                {/* Type Badge */}
                <div className={`absolute top-2 left-2 px-2 py-1 rounded text-xs font-bold ${item.type === 'playlist' ? 'bg-purple-500/80' : 'bg-spotGreen/80'
                  } text-white`}>
                  {item.type === 'playlist' ? 'Playlist' : 'Track'}
                </div>
              </div>

              {/* Info */}
              <div className="p-4">
                <h3 className="font-bold truncate text-white group-hover:text-spotGreen transition-colors" title={item.name || ''}>
                  {item.name || 'Sem título'}
                </h3>
                <p className="text-sm text-gray-400 truncate" title={item.artist || ''}>
                  {item.artist || 'Artista desconhecido'}
                </p>
                {item.album && (
                  <p className="text-xs text-gray-500 truncate mt-1" title={item.album}>
                    {item.album}
                  </p>
                )}
                <div className="flex justify-between items-center mt-2 text-xs text-gray-500">
                  <span>{formatSize(item.file_size)}</span>
                  <span>{new Date(item.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 animate-in fade-in duration-200">
          <Card className="p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-white mb-4">Confirmar exclusão</h3>
            <p className="text-gray-400 mb-6">
              Tem certeza que deseja deletar <span className="text-red-500 font-bold">{stats?.total_items || 0} itens</span> da sua biblioteca?
              Esta ação não pode ser desfeita.
            </p>
            <div className="flex gap-3 justify-end">
              <Button
                variant="ghost"
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeletingAll}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                onClick={handleDeleteAll}
                disabled={isDeletingAll}
              >
                {isDeletingAll ? 'Deletando...' : 'Confirmar Exclusão'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default Library;