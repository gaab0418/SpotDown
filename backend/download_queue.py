"""
Spotify Downloader API - Educational Project
Copyright (c) 2025 https://github.com/gaab0418

This project is for educational purposes only.
Licensed under MIT License - see LICENSE file for details.


Sistema de filas para gerenciar downloads e processos
Com controle dinâmico de threads pelo Master
"""
import uuid
import time
import threading
import queue
import multiprocessing
from datetime import datetime
from typing import Dict, Any, Optional

from models import Download, SystemConfig
from config import MAX_CONCURRENT_DOWNLOADS

# =============================================================================
# GERENCIADOR DE FILA DE DOWNLOADS
# =============================================================================

class DownloadQueueManager:
    """Gerenciador de fila de downloads com processos paralelos e controle dinâmico"""
    
    def __init__(self, db):
        """
        Inicializa o gerenciador de downloads.
        
        Args:
            db: Sessão do banco de dados
        """
        self.db = None # Not using shared session anymore to avoid threading issues
        
        # Configuração de threads (pode ser alterada em runtime)
        self._max_concurrent = MAX_CONCURRENT_DOWNLOADS
        
        # Carregar configuração do banco de dados se existir
        self._load_config_from_db()
        
        # Fila de prioridade para downloads (menor número = maior prioridade)
        self.queue = queue.PriorityQueue()
        
        # Dicionário para mapear download_id para processos
        self.active_downloads: Dict[str, multiprocessing.Process] = {}
        
        # Lock para acessar recursos compartilhados
        self.lock = threading.Lock()
        
        # Flag para sinalizar encerramento
        self.shutdown_flag = False
        
        # Estatísticas
        self._stats = {
            "total_downloads": 0,
            "successful_downloads": 0,
            "failed_downloads": 0,
            "cancelled_downloads": 0
        }
        
        # Thread de processamento da fila
        self.queue_thread = threading.Thread(target=self._process_queue, daemon=True)
        self.queue_thread.start()
        
        print(f"📥 Gerenciador de downloads iniciado. Máximo: {self._max_concurrent} downloads simultâneos.")
    
    def _load_config_from_db(self):
        """Carrega configuração de threads do banco de dados"""
        from database import SessionLocal
        db = SessionLocal()
        try:
            config = db.query(SystemConfig).filter(
                SystemConfig.key == "max_concurrent_downloads"
            ).first()
            
            if config:
                self._max_concurrent = int(config.value)
                print(f"   📋 Configuração carregada do DB: {self._max_concurrent} threads")
        except Exception as e:
            print(f"   ⚠️  Erro ao carregar config do DB: {e}")
        finally:
            db.close()
    
    @property
    def max_concurrent(self) -> int:
        """Retorna o número máximo de downloads simultâneos"""
        return self._max_concurrent
    
    def update_max_concurrent(self, new_max: int, updated_by: Optional[int] = None) -> bool:
        """
        Atualiza o número máximo de downloads simultâneos em runtime.
        
        Args:
            new_max: Novo valor máximo (1-50)
            updated_by: ID do usuário que fez a alteração
            
        Returns:
            bool: True se atualizado com sucesso
        """
        if new_max < 1 or new_max > 50:
            return False
        
        from database import SessionLocal
        db = SessionLocal()
        try:
            with self.lock:
                old_max = self._max_concurrent
                self._max_concurrent = new_max
                
                # Persistir no banco de dados
                try:
                    config = db.query(SystemConfig).filter(
                        SystemConfig.key == "max_concurrent_downloads"
                    ).first()
                    
                    if config:
                        config.value = str(new_max)
                        config.updated_by = updated_by
                        config.updated_at = datetime.utcnow()
                    else:
                        config = SystemConfig(
                            key="max_concurrent_downloads",
                            value=str(new_max),
                            value_type="int",
                            description="Número máximo de downloads simultâneos",
                            updated_by=updated_by
                        )
                        db.add(config)
                    
                    db.commit()
                    print(f"🔧 Threads atualizadas: {old_max} → {new_max}")
                    return True
                    
                except Exception as e:
                    print(f"❌ Erro ao persistir configuração: {e}")
                    self._max_concurrent = old_max  # Reverter
                    return False
        finally:
            db.close()
    
    def enqueue_download(
        self, 
        user_id: int, 
        spotify_id: str, 
        type_: str, 
        priority: int = 5,
        user_max_downloads: int = 0
    ) -> str:
        """
        Adiciona um download à fila.
        
        Args:
            user_id: ID do usuário solicitante
            spotify_id: ID do item no Spotify
            type_: Tipo do item (track ou playlist)
            priority: Prioridade (1-10, onde 1 é mais alta)
            user_max_downloads: Limite de downloads do usuário (0 = ilimitado)
            
        Returns:
            download_id: ID único do download
            
        Raises:
            ValueError: Se o usuário atingiu o limite de downloads
        """
        # Verificar limite de downloads do usuário
        if user_max_downloads > 0:
            active_count = self._count_user_active_downloads(user_id)
            if active_count >= user_max_downloads:
                raise ValueError(
                    f"Limite de downloads atingido ({user_max_downloads}). "
                    f"Aguarde downloads anteriores concluírem."
                )
        
        # Gerar ID único para o download
        download_id = str(uuid.uuid4())
        
        # Criar registro no banco de dados
        from database import SessionLocal
        db = SessionLocal()
        try:
            download = Download(
                user_id=user_id,
                download_id=download_id,
                spotify_id=spotify_id,
                type=type_,
                status="na_fila",
                progress=0.0
            )
            
            db.add(download)
            db.commit()
            db.refresh(download)
        finally:
            db.close()
        
        # Adicionar à fila de prioridade (com timestamp para desempate)
        timestamp = time.time()
        self.queue.put((priority, timestamp, {
            "download_id": download_id,
            "user_id": user_id,
            "spotify_id": spotify_id,
            "type": type_
        }))
        
        # Atualizar estatísticas
        with self.lock:
            self._stats["total_downloads"] += 1
        
        print(f"📥 Download adicionado à fila: {download_id} (Prioridade: {priority})")
        return download_id
    
    def _count_user_active_downloads(self, user_id: int) -> int:
        """Conta downloads ativos de um usuário"""
        from database import SessionLocal
        db = SessionLocal()
        try:
            return db.query(Download).filter(
                Download.user_id == user_id,
                Download.status.in_(["na_fila", "processando"])
            ).count()
        finally:
            db.close()
    
    def _process_queue(self):
        """Thread para processar a fila de downloads"""
        from database import SessionLocal
        
        while not self.shutdown_flag:
            try:
                # Verificar se podemos iniciar mais downloads
                with self.lock:
                    if len(self.active_downloads) >= self._max_concurrent:
                        time.sleep(1)  # Aguardar se atingimos o limite
                        continue
                
                # Obter próximo download da fila
                try:
                    _, _, download_info = self.queue.get(timeout=1)
                except queue.Empty:
                    time.sleep(0.5)
                    continue

                # Iniciar o download em um processo separado
                download_id = download_info["download_id"]
                
                # Criar nova sessão para esta operação
                db = SessionLocal()
                try:
                    # Atualizar status no banco de dados
                    download = db.query(Download).filter(Download.download_id == download_id).first()
                    if not download:
                        self.queue.task_done()
                        continue
                    
                    # Verificar se foi cancelado enquanto estava na fila
                    if download.status == "cancelado":
                        self.queue.task_done()
                        continue
                    
                    # Atualizar status para 'processando'
                    download.status = "processando"
                    download.updated_at = datetime.utcnow()
                    db.commit()
                except Exception as e:
                    print(f"❌ Erro ao atualizar status inicial do download: {e}")
                    db.rollback()
                    self.queue.task_done()
                    continue
                finally:
                    db.close()
                
                # Iniciar processo de download
                process = multiprocessing.Process(
                    target=self._download_worker_wrapper,
                    args=(
                        download_info["user_id"],
                        download_info["spotify_id"],
                        download_info["type"],
                        download_id
                    )
                )
                
                # Armazenar referência ao processo
                with self.lock:
                    self.active_downloads[download_id] = process
                
                # Iniciar processo
                process.start()
                print(f"🚀 Download iniciado em processo separado: {download_id}")
                
                # Marcar tarefa como concluída na fila
                self.queue.task_done()
                
                # Verificar e limpar downloads concluídos
                self._cleanup_completed_downloads()
                
            except Exception as e:
                print(f"❌ Erro no processamento da fila: {str(e)}")
                time.sleep(1)
    
    @staticmethod
    def _download_worker_wrapper(user_id: int, spotify_id: str, type_: str, download_id: str):
        """
        Função wrapper para isolar a criação da sessão dentro do processo filho.
        """
        try:
            # Importar módulos necessários dentro da função
            from database import SessionLocal
            from downloader import SpotifyDownloader
            
            # Criar nova sessão dentro do processo filho
            db = SessionLocal()
            
            try:
                # Inicializar downloader
                downloader = SpotifyDownloader(db, user_id)
                
                # Executar download de acordo com o tipo
                if type_ == "track":
                    downloader.download_track(spotify_id, download_id)
                elif type_ == "playlist":
                    downloader.download_playlist(spotify_id, download_id)
                else:
                    # Atualizar status para erro
                    download = db.query(Download).filter(Download.download_id == download_id).first()
                    if download:
                        download.status = "erro"
                        download.error_message = "Tipo de download inválido"
                        download.updated_at = datetime.utcnow()
                        db.commit()
            finally:
                # Garantir que a sessão seja fechada
                db.close()
        
        except Exception as e:
            print(f"❌ Erro no worker de download {download_id}: {str(e)}")
            
            try:
                # Tentar atualizar status de erro no banco
                from database import SessionLocal
                db = SessionLocal()
                download = db.query(Download).filter(Download.download_id == download_id).first()
                if download:
                    download.status = "erro"
                    download.error_message = str(e)
                    download.updated_at = datetime.utcnow()
                    db.commit()
                db.close()
            except Exception as inner_e:
                print(f"❌ Erro ao atualizar status do download {download_id}: {str(inner_e)}")
    
    def _cleanup_completed_downloads(self):
        """Remove referências a processos que já foram concluídos"""
        with self.lock:
            completed = []
            for download_id, process in self.active_downloads.items():
                if not process.is_alive():
                    process.join(timeout=0.1)  # Limpar recursos do processo
                    completed.append(download_id)
            
            # Remover downloads concluídos do dicionário ativo
            for download_id in completed:
                del self.active_downloads[download_id]
    
    def cancel_download(self, download_id: str, user_id: Optional[int] = None) -> bool:
        """
        Cancela um download em andamento ou na fila.
        
        Args:
            download_id: ID do download a ser cancelado
            user_id: Se fornecido, verifica se o download pertence ao usuário
            
        Returns:
            bool: True se cancelado com sucesso
        """
        # Verificar se o download existe e pertence ao usuário
        from database import SessionLocal
        db = SessionLocal()
        try:
            download = db.query(Download).filter(Download.download_id == download_id)
            if user_id is not None:
                download = download.filter(Download.user_id == user_id)
            
            download_obj = download.first()
            
            if not download_obj:
                return False
            
            # Atualizar status no banco de dados
            download_obj.status = "cancelado"
            download_obj.updated_at = datetime.utcnow()
            db.commit()
        finally:
            db.close()
        
        # Atualizar estatísticas
        with self.lock:
            self._stats["cancelled_downloads"] += 1
        
        # Se estiver em execução, encerrar o processo
        with self.lock:
            if download_id in self.active_downloads:
                process = self.active_downloads[download_id]
                if process.is_alive():
                    process.terminate()
                    process.join(timeout=1.0)
                
                # Remover do dicionário
                del self.active_downloads[download_id]
                print(f"🛑 Download cancelado: {download_id}")
                return True
        
        print(f"🛑 Download marcado como cancelado: {download_id}")
        return True
    
    def get_queue_status(self) -> dict:
        """Retorna informações sobre o estado atual da fila"""
        with self.lock:
            return {
                "active_downloads": len(self.active_downloads),
                "queue_size": self.queue.qsize(),
                "max_concurrent": self._max_concurrent,
                "can_change": True
            }
    
    def get_stats(self) -> dict:
        """Retorna estatísticas do gerenciador"""
        with self.lock:
            return {
                **self._stats,
                "active_downloads": len(self.active_downloads),
                "queue_size": self.queue.qsize(),
                "max_concurrent": self._max_concurrent
            }
    
    def get_active_download_ids(self) -> list:
        """Retorna lista de IDs de downloads ativos"""
        with self.lock:
            return list(self.active_downloads.keys())
    
    def shutdown(self):
        """Desliga o gerenciador de downloads"""
        print("🔄 Encerrando gerenciador de downloads...")
        self.shutdown_flag = True
        
        # Aguardar thread da fila finalizar
        if self.queue_thread.is_alive():
            self.queue_thread.join(timeout=2.0)
        
        # Encerrar todos os processos ativos
        with self.lock:
            for download_id, process in self.active_downloads.items():
                if process.is_alive():
                    print(f"   🛑 Encerrando processo de download: {download_id}")
                    process.terminate()
                    process.join(timeout=1.0)
            
            self.active_downloads.clear()
        
        print("✅ Gerenciador de downloads encerrado")


# =============================================================================
# INSTÂNCIA GLOBAL
# =============================================================================

# Instância global do gerenciador de downloads
download_manager: Optional[DownloadQueueManager] = None


def init_download_manager(db) -> DownloadQueueManager:
    """
    Inicializa o gerenciador de downloads.
    
    Args:
        db: Sessão do banco de dados
        
    Returns:
        DownloadQueueManager: Instância do gerenciador
    """
    global download_manager
    if download_manager is None:
        download_manager = DownloadQueueManager(db)
    return download_manager


def get_download_manager() -> DownloadQueueManager:
    """
    Retorna a instância global do gerenciador de downloads.
    
    Returns:
        DownloadQueueManager: Instância do gerenciador
        
    Raises:
        RuntimeError: Se o gerenciador não foi inicializado
    """
    global download_manager
    if download_manager is None:
        raise RuntimeError("Gerenciador de downloads não inicializado")
    return download_manager