import json
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch

from botocore.exceptions import ClientError
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import mail
from django.db import connection, connections
from django.test import Client, TestCase, TransactionTestCase
from sesame.utils import get_query_string

from .models import ApiToken


class SessionApiTest(TestCase):
    def setUp(self):
        user_model = get_user_model()
        self.user = user_model.objects.create_user(
            email="session-user@example.com",
            handle="session_user",
            password="test-pass-123",
        )

    def test_me_returns_anonymous_session_and_sets_csrf_cookie(self):
        response = self.client.get("/auth/me")
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["is_authenticated"], False)
        self.assertEqual(payload["current_user_handle"], "")
        self.assertIsNone(payload["user_id"])
        self.assertIn("csrftoken", response.cookies)

    def test_me_returns_authenticated_session(self):
        self.client.force_login(self.user)
        response = self.client.get("/auth/me")
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["is_authenticated"], True)
        self.assertEqual(payload["current_user_handle"], self.user.handle)
        self.assertEqual(payload["user_id"], self.user.id)

    def test_authenticated_session_expires_after_10_years(self):
        response = self.client.get(f"/auth/magic-link{get_query_string(self.user)}")
        self.assertEqual(response.status_code, 302)

        session_cookie = response.cookies[settings.SESSION_COOKIE_NAME]
        self.assertEqual(int(session_cookie["max-age"]), 60 * 60 * 24 * 365 * 10)

    def test_me_treats_legacy_pro_account_without_status_as_paid(self):
        self.user.subscription_tier = "pro_30"
        self.user.subscription_status = ""
        self.user.save(update_fields=["subscription_tier", "subscription_status"])

        self.client.force_login(self.user)
        response = self.client.get("/auth/me")
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["subscription_tier"], "pro_30")
        self.assertEqual(payload["project_limit"], 30)

    def test_logout_clears_session(self):
        self.client.force_login(self.user)
        logout_response = self.client.post("/auth/logout")
        self.assertEqual(logout_response.status_code, 200)
        self.assertEqual(logout_response.json()["ok"], True)

        me_response = self.client.get("/auth/me")
        self.assertEqual(me_response.status_code, 200)
        self.assertEqual(me_response.json()["is_authenticated"], False)

    def test_logout_requires_post(self):
        self.client.force_login(self.user)
        response = self.client.get("/auth/logout")
        self.assertEqual(response.status_code, 405)


