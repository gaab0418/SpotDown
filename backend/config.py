"""
Spotify Downloader API - Educational Project
Copyright (c) 2025 https://github.com/gaab0418

This project is for educational purposes only.
Licensed under MIT License - see LICENSE file for details.

Arquivo de configuração para o Spotify Downloader
"""
import os
import secrets
from dotenv import load_dotenv
from typing import Literal

# Carregar variáveis de ambiente
load_dotenv()

# =============================================================================
# CONFIGURAÇÃO DO BANCO DE DADOS
# =============================================================================

# Tipo de banco de dados suportado
DatabaseType = Literal["mysql", "postgresql", "sqlite"]
DATABASE_TYPE: DatabaseType = os.getenv("DATABASE_TYPE", "sqlite").lower()

# --- SQLite (Padrão para desenvolvimento) ---
SQLITE_PATH = os.getenv("SQLITE_PATH", "./spotdown.db")

# --- MySQL ---
MYSQL_HOST = os.getenv("MYSQL_HOST", "localhost")
MYSQL_PORT = int(os.getenv("MYSQL_PORT", "3306"))
MYSQL_USER = os.getenv("MYSQL_USER", "root")
MYSQL_PASSWORD = os.getenv("MYSQL_PASSWORD", "")
MYSQL_DATABASE = os.getenv("MYSQL_DATABASE", "spotdown")

# --- PostgreSQL ---
POSTGRES_HOST = os.getenv("POSTGRES_HOST", "localhost")
POSTGRES_PORT = int(os.getenv("POSTGRES_PORT", "5432"))
POSTGRES_USER = os.getenv("POSTGRES_USER", "postgres")
POSTGRES_PASSWORD = os.getenv("POSTGRES_PASSWORD", "")
POSTGRES_DATABASE = os.getenv("POSTGRES_DATABASE", "spotdown")

# =============================================================================
# CONFIGURAÇÃO JWT (JSON Web Token) - Autenticação Robusta
# =============================================================================

# Chave secreta para assinatura JWT
# IMPORTANTE: Em produção, use uma chave forte e nunca a exponha!
def _get_jwt_secret() -> str:
    """Obtém ou gera uma chave JWT segura"""
    key = os.getenv("JWT_SECRET_KEY")
    if not key or key == "chave_secreta_temporaria":
        # Gerar chave segura automaticamente se não configurada
        print("⚠️  AVISO: JWT_SECRET_KEY não configurada. Usando chave temporária.")
        print("   Configure JWT_SECRET_KEY no .env para produção!")
        return secrets.token_urlsafe(32)
    return key

JWT_SECRET_KEY = _get_jwt_secret()
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
JWT_REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("JWT_REFRESH_TOKEN_EXPIRE_DAYS", "7"))

# =============================================================================
# CONFIGURAÇÃO DO SPOTIFY
# =============================================================================

DEFAULT_SPOTIFY_CONFIG = {
    "client_id": os.getenv("SPOTIFY_CLIENT_ID", ""),
    "client_secret": os.getenv("SPOTIFY_CLIENT_SECRET", ""),
    "redirect_uri": os.getenv("SPOTIFY_REDIRECT_URI", "http://127.0.0.1:8801/spotify/callback"),
    "download_path": os.getenv("DOWNLOAD_PATH", "./downloads")
}

SPOTIFY_REDIRECT_URI = DEFAULT_SPOTIFY_CONFIG["redirect_uri"]

# Scopes do Spotify
SPOTIFY_SCOPE = "user-library-read playlist-read-private user-read-private"

# =============================================================================
# CONFIGURAÇÃO DA API
# =============================================================================

API_HOST = os.getenv("API_HOST", "0.0.0.0")
API_PORT = int(os.getenv("API_PORT", "8801"))
API_DEBUG = os.getenv("API_DEBUG", "false").lower() == "true"

# =============================================================================
# CONFIGURAÇÃO DE DOWNLOADS (Padrões - Master pode alterar em runtime)
# =============================================================================

# Número máximo de downloads simultâneos (padrão inicial)
MAX_CONCURRENT_DOWNLOADS = int(os.getenv("MAX_CONCURRENT_DOWNLOADS", "3"))

