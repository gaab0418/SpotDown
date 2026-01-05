"""
Spotify Downloader API - Educational Project
Copyright (c) 2025 https://github.com/gaab0418

This project is for educational purposes only.
Licensed under MIT License - see LICENSE file for details.


Modelos do banco de dados e esquemas Pydantic
"""
import re
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from pydantic import BaseModel, Field, field_validator
from typing import Optional, List, Dict, Any, Annotated
from datetime import datetime as py_datetime

# Define SQLAlchemy DateTime as annotated datetime for Pydantic
SQLAlchemyDateTime = Annotated[py_datetime, None]

# Validador de email customizado que aceita domínios .local
EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$')

def validate_email(email: str) -> str:
    """Valida email permitindo domínios .local para testes"""
    if not EMAIL_REGEX.match(email):
        raise ValueError('Email inválido')
    return email.lower()

# Definição da classe Base para modelos SQLAlchemy
Base = declarative_base()

# =============================================================================
# MODELOS SQLALCHEMY
# =============================================================================

class Role(Base):
    """Modelo de roles/permissões do sistema"""
    __tablename__ = "roles"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, index=True, nullable=False)
    description = Column(String(255), nullable=True)
    
    # Permissões
    can_manage_users = Column(Boolean, default=False, nullable=False)
    can_manage_roles = Column(Boolean, default=False, nullable=False)
    can_manage_system = Column(Boolean, default=False, nullable=False)
    can_download = Column(Boolean, default=True, nullable=False)
    
    # Limites
    max_concurrent_downloads = Column(Integer, default=3, nullable=False)  # 0 = ilimitado
    
    # Timestamps
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)
    
    # Relacionamentos
    users = relationship("User", back_populates="role")


class User(Base):
    """Modelo de usuário do sistema"""
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    
    # Status
    is_active = Column(Boolean, default=True, nullable=False)
    is_admin = Column(Boolean, default=False, nullable=False)  # Mantido para compatibilidade
    
    # Role
    role_id = Column(Integer, ForeignKey("roles.id", ondelete="SET NULL"), nullable=True)
    role = relationship("Role", back_populates="users")
    
    # Timestamps
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)
    
    # Relacionamentos
    spotify_config = relationship("SpotifyConfig", back_populates="user", uselist=False)
    downloads = relationship("Download", back_populates="user")


class SystemConfig(Base):
    """Configurações globais do sistema (controladas pelo Master)"""
    __tablename__ = "system_config"
    
    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(100), unique=True, index=True, nullable=False)
    value = Column(Text, nullable=False)
    value_type = Column(String(20), default="string", nullable=False)  # string, int, float, bool, json
    description = Column(String(255), nullable=True)
    
    # Auditoria
    updated_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)


class SpotifyConfig(Base):
    """Configuração do Spotify para um usuário"""
    __tablename__ = "spotify_configs"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    client_id = Column(String(100), nullable=False)
    client_secret = Column(String(100), nullable=False)
    redirect_uri = Column(String(255), nullable=False)
    download_path = Column(String(255), nullable=False)
    
    # Timestamps
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)
    
    # Relacionamento
    user = relationship("User", back_populates="spotify_config")


class Download(Base):
    """Registro de downloads"""
    __tablename__ = "downloads"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    download_id = Column(String(36), index=True, unique=True, nullable=False)  # UUID como string
    spotify_id = Column(String(100), nullable=False)
    type = Column(String(20), nullable=False)  # track ou playlist
    name = Column(String(255), nullable=True)
    artist = Column(String(255), nullable=True)
    album = Column(String(255), nullable=True)
    cover_url = Column(String(500), nullable=True)  # URL da capa do álbum/playlist
    status = Column(String(20), nullable=False)  # na_fila, processando, concluido, erro, cancelado
    progress = Column(Float, default=0.0, nullable=False)
    file_path = Column(String(255), nullable=True)
    file_size = Column(Integer, nullable=True)  # Tamanho em bytes
    error_message = Column(Text, nullable=True)
    
    # Timestamps
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)
    
    # Relacionamento
    user = relationship("User", back_populates="downloads")


# =============================================================================
# ESQUEMAS PYDANTIC - ROLES
# =============================================================================

class RoleBase(BaseModel):
    """Esquema base para roles"""
    name: str = Field(..., min_length=2, max_length=50)
    description: Optional[str] = None
    can_manage_users: bool = False
    can_manage_roles: bool = False
    can_manage_system: bool = False
    can_download: bool = True
    max_concurrent_downloads: int = Field(default=3, ge=0)
    
    model_config = {"from_attributes": True}


class RoleCreate(RoleBase):
    """Esquema para criação de roles"""
    pass


class RoleUpdate(BaseModel):
    """Esquema para atualização de roles"""
    name: Optional[str] = Field(None, min_length=2, max_length=50)
    description: Optional[str] = None
    can_manage_users: Optional[bool] = None
    can_manage_roles: Optional[bool] = None
    can_manage_system: Optional[bool] = None
    can_download: Optional[bool] = None
    max_concurrent_downloads: Optional[int] = Field(None, ge=0)
    
    model_config = {"from_attributes": True}


class RoleResponse(RoleBase):
    """Esquema para resposta de roles"""
    id: int
    created_at: SQLAlchemyDateTime
    updated_at: SQLAlchemyDateTime
    
    model_config = {"from_attributes": True}