class AuthEntryApiTest(TestCase):
    def setUp(self):
        user_model = get_user_model()
        self.user = user_model.objects.create_user(
            email="existing-user@example.com",
            handle="existing_user",
            password="test-pass-123",
        )

    def test_sign_up_sends_magic_link(self):
        response = self.client.post(
            "/auth/sign-up",
            data=json.dumps(
                {
                    "email": "new-user@example.com",
                    "handle": "new_user",
                    "display_name": "New User",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["detail"], "Sign-up link sent. Check your email.")
        self.assertTrue(
            get_user_model().objects.filter(email__iexact="new-user@example.com").exists()
        )
        user = get_user_model().objects.get(email__iexact="new-user@example.com")
        self.assertFalse(ApiToken.objects.filter(user=user).exists())

        me_response = self.client.get("/auth/me")
        self.assertEqual(me_response.status_code, 200)
        self.assertFalse(me_response.json()["is_authenticated"])

    @patch("accounts.views.send_mail")
    def test_sign_up_notifies_admins(self, mock_send_mail):
        with self.settings(ADMINS=[("Admin", "admin@featurerequest.test")]):
            response = self.client.post(
                "/auth/sign-up",
                data=json.dumps(
                    {
                        "email": "admin-notify-user@example.com",
                        "handle": "admin_notify_user",
                    }
                ),
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(mock_send_mail.call_count, 2)
        admin_call = next(
            call
            for call in mock_send_mail.call_args_list
            if call.args[3] == ["admin@featurerequest.test"]
        )
        self.assertEqual(admin_call.args[3], ["admin@featurerequest.test"])

    def test_sign_up_rejects_invalid_or_duplicate_data(self):
        duplicate_email = self.client.post(
            "/auth/sign-up",
            data=json.dumps(
                {
                    "email": self.user.email,
                    "handle": "another_handle",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(duplicate_email.status_code, 400)

        invalid_handle = self.client.post(
            "/auth/sign-up",
            data=json.dumps(
                {
                    "email": "fresh@example.com",
                    "handle": "Invalid-Handle",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(invalid_handle.status_code, 400)

    def test_sign_up_rejects_reserved_handles(self):
        reserved_handles = [
            "messages",
            "settings",
            settings.ADMIN_URL.strip("/").split("/", 1)[0],
        ]

        for index, handle in enumerate(reserved_handles):
            response = self.client.post(
                "/auth/sign-up",
                data=json.dumps(
                    {
                        "email": f"reserved-{index}@example.com",
                        "handle": handle,
                    }
                ),
                content_type="application/json",
            )
            self.assertEqual(response.status_code, 400)
            self.assertIn("reserved", response.json().get("detail", "").lower())

    def _request_sign_in(self, identity, *, path="/auth/sign-in"):
        return self.client.post(
            path,
            data={"email_or_handle": identity},
            content_type="application/json",
        )

    def test_sign_in_by_email_or_handle_only_sends_a_link(self):
        for identity in (self.user.email, self.user.handle.upper()):
            with self.subTest(identity=identity):
                mail.outbox.clear()
                response = self._request_sign_in(identity)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json(), {"detail": "Sign-in link sent. Check your email."})
                self.assertNotIn(settings.SESSION_COOKIE_NAME, response.cookies)
                self.assertFalse(self.client.get("/auth/me").json()["is_authenticated"])
                self.assertEqual(len(mail.outbox), 1)
                self.assertEqual(mail.outbox[0].to, [self.user.email])
                self.assertTrue("/auth/magic-link?" in mail.outbox[0].body)

    def test_handle_sign_in_link_authenticates_once_and_preserves_next(self):
        self._request_sign_in(self.user.handle, path="/auth/sign-in?next=/messages/")
        self.assertEqual(len(mail.outbox), 1)
        link = next(line for line in mail.outbox[0].body.splitlines() if "/auth/magic-link?" in line)
        self.assertRedirects(self.client.get(link), "/messages/", fetch_redirect_response=False)
        self.assertEqual(self.client.get("/auth/me").json()["user_id"], self.user.pk)

        self.client.logout()
        self.assertEqual(self.client.get(link).status_code, 403)
        self.assertFalse(self.client.get("/auth/me").json()["is_authenticated"])

    @patch("accounts.views.send_mail")
    def test_handle_sign_in_does_not_authenticate_on_delivery_failure(self, mock_send_mail):
        mock_send_mail.side_effect = ClientError({"Error": {"Code": "MessageRejected"}}, "SendEmail")
        response = self._request_sign_in(self.user.handle)
        self.assertEqual(response.status_code, 502)
        self.assertFalse(self.client.get("/auth/me").json()["is_authenticated"])

    @patch("accounts.views.send_mail")
    def test_sign_in_magic_link_uses_feature_request_sender(self, mock_send_mail):
        response = self._request_sign_in(self.user.email)

        self.assertEqual(response.status_code, 200)
        mock_send_mail.assert_called_once()
        self.assertEqual(mock_send_mail.call_args.args[2], settings.DEFAULT_FROM_EMAIL)
        self.assertEqual(
            mock_send_mail.call_args.args[2],
            "FeatureRequest <hi@featurerequest.io>",
        )

    def test_sign_in_returns_404_for_unknown_account(self):
        response = self._request_sign_in("missing_user")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(len(mail.outbox), 0)

    def test_inactive_account_cannot_request_a_sign_in_link(self):
        self.user.is_active = False
        self.user.save(update_fields=["is_active"])
        for identity in (self.user.email, self.user.handle):
            with self.subTest(identity=identity):
                response = self._request_sign_in(identity)
                self.assertEqual(response.status_code, 404)
                self.assertEqual(len(mail.outbox), 0)
                self.assertFalse(self.client.get("/auth/me").json()["is_authenticated"])

    def test_create_user_rejects_reserved_handle(self):
        with self.assertRaises(ValueError):
            get_user_model().objects.create_user(
                email="reserved-manager@example.com",
                handle="messages",
            )


class AgentTokenApiTest(TestCase):
    def setUp(self):
        user_model = get_user_model()
        self.user = user_model.objects.create_user(
            email="agent-user@example.com",
            handle="agent_user",
            password="test-pass-123",
        )

    def test_agent_token_endpoints_require_authentication(self):
        self.assertEqual(self.client.get("/api/auth/agent-token").status_code, 401)
        self.assertEqual(self.client.generic("POST", "/api/auth/agent-token/connect").status_code, 401)
        self.assertEqual(self.client.generic("POST", "/api/auth/agent-token/refresh").status_code, 401)

    def test_status_is_read_only_and_signals_missing_token(self):
        self.client.force_login(self.user)
        response = self.client.get("/api/auth/agent-token")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["exists"])
        self.assertFalse(ApiToken.objects.exists())
        self.assertIn("no-store", response["Cache-Control"])
        self.assertEqual(self.client.generic("POST", "/api/auth/agent-token/refresh").status_code, 404)
        self.assertFalse(ApiToken.objects.exists())

    def test_connect_creates_read_only_token_once_without_putting_it_in_prompt(self):
        self.client.force_login(self.user)
        response = self.client.generic("POST", "/api/auth/agent-token/connect")
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response["Cache-Control"])
        payload = response.json()
        self.assertTrue(payload["created"])
        self.assertFalse(payload["can_write"])
        self.assertTrue(payload["token"].startswith("fr_"))
        self.assertFalse(payload["token"] in payload["prompt"])
        self.assertIn("read-only portfolio triage", payload["prompt"])
        self.assertIn("Authorization: Bearer <API token>", payload["prompt"])
        self.assertIn("GET /api/projects", payload["prompt"])
        self.assertIn("/.agents/skills/feature-request/SKILL.md", payload["prompt"])

        status = self.client.get("/api/auth/agent-token").json()
        self.assertTrue(status["exists"])
        self.assertFalse(status["can_write"])
        self.assertNotIn("token", status)
        self.assertEqual(self.client.generic("POST", "/api/auth/agent-token/connect").status_code, 409)
        self.assertEqual(ApiToken.objects.count(), 1)
        self.assertFalse(ApiToken.resolve_active(payload["token"]).can_write)
        self.client.logout()
        read_only = {"HTTP_AUTHORIZATION": f"Bearer {payload['token']}"}
        self.assertEqual(self.client.get("/api/projects", **read_only).status_code, 200)
        self.assertEqual(self.client.post("/api/projects", **read_only).status_code, 403)

    def test_agent_token_rotation_preserves_permissions_and_rejects_stale_actions(self):
        self.client.force_login(self.user)
        first = self.client.generic("POST", "/api/auth/agent-token/connect").json()
        rotated = self.client.generic("POST", "/api/auth/agent-token/refresh").json()
        self.assertEqual(rotated["id"], first["id"])
        self.assertFalse(rotated["created"])
        self.assertFalse(rotated["can_write"])
        self.assertIsNone(ApiToken.resolve_active(first["token"]))
        self.assertFalse(rotated["token"] in rotated["prompt"])
        stale = self.client.post(
            "/api/auth/agent-token/refresh",
            {"can_write": True, "expected_prefix": first["token_prefix"]},
            content_type="application/json",
        )
        self.assertEqual(stale.status_code, 409)
        path = f"/api/auth/tokens/{first['id']}"
        self.assertEqual(self.client.delete(f"{path}?expected_prefix={first['token_prefix']}").status_code, 409)
        self.assertFalse(ApiToken.resolve_active(rotated["token"]).can_write)
        changed = self.client.post(
            "/api/auth/agent-token/refresh",
            {"can_write": True, "expected_prefix": rotated["token_prefix"]},
            content_type="application/json",
        ).json()
        self.assertTrue(changed["can_write"])
        self.assertIsNone(ApiToken.resolve_active(rotated["token"]))
        self.assertEqual(self.client.delete(f"{path}?expected_prefix={changed['token_prefix']}").status_code, 204)
        self.assertIsNone(ApiToken.resolve_active(changed["token"]))
        self.assertFalse(self.client.get("/api/auth/agent-token").json()["exists"])

    def test_agent_status_never_upgrades_or_revokes_existing_keys(self):
        self.client.force_login(self.user)
        _, old = ApiToken.issue(self.user, is_agent=True, can_write=True)
        _, current = ApiToken.issue(self.user, is_agent=True, can_write=False)
        self.assertFalse(self.client.get("/api/auth/agent-token").json()["can_write"])
        self.assertIsNotNone(ApiToken.resolve_active(old))
        self.assertFalse(ApiToken.resolve_active(current).can_write)

    def test_bearer_token_cannot_manage_credentials(self):
        token, secret = ApiToken.issue(self.user, is_agent=True, can_write=True)
        headers = {"HTTP_AUTHORIZATION": f"Bearer {secret}"}
        for path in ("/api/auth/agent-token/connect", "/api/auth/agent-token/refresh", "/api/auth/tokens"):
            response = self.client.post(path, {}, content_type="application/json", **headers)
            self.assertEqual(response.status_code, 403)
        self.assertEqual(self.client.delete(f"/api/auth/tokens/{token.id}", **headers).status_code, 403)
        self.assertIsNotNone(ApiToken.resolve_active(secret))
        self.assertEqual(ApiToken.objects.count(), 1)

    def test_bearer_writes_never_fall_back_to_session_permissions(self):
        self.client.force_login(self.user)
        token, secret = ApiToken.issue(self.user)
        self.assertFalse(token.can_write)
        response = self.client.post(
            "/api/projects", {"name": "Mixed credentials"}, content_type="application/json",
            HTTP_AUTHORIZATION=f"Bearer {secret}",
        )
        self.assertEqual(response.status_code, 403)

    def test_drafts_cannot_be_sent_after_switching_accounts(self):
        self.client.force_login(self.user)
        for path in ("/api/owners/recipient/messages", "/api/issues/42/comments"):
            with self.subTest(path=path):
                response = self.client.post(
                    path, {"body": "Draft"}, content_type="application/json",
                    HTTP_X_FEATUREREQUEST_ACTOR=str(self.user.pk + 1),
                )
                self.assertEqual(response.status_code, 409)

    def test_web_token_changes_require_csrf_and_matching_actor(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.user)
        path = "/api/auth/agent-token/connect"
        self.assertEqual(client.post(path).status_code, 403)
        csrf = client.get("/auth/me").cookies["csrftoken"].value
        headers = {"HTTP_X_CSRFTOKEN": csrf, "HTTP_X_FEATUREREQUEST_ACTOR": str(self.user.pk + 1)}
        self.assertEqual(client.post(path, **headers).status_code, 409)
        self.assertFalse(ApiToken.objects.exists())
        headers["HTTP_X_FEATUREREQUEST_ACTOR"] = str(self.user.pk)
        result = client.post(path, {"can_write": True}, content_type="application/json", **headers)
        self.assertEqual(result.status_code, 200)
        self.assertTrue(result.json()["can_write"])
        self.assertEqual(client.post("/api/auth/agent-token/refresh").status_code, 403)
        self.assertEqual(client.delete(f"/api/auth/tokens/{result.json()['id']}").status_code, 403)
        ordinary = client.post("/api/auth/tokens", {}, content_type="application/json", **headers)
        self.assertEqual(ordinary.status_code, 201)
        self.assertIn("no-store", ordinary["Cache-Control"])
        self.assertFalse(ordinary.json()["can_write"])


@skipUnless(connection.vendor == "postgresql", "Row-lock concurrency requires PostgreSQL.")
class AgentTokenConcurrencyTest(TransactionTestCase):
    def test_two_tabs_can_create_only_one_agent_token(self):
        user = get_user_model().objects.create_user(email="agent-race@example.com", handle="agent_race")
        clients = [Client(), Client()]
        for client in clients:
            client.force_login(user)
        ready = Barrier(2)

        def connect(client):
            try:
                ready.wait(timeout=10)
                return client.generic("POST", "/api/auth/agent-token/connect").status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = list(pool.map(connect, clients))
        self.assertCountEqual(statuses, [200, 409])
        self.assertEqual(ApiToken.objects.filter(user=user, is_agent=True).count(), 1)


class SkillCatalogApiTest(TestCase):
    def test_feature_request_skill_catalog_is_served(self):
        response = self.client.get("/.agents/skills/feature-request/SKILL.md")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "text/markdown; charset=utf-8")
        self.assertIn(b"Skills (Agent Task Catalog)", response.content)
        self.assertIn(b"project-triage", response.content)
        self.assertIn(b"GET /api/projects/{owner_handle}/{project_slug}/issues", response.content)
        self.assertIn(b"Do not mark an issue `done` automatically", response.content)

    def test_legacy_root_skill_catalog_is_served(self):
        response = self.client.get("/SKILL.md")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "text/markdown; charset=utf-8")
        self.assertIn(b"Skills (Agent Task Catalog)", response.content)