# Limites por role
ROLE_DOWNLOAD_LIMITS = {
    "master": int(os.getenv("MASTER_MAX_DOWNLOADS", "0")),  # 0 = ilimitado
    "admin": int(os.getenv("ADMIN_MAX_DOWNLOADS", "10")),
    "user": int(os.getenv("USER_MAX_DOWNLOADS", "3"))
}

# =============================================================================
# CONFIGURAÇÃO DO USUÁRIO MASTER
# =============================================================================

# Credenciais iniciais do Master (apenas para primeira inicialização)
MASTER_USERNAME = os.getenv("MASTER_USERNAME", "master")
MASTER_EMAIL = os.getenv("MASTER_EMAIL", "master@spotdown.local")
MASTER_PASSWORD = os.getenv("MASTER_PASSWORD", "")  # Vazio = gerar senha aleatória

# =============================================================================
# FUNÇÕES UTILITÁRIAS
# =============================================================================

def get_database_url() -> str:
    """
    Retorna a URL de conexão do banco de dados baseado na configuração.
    
    Returns:
        str: URL de conexão SQLAlchemy
    """
    if DATABASE_TYPE == "mysql":
        return (
            f"mysql+pymysql://{MYSQL_USER}:{MYSQL_PASSWORD}"
            f"@{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DATABASE}"
        )
    elif DATABASE_TYPE == "postgresql":
        return (
            f"postgresql+psycopg2://{POSTGRES_USER}:{POSTGRES_PASSWORD}"
            f"@{POSTGRES_HOST}:{POSTGRES_PORT}/{POSTGRES_DATABASE}"
        )
    else:  # sqlite (padrão)
        return f"sqlite:///{SQLITE_PATH}"


def get_database_info() -> dict:
    """
    Retorna informações sobre o banco de dados configurado.
    
    Returns:
        dict: Informações do banco de dados
    """
    info = {
        "type": DATABASE_TYPE,
        "url_masked": None
    }
    
    if DATABASE_TYPE == "mysql":
        info["host"] = MYSQL_HOST
        info["port"] = MYSQL_PORT
        info["database"] = MYSQL_DATABASE
        info["user"] = MYSQL_USER
        info["url_masked"] = f"mysql+pymysql://{MYSQL_USER}:****@{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DATABASE}"
    elif DATABASE_TYPE == "postgresql":
        info["host"] = POSTGRES_HOST
        info["port"] = POSTGRES_PORT
        info["database"] = POSTGRES_DATABASE
        info["user"] = POSTGRES_USER
        info["url_masked"] = f"postgresql+psycopg2://{POSTGRES_USER}:****@{POSTGRES_HOST}:{POSTGRES_PORT}/{POSTGRES_DATABASE}"
    else:  # sqlite
        info["path"] = SQLITE_PATH
        info["url_masked"] = f"sqlite:///{SQLITE_PATH}"
    
    return info


def validate_config() -> list[str]:
    """
    Valida a configuração atual e retorna lista de avisos.
    
    Returns:
        list[str]: Lista de avisos/erros de configuração
    """
    warnings = []
    
    # Verificar JWT
    if os.getenv("JWT_SECRET_KEY") in [None, "", "chave_secreta_temporaria"]:
        warnings.append("JWT_SECRET_KEY não configurada - usando chave temporária (NÃO use em produção!)")
    
    # Verificar banco de dados
    if DATABASE_TYPE not in ["mysql", "postgresql", "sqlite"]:
        warnings.append(f"DATABASE_TYPE inválido: {DATABASE_TYPE}")
    
    # Verificar Spotify
    if not DEFAULT_SPOTIFY_CONFIG["client_id"]:
        warnings.append("SPOTIFY_CLIENT_ID não configurado")
    if not DEFAULT_SPOTIFY_CONFIG["client_secret"]:
        warnings.append("SPOTIFY_CLIENT_SECRET não configurado")
    
    # Verificar Master
    if not MASTER_PASSWORD:
        warnings.append("MASTER_PASSWORD não configurada - será gerada automaticamente")
    
    return warnings
