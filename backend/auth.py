"""
Spotify Downloader API - Educational Project
Copyright (c) 2025 https://github.com/gaab0418

This project is for educational purposes only.
Licensed under MIT License - see LICENSE file for details.

Autenticação JWT Robusta e Controle de Acesso por Roles
"""
from datetime import datetime, timedelta
from typing import Optional, Callable
from functools import wraps

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt, ExpiredSignatureError
import bcrypt
from sqlalchemy.orm import Session, joinedload

from config import (
    JWT_SECRET_KEY, 
    JWT_ALGORITHM, 
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES,
    JWT_REFRESH_TOKEN_EXPIRE_DAYS
)
from database import get_db
from models import User, Role

# =============================================================================
# CONFIGURAÇÃO DE CRIPTOGRAFIA
# =============================================================================

# Esquema OAuth2 para extração do token
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

# =============================================================================
# FUNÇÕES DE SENHA
# =============================================================================

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verifica se a senha em texto está correta.
    
    Args:
        plain_password: Senha em texto plano
        hashed_password: Hash da senha armazenado
        
    Returns:
        bool: True se a senha está correta
    """
    # Truncar senha para máximo de 72 bytes (limite do bcrypt)
    password_bytes = plain_password.encode('utf-8')[:72]
    hashed_bytes = hashed_password.encode('utf-8')
    return bcrypt.checkpw(password_bytes, hashed_bytes)


def get_password_hash(password: str) -> str:
    """
    Gera hash de senha usando bcrypt.
    
    Args:
        password: Senha em texto plano
        
    Returns:
        str: Hash da senha
    """
    # Truncar senha para máximo de 72 bytes (limite do bcrypt)
    password_bytes = password.encode('utf-8')[:72]
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password_bytes, salt)
    return hashed.decode('utf-8')


# =============================================================================
# FUNÇÕES DE AUTENTICAÇÃO
# =============================================================================

def authenticate_user(db: Session, username: str, password: str) -> Optional[User]:
    """
    Autentica um usuário pelo nome de usuário OU email e senha.
    
    Args:
        db: Sessão do banco de dados
        username: Nome de usuário OU email
        password: Senha em texto plano
        
    Returns:
        User | None: Usuário autenticado ou None
    """
    from sqlalchemy import or_
    
    # Buscar por username ou email
    user = db.query(User).options(
        joinedload(User.role)
    ).filter(
        or_(User.username == username, User.email == username)
    ).first()
    
    if not user:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    
    return user


# =============================================================================
# FUNÇÕES DE TOKEN JWT
# =============================================================================

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """
    Cria um token de acesso JWT.
    
    Args:
        data: Dados para incluir no payload
        expires_delta: Tempo de expiração opcional
        
    Returns:
        str: Token JWT codificado
    """
    to_encode = data.copy()
    
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({
        "exp": expire,
        "type": "access",
        "iat": datetime.utcnow()
    })
    
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return encoded_jwt


def create_refresh_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """
    Cria um token de refresh JWT.
    
    Args:
        data: Dados para incluir no payload
        expires_delta: Tempo de expiração opcional
        
    Returns:
        str: Token JWT codificado
    """
    to_encode = data.copy()
    
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(days=JWT_REFRESH_TOKEN_EXPIRE_DAYS)
    
    to_encode.update({
        "exp": expire,
        "type": "refresh",
        "iat": datetime.utcnow()
    })
    
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return encoded_jwt


def verify_token(token: str, expected_type: str = "access") -> dict:
    """
    Verifica e decodifica um token JWT.
    
    Args:
        token: Token JWT
        expected_type: Tipo esperado do token (access ou refresh)
        
    Returns:
        dict: Payload do token
        
    Raises:
        HTTPException: Se o token for inválido ou expirado
    """
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        
        # Verificar tipo do token
        token_type = payload.get("type", "access")
        if token_type != expected_type:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Token inválido. Esperado: {expected_type}, Recebido: {token_type}",
                headers={"WWW-Authenticate": "Bearer"}
            )
        
        return payload
        
    except ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expirado",
            headers={"WWW-Authenticate": "Bearer"}
        )
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido",
            headers={"WWW-Authenticate": "Bearer"}
        )


# =============================================================================
# DEPENDÊNCIAS FASTAPI - OBTENÇÃO DE USUÁRIO
# =============================================================================

async def get_current_user(
    token: str = Depends(oauth2_scheme), 
    db: Session = Depends(get_db)
) -> User:
    """
    Obtém o usuário atual a partir do token JWT.
    Carrega também a role do usuário.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Credenciais inválidas",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        username: str = payload.get("sub")
        token_type: str = payload.get("type", "access")
        
        if username is None:
            raise credentials_exception
        
        # Apenas tokens de acesso podem ser usados para autenticação
        if token_type != "access":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Use um token de acesso válido",
                headers={"WWW-Authenticate": "Bearer"}
            )
            
    except ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expirado. Faça refresh ou login novamente.",
            headers={"WWW-Authenticate": "Bearer"}
        )
    except JWTError:
        raise credentials_exception
    
    # Buscar usuário com role
    user = db.query(User).options(
        joinedload(User.role)
    ).filter(User.username == username).first()
    
    if user is None:
        raise credentials_exception
    
    return user


