import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_owner_register_and_login(client: AsyncClient):
    # Register new owner
    reg_res = await client.post(
        "/api/auth/register",
        json={
            "name": "New Owner",
            "email": "newowner@example.com",
            "phone": "+919876543210",
            "password": "Password@123",
        },
    )
    assert reg_res.status_code == 201, reg_res.text
    data = reg_res.json()
    assert "access_token" in data
    assert data["user"]["role"] == "owner"
    assert data["user"]["email"] == "newowner@example.com"
    # Never return password_hash
    assert "password_hash" not in data["user"]

    # Login with valid credentials
    login_res = await client.post(
        "/api/auth/login",
        json={"email": "newowner@example.com", "password": "Password@123"},
    )
    assert login_res.status_code == 200
    assert "access_token" in login_res.json()

    # Login with invalid password
    bad_login = await client.post(
        "/api/auth/login",
        json={"email": "newowner@example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401
    assert "error" in bad_login.json()


@pytest.mark.asyncio
async def test_owner_invite_tenant_and_forced_password_change(
    owner_client: AsyncClient,
    client: AsyncClient,
):
    # Owner invites tenant
    invite_res = await owner_client.post(
        "/api/auth/invite-tenant",
        json={
            "name": "Invited Tenant",
            "email": "invited_tenant@example.com",
            "phone": "+919876543211",
            "emergency_contact": "+919876543299",
        },
    )
    assert invite_res.status_code == 200, invite_res.text
    invite_data = invite_res.json()
    assert "temporary_password" in invite_data
    temp_pwd = invite_data["temporary_password"]

    # Tenant logs in with temporary password
    login_res = await client.post(
        "/api/auth/login",
        json={"email": "invited_tenant@example.com", "password": temp_pwd},
    )
    assert login_res.status_code == 200
    token_data = login_res.json()
    assert token_data["user"]["must_change_password"] is True
    tenant_token = token_data["access_token"]

    # Change password
    headers = {"Authorization": f"Bearer {tenant_token}"}
    change_res = await client.post(
        "/api/auth/change-password",
        headers=headers,
        json={"old_password": temp_pwd, "new_password": "NewSecurePassword@123"},
    )
    assert change_res.status_code == 200

    # User profile should have must_change_password == False now
    me_res = await client.get("/api/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["must_change_password"] is False

    # Old password no longer works
    old_login = await client.post(
        "/api/auth/login",
        json={"email": "invited_tenant@example.com", "password": temp_pwd},
    )
    assert old_login.status_code == 401

    # New password works
    new_login = await client.post(
        "/api/auth/login",
        json={"email": "invited_tenant@example.com", "password": "NewSecurePassword@123"},
    )
    assert new_login.status_code == 200


@pytest.mark.asyncio
async def test_clerk_sync(client: AsyncClient):
    # 1. Sync new Clerk user
    clerk_res = await client.post(
        "/api/auth/clerk-sync",
        json={
            "clerk_id": "user_clerk_test_123",
            "email": "clerkuser@example.com",
            "name": "Clerk Owner",
            "phone": "+919876543220",
            "role": "owner",
        },
    )
    assert clerk_res.status_code == 200, clerk_res.text
    clerk_data = clerk_res.json()
    assert "access_token" in clerk_data
    assert clerk_data["user"]["email"] == "clerkuser@example.com"
    assert clerk_data["user"]["role"] == "owner"

    token = clerk_data["access_token"]
    me_res = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["name"] == "Clerk Owner"

    # 2. Re-sync same Clerk user returns valid token
    resync_res = await client.post(
        "/api/auth/clerk-sync",
        json={
            "clerk_id": "user_clerk_test_123",
            "email": "clerkuser@example.com",
            "name": "Clerk Owner",
        },
    )
    assert resync_res.status_code == 200
    assert resync_res.json()["user"]["id"] == clerk_data["user"]["id"]


@pytest.mark.asyncio
async def test_refresh_token_lifecycle(client: AsyncClient):
    # Register user and get tokens
    reg_res = await client.post(
        "/api/auth/register",
        json={
            "name": "Refresh Tester",
            "email": "refreshtester@example.com",
            "phone": "+919876543299",
            "password": "Password@123",
            "role": "customer",
        },
    )
    assert reg_res.status_code == 201
    reg_data = reg_res.json()
    assert "access_token" in reg_data
    assert "refresh_token" in reg_data
    refresh_token = reg_data["refresh_token"]

    # Exchange refresh token for fresh tokens
    refresh_res = await client.post(
        "/api/auth/refresh",
        json={"refresh_token": refresh_token},
    )
    assert refresh_res.status_code == 200, refresh_res.text
    refreshed_data = refresh_res.json()
    assert "access_token" in refreshed_data
    assert "refresh_token" in refreshed_data
    assert refreshed_data["user"]["email"] == "refreshtester@example.com"

    # Verify new access token works with protected endpoint
    new_access_token = refreshed_data["access_token"]
    me_res = await client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {new_access_token}"},
    )
    assert me_res.status_code == 200

    # Test with invalid refresh token fails
    bad_res = await client.post(
        "/api/auth/refresh",
        json={"refresh_token": "invalid_fake_token"},
    )
    assert bad_res.status_code == 401


@pytest.mark.asyncio
async def test_customer_account_recreation(owner_client: AsyncClient, client: AsyncClient):
    # 1. Owner invites a customer
    invite_res = await owner_client.post(
        "/api/auth/invite-customer",
        json={
            "name": "Original Resident",
            "email": "recreate_test@example.com",
            "phone": "+919876543999",
            "emergency_contact": "+919876543998",
        },
    )
    assert invite_res.status_code == 200
    tenant_id = invite_res.json()["id"]

    # 2. Customer signs up via /register to recreate/set up their account with a chosen password
    recreate_res = await client.post(
        "/api/auth/register",
        json={
            "name": "Updated Resident Name",
            "email": "recreate_test@example.com",
            "phone": "+919876543999",
            "password": "CustomerNewPass@123",
            "role": "customer",
        },
    )
    assert recreate_res.status_code == 201, recreate_res.text
    recreate_data = recreate_res.json()
    assert recreate_data["user"]["email"] == "recreate_test@example.com"
    assert recreate_data["user"]["name"] == "Updated Resident Name"
    assert recreate_data["user"]["must_change_password"] is False

    # 3. Customer can now directly login with the newly recreated password
    login_res = await client.post(
        "/api/auth/login",
        json={"email": "recreate_test@example.com", "password": "CustomerNewPass@123"},
    )
    assert login_res.status_code == 200
    assert "access_token" in login_res.json()

    # 4. Owner can also re-invite / recreate credentials with new temp password without 409 error
    reinvite_res = await owner_client.post(
        "/api/auth/invite-customer",
        json={
            "name": "Updated Resident Name",
            "email": "recreate_test@example.com",
            "phone": "+919876543999",
        },
    )
    assert reinvite_res.status_code == 200
    assert "temporary_password" in reinvite_res.json()


@pytest.mark.asyncio
async def test_warden_account_creation_flows(
    owner_client: AsyncClient,
    client: AsyncClient,
):
    # 1. Owner creates a new Warden staff account via /api/auth/create-warden
    create_res = await owner_client.post(
        "/api/auth/create-warden",
        json={
            "name": "Head Warden Ramesh",
            "email": "ramesh.warden@example.com",
            "phone": "+919123456780",
            "password": "WardenSecret@123",
        },
    )
    assert create_res.status_code == 200, create_res.text
    warden_data = create_res.json()
    assert warden_data["role"] == "warden"
    assert warden_data["email"] == "ramesh.warden@example.com"
    assert warden_data["password"] == "WardenSecret@123"

    # 2. Warden logs in with created credentials
    warden_login = await client.post(
        "/api/auth/login",
        json={"email": "ramesh.warden@example.com", "password": "WardenSecret@123"},
    )
    assert warden_login.status_code == 200
    assert warden_login.json()["user"]["role"] == "warden"

    # 3. Owner can recreate/update warden credentials without 409
    recreate_warden = await owner_client.post(
        "/api/auth/create-warden",
        json={
            "name": "Head Warden Ramesh Updated",
            "email": "ramesh.warden@example.com",
            "phone": "+919123456780",
            "password": "WardenNewPass@456",
        },
    )
    assert recreate_warden.status_code == 200
    assert recreate_warden.json()["password"] == "WardenNewPass@456"

    # 4. Warden self-registers directly via public /register
    public_warden_res = await client.post(
        "/api/auth/register",
        json={
            "name": "Direct Warden Priya",
            "email": "priya.warden@example.com",
            "phone": "+919123456781",
            "password": "PriyaWarden@789",
            "role": "warden",
        },
    )
    assert public_warden_res.status_code == 201, public_warden_res.text
    public_warden_data = public_warden_res.json()
    assert public_warden_data["user"]["role"] == "warden"
    assert "access_token" in public_warden_data