# =============================================================================
# ESQUEMAS PYDANTIC - USUÁRIOS
# =============================================================================

class UserBase(BaseModel):
    """Esquema base para usuários"""
    username: str = Field(..., min_length=3, max_length=50)
    email: str = Field(..., min_length=5, max_length=100)
    
    @field_validator('email')
    @classmethod
    def validate_email_field(cls, v: str) -> str:
        return validate_email(v)
    
    model_config = {"from_attributes": True}


class UserCreate(UserBase):
    """Esquema para criação de usuários"""
    password: str = Field(..., min_length=6)
    role_id: Optional[int] = None


class UserUpdate(BaseModel):
    """Esquema para atualização de usuários"""
    email: Optional[str] = Field(None, min_length=5, max_length=100)
    password: Optional[str] = Field(None, min_length=6)
    is_active: Optional[bool] = None
    role_id: Optional[int] = None
    
    @field_validator('email')
    @classmethod
    def validate_email_field(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        return validate_email(v)
    
    model_config = {"from_attributes": True}


class UserResponse(BaseModel):
    """Esquema para resposta de usuários"""
    id: int
    username: str
    email: str  # Sem validação na saída
    is_active: bool
    is_admin: bool
    role_id: Optional[int] = None
    role: Optional[RoleResponse] = None
    created_at: SQLAlchemyDateTime
    
    model_config = {"from_attributes": True}


class Token(BaseModel):
    """Esquema para token de acesso"""
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    expires_in: int  # Segundos até expirar


class TokenRefresh(BaseModel):
    """Esquema para refresh de token"""
    refresh_token: str


class TokenPayload(BaseModel):
    """Payload do token JWT"""
    sub: str  # username
    exp: int  # expiration timestamp
    type: str = "access"  # access ou refresh


# =============================================================================
# ESQUEMAS PYDANTIC - CONFIGURAÇÃO DO SISTEMA
# =============================================================================

class SystemConfigBase(BaseModel):
    """Esquema base para configuração do sistema"""
    key: str
    value: str
    value_type: str = "string"
    description: Optional[str] = None
    
    model_config = {"from_attributes": True}


class SystemConfigCreate(SystemConfigBase):
    """Esquema para criação de configuração"""
    pass


class SystemConfigUpdate(BaseModel):
    """Esquema para atualização de configuração"""
    value: str
    description: Optional[str] = None
    
    model_config = {"from_attributes": True}


class SystemConfigResponse(SystemConfigBase):
    """Esquema para resposta de configuração"""
    id: int
    updated_by: Optional[int] = None
    updated_at: SQLAlchemyDateTime
    
    model_config = {"from_attributes": True}


class ThreadsConfig(BaseModel):
    """Esquema para configuração de threads"""
    max_concurrent_downloads: int = Field(..., ge=1, le=50)


class ThreadsStatus(BaseModel):
    """Esquema para status de threads"""
    active_downloads: int
    queue_size: int
    max_concurrent: int
    can_change: bool = True


class DatabaseInfo(BaseModel):
    """Esquema para informações do banco de dados"""
    type: str
    host: Optional[str] = None
    port: Optional[int] = None
    database: Optional[str] = None
    user: Optional[str] = None
    path: Optional[str] = None
    url_masked: str


# =============================================================================
# ESQUEMAS PYDANTIC - SPOTIFY
# =============================================================================

class SpotifyConfigBase(BaseModel):
    """Esquema base para configuração do Spotify"""
    client_id: str
    client_secret: str
    redirect_uri: str = "http://127.0.0.1:8888/callback"
    download_path: str = "./downloads"
    
    model_config = {"from_attributes": True}


class SpotifyConfigCreate(SpotifyConfigBase):
    """Esquema para criação de configuração do Spotify"""
    pass


class SpotifyConfigResponse(SpotifyConfigBase):
    """Esquema para resposta de configuração do Spotify"""
    id: int
    user_id: int
    created_at: SQLAlchemyDateTime
    updated_at: SQLAlchemyDateTime
    
    model_config = {"from_attributes": True}


class SpotifyUrl(BaseModel):
    """Esquema para URL do Spotify"""
    url: str


class SpotifyId(BaseModel):
    """Esquema para ID do Spotify"""
    id: str
    type: str


# =============================================================================
# ESQUEMAS PYDANTIC - DOWNLOADS
# =============================================================================

class DownloadRequest(BaseModel):
    """Esquema para solicitação de download"""
    spotify_id: str
    type: str = "track"  # track ou playlist
    priority: int = Field(5, ge=1, le=10)  # 1-10, onde 1 é maior prioridade


class DownloadStatus(BaseModel):
    """Esquema para status de download"""
    status: str
    message: str
    download_id: str


class DownloadResponse(BaseModel):
    """Esquema para resposta de download"""
    id: int
    user_id: int
    download_id: str
    spotify_id: str
    type: str
    name: Optional[str] = None
    artist: Optional[str] = None
    album: Optional[str] = None
    cover_url: Optional[str] = None
    status: str
    progress: float
    file_path: Optional[str] = None
    file_size: Optional[int] = None
    error_message: Optional[str] = None
    created_at: SQLAlchemyDateTime
    updated_at: SQLAlchemyDateTime
    
    model_config = {"from_attributes": True}


class SearchResult(BaseModel):
    """Esquema para resultado de pesquisa"""
    id: str
    name: str
    artist: Optional[str] = None
    type: str
    image_url: Optional[str] = None