async def get_current_active_user(
    current_user: User = Depends(get_current_user)
) -> User:
    """Verifica se o usuário atual está ativo"""
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Usuário inativo"
        )
    return current_user


# =============================================================================
# DEPENDÊNCIAS FASTAPI - VERIFICAÇÃO DE ROLES
# =============================================================================

async def get_admin_user(
    current_user: User = Depends(get_current_active_user)
) -> User:
    """
    Verifica se o usuário atual é um administrador.
    Administrador = is_admin=True OU role com can_manage_users=True
    """
    is_admin = current_user.is_admin
    
    # Verificar também pela role
    if current_user.role:
        is_admin = is_admin or current_user.role.can_manage_users
    
    if not is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado. Permissão de administrador necessária."
        )
    return current_user


async def get_master_user(
    current_user: User = Depends(get_current_active_user)
) -> User:
    """
    Verifica se o usuário atual tem permissão Master.
    Master = role com can_manage_system=True
    """
    if not current_user.role or not current_user.role.can_manage_system:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado. Permissão Master necessária."
        )
    return current_user


def require_permission(permission: str):
    """
    Factory de dependência para verificar permissões específicas.
    
    Args:
        permission: Nome da permissão a verificar (ex: 'can_manage_users')
        
    Returns:
        Dependência FastAPI que verifica a permissão
        
    Usage:
        @app.get("/admin/users")
        async def list_users(user: User = Depends(require_permission("can_manage_users"))):
            ...
    """
    async def permission_checker(
        current_user: User = Depends(get_current_active_user)
    ) -> User:
        # Verificar se a role existe
        if not current_user.role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Usuário não possui role definida"
            )
        
        # Verificar se a permissão existe e está ativa
        if not hasattr(current_user.role, permission):
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Permissão '{permission}' não existe"
            )
        
        if not getattr(current_user.role, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permissão '{permission}' necessária"
            )
        
        return current_user
    
    return permission_checker


def require_role(role_name: str):
    """
    Factory de dependência para verificar role específica.
    
    Args:
        role_name: Nome da role necessária (ex: 'master', 'admin', 'user')
        
    Returns:
        Dependência FastAPI que verifica a role
        
    Usage:
        @app.get("/master/config")
        async def get_config(user: User = Depends(require_role("master"))):
            ...
    """
    async def role_checker(
        current_user: User = Depends(get_current_active_user)
    ) -> User:
        if not current_user.role or current_user.role.name != role_name:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{role_name}' necessária"
            )
        return current_user
    
    return role_checker


# =============================================================================
# FUNÇÕES UTILITÁRIAS
# =============================================================================

def get_user_max_downloads(user: User) -> int:
    """
    Obtém o limite máximo de downloads para um usuário.
    
    Args:
        user: Usuário
        
    Returns:
        int: Limite de downloads (0 = ilimitado)
    """
    if user.role:
        return user.role.max_concurrent_downloads
    return 3  # Padrão


def can_user_download(user: User) -> bool:
    """
    Verifica se o usuário pode fazer downloads.
    
    Args:
        user: Usuário
        
    Returns:
        bool: True se pode fazer downloads
    """
    if not user.is_active:
        return False
    
    if user.role:
        return user.role.can_download
    
    return True  # Padrão


def get_token_expiration_info() -> dict:
    """
    Retorna informações sobre expiração de tokens.
    
    Returns:
        dict: Informações de expiração
    """
    return {
        "access_token_expire_minutes": JWT_ACCESS_TOKEN_EXPIRE_MINUTES,
        "refresh_token_expire_days": JWT_REFRESH_TOKEN_EXPIRE_DAYS
    }