"""
Spotify Downloader API - Educational Project
Copyright (c) 2025 https://github.com/gaab0418

This project is for educational purposes only.
Licensed under MIT License - see LICENSE file for details.


Conexão com o banco de dados - Suporte Multi-Banco
"""
import secrets
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.pool import StaticPool

from config import (
    get_database_url, 
    DATABASE_TYPE,
    MASTER_USERNAME, 
    MASTER_EMAIL, 
    MASTER_PASSWORD,
    validate_config
)

# Obter URL de conexão
SQLALCHEMY_DATABASE_URL = get_database_url()

# Configurar engine baseado no tipo de banco
def _create_engine():
    """Cria engine de conexão apropriado para o banco configurado"""
    
    if DATABASE_TYPE == "sqlite":
        # SQLite precisa de configurações especiais para threading
        engine = create_engine(
            SQLALCHEMY_DATABASE_URL,
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,  # Pool estático para SQLite
            echo=False
        )
        
        # Habilitar foreign keys no SQLite
        @event.listens_for(engine, "connect")
        def set_sqlite_pragma(dbapi_connection, connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
        
        return engine
    
    elif DATABASE_TYPE == "mysql":
        return create_engine(
            SQLALCHEMY_DATABASE_URL,
            pool_pre_ping=True,
            pool_recycle=3600,  # Reciclar conexões após 1 hora
            pool_size=10,
            max_overflow=20,
            echo=False
        )
    
    elif DATABASE_TYPE == "postgresql":
        return create_engine(
            SQLALCHEMY_DATABASE_URL,
            pool_pre_ping=True,
            pool_recycle=3600,
            pool_size=10,
            max_overflow=20,
            echo=False
        )
    
    else:
        raise ValueError(f"Tipo de banco de dados não suportado: {DATABASE_TYPE}")


# Criar engine
engine = _create_engine()

# Criar factory de sessões
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """
    Gera uma sessão de banco de dados para uso em endpoints da API.
    Implementa o padrão de dependência para uso com FastAPI.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """
    Inicializa o banco de dados, criando todas as tabelas e dados iniciais.
    """
    from models import Base, User, Role
    
    # Mostrar avisos de configuração
    warnings = validate_config()
    if warnings:
        print("\n⚠️  Avisos de Configuração:")
        for warning in warnings:
            print(f"   - {warning}")
        print()
    
    print(f"📦 Inicializando banco de dados: {DATABASE_TYPE.upper()}")
    
    # Criar tabelas se não existirem
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        # Criar roles padrão se não existirem
        _create_default_roles(db)
        
        # Criar usuário master se não existir
        _create_master_user(db)
        
    finally:
        db.close()
    
    print("✅ Banco de dados inicializado com sucesso!")


def _create_default_roles(db: Session):
    """Cria as roles padrão do sistema"""
    from models import Role
    
    default_roles = [
        {
            "name": "master",
            "description": "Controle total do sistema",
            "can_manage_users": True,
            "can_manage_roles": True,
            "can_manage_system": True,
            "can_download": True,
            "max_concurrent_downloads": 0  # 0 = ilimitado
        },
        {
            "name": "admin",
            "description": "Administrador - gerencia usuários",
            "can_manage_users": True,
            "can_manage_roles": False,
            "can_manage_system": False,
            "can_download": True,
            "max_concurrent_downloads": 10
        },
        {
            "name": "user",
            "description": "Usuário padrão",
            "can_manage_users": False,
            "can_manage_roles": False,
            "can_manage_system": False,
            "can_download": True,
            "max_concurrent_downloads": 3
        }
    ]
    
    for role_data in default_roles:
        existing = db.query(Role).filter(Role.name == role_data["name"]).first()
        if not existing:
            role = Role(**role_data)
            db.add(role)
            print(f"   📋 Role criada: {role_data['name']}")
    
    db.commit()


def _create_master_user(db: Session):
    """Cria o usuário master inicial"""
    from models import User, Role
    from auth import get_password_hash
    
    # Verificar se já existe um master
    master_role = db.query(Role).filter(Role.name == "master").first()
    if not master_role:
        print("   ❌ Erro: Role 'master' não encontrada!")
        return
    
    existing_master = db.query(User).filter(User.role_id == master_role.id).first()
    if existing_master:
        print(f"   👤 Usuário Master existente: {existing_master.username}")
        return
    
    # Gerar senha se não configurada
    password = MASTER_PASSWORD
    if not password:
        password = secrets.token_urlsafe(12)
        print(f"\n   🔐 SENHA MASTER GERADA: {password}")
        print("   ⚠️  GUARDE ESTA SENHA! Ela não será mostrada novamente.\n")
    
    # Criar usuário master
    master_user = User(
        username=MASTER_USERNAME,
        email=MASTER_EMAIL,
        hashed_password=get_password_hash(password),
        is_active=True,
        is_admin=True,  # Manter compatibilidade
        role_id=master_role.id
    )
    
    db.add(master_user)
    db.commit()
    
    print(f"   👑 Usuário Master criado: {MASTER_USERNAME}")


def get_engine():
    """Retorna a engine do banco de dados"""
    return engine


def test_connection() -> bool:
    """
    Testa a conexão com o banco de dados.
    
    Returns:
        bool: True se a conexão foi bem-sucedida
    """
    try:
        with engine.connect() as conn:
            conn.execute("SELECT 1")
        return True
    except Exception as e:
        print(f"❌ Erro ao conectar ao banco de dados: {e}")
        return False