from typing import AsyncGenerator
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from mongomock_motor import AsyncMongoMockClient
import mongomock
from pymongo.operations import IndexModel
from beanie import init_beanie

from app.core.config import settings
from app.core.database import DatabaseManager
from app.core.security import create_access_token, get_password_hash
from app.main import create_app
from app.models import ALL_DOCUMENT_MODELS
from app.models.bed import Bed
from app.models.invoice import RentInvoice
from app.models.payment import Payment
from app.models.property import Property
from app.models.room import Room
from app.models.tenancy import Tenancy
from app.models.user import User

# Patch mongomock.Collection.create_indexes to properly forward partialFilterExpression
_orig_create_indexes = mongomock.Collection.create_indexes


def _patched_create_indexes(self, indexes, session=None):
    for index in indexes:
        if not isinstance(index, IndexModel):
            raise TypeError("%s is not an instance of pymongo.operations.IndexModel" % index)
    return [
        self.create_index(
            index.document["key"].items(),
            session=session,
            expireAfterSeconds=index.document.get("expireAfterSeconds"),
            unique=index.document.get("unique", False),
            sparse=index.document.get("sparse", False),
            name=index.document.get("name"),
            partialFilterExpression=index.document.get("partialFilterExpression"),
        )
        for index in indexes
    ]


mongomock.Collection.create_indexes = _patched_create_indexes


@pytest_asyncio.fixture(autouse=True)
async def init_test_db(monkeypatch):
    mock_client = AsyncMongoMockClient()
    mock_db = mock_client[settings.DATABASE_NAME]
    DatabaseManager.client = mock_client
    await init_beanie(database=mock_db, document_models=ALL_DOCUMENT_MODELS)

    # Ensure tests are completely isolated and never connect to or touch live MongoDB Atlas
    async def noop_connect(*args, **kwargs):
        pass

    async def noop_close(*args, **kwargs):
        pass

    monkeypatch.setattr(DatabaseManager, "connect_and_init", noop_connect)
    monkeypatch.setattr(DatabaseManager, "close_connection", noop_close)

    yield
    # Cleanup after test
    await User.find_all().delete()
    await Property.find_all().delete()
    await Room.find_all().delete()
    await Bed.find_all().delete()
    await Tenancy.find_all().delete()
    await RentInvoice.find_all().delete()
    await Payment.find_all().delete()


@pytest.fixture
def app():
    settings.ENABLE_SCHEDULER = False
    return create_app()


@pytest_asyncio.fixture
async def client(app) -> AsyncGenerator[AsyncClient, None]:
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as ac:
        yield ac


@pytest_asyncio.fixture
async def owner_user() -> User:
    user = User(
        name="Test Owner",
        email="testowner@example.com",
        phone="+919800000001",
        password_hash=get_password_hash("Password@123"),
        role="owner",
        must_change_password=False,
    )
    await user.insert()
    return user


@pytest.fixture
def owner_token(owner_user: User) -> str:
    return create_access_token(subject=str(owner_user.id), role="owner")


@pytest_asyncio.fixture
async def owner_client(app, owner_token: str) -> AsyncGenerator[AsyncClient, None]:
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"Authorization": f"Bearer {owner_token}"},
    ) as ac:
        yield ac


@pytest_asyncio.fixture
async def staff_user(owner_user: User) -> User:
    staff = User(
        name="Test Staff",
        email="teststaff@example.com",
        phone="+919800000002",
        password_hash=get_password_hash("Password@123"),
        role="staff",
        must_change_password=False,
        owner_id=owner_user.id,
    )
    await staff.insert()
    return staff


@pytest.fixture
def staff_token(staff_user: User) -> str:
    return create_access_token(subject=str(staff_user.id), role="staff")


@pytest_asyncio.fixture
async def staff_client(app, staff_token: str) -> AsyncGenerator[AsyncClient, None]:
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"Authorization": f"Bearer {staff_token}"},
    ) as ac:
        yield ac


@pytest_asyncio.fixture
async def tenant_a(owner_user: User) -> User:
    user = User(
        name="Tenant A",
        email="tenant_a@example.com",
        phone="+919800000003",
        password_hash=get_password_hash("Password@123"),
        role="tenant",
        must_change_password=False,
        owner_id=owner_user.id,
    )
    await user.insert()
    return user


@pytest.fixture
def tenant_a_token(tenant_a: User) -> str:
    return create_access_token(subject=str(tenant_a.id), role="tenant")


@pytest_asyncio.fixture
async def tenant_a_client(app, tenant_a_token: str) -> AsyncGenerator[AsyncClient, None]:
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"Authorization": f"Bearer {tenant_a_token}"},
    ) as ac:
        yield ac


@pytest_asyncio.fixture
async def tenant_b(owner_user: User) -> User:
    user = User(
        name="Tenant B",
        email="tenant_b@example.com",
        phone="+919800000004",
        password_hash=get_password_hash("Password@123"),
        role="tenant",
        must_change_password=False,
        owner_id=owner_user.id,
    )
    await user.insert()
    return user


@pytest.fixture
def tenant_b_token(tenant_b: User) -> str:
    return create_access_token(subject=str(tenant_b.id), role="tenant")


@pytest_asyncio.fixture
async def tenant_b_client(app, tenant_b_token: str) -> AsyncGenerator[AsyncClient, None]:
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"Authorization": f"Bearer {tenant_b_token}"},
    ) as ac:
        yield ac
