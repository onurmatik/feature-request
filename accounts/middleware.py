from django.http import JsonResponse
from django.utils.cache import add_never_cache_headers

from .models import ApiToken


class BearerTokenAuthMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith("/api/"):
            blocked_response = self._attach_user_from_bearer_token(request)
            if blocked_response is not None:
                return blocked_response
            # A different tab may have switched accounts since this form was rendered.
            expected_actor = request.headers.get("X-FeatureRequest-Actor")
            if expected_actor and expected_actor != str(request.user.pk or "guest"):
                return JsonResponse(
                    {"detail": "Your account changed. Reload the page before continuing."},
                    status=409,
                )
        response = self.get_response(request)
        if request.path.startswith("/api/auth/"):
            add_never_cache_headers(response)
        return response

    def _attach_user_from_bearer_token(self, request):
        authorization = str(request.META.get("HTTP_AUTHORIZATION", "")).strip()
        if not authorization:
            return

        scheme, _, raw_token = authorization.partition(" ")
        if scheme.lower() != "bearer":
            return

        write_request = request.method not in {"GET", "HEAD", "OPTIONS", "TRACE"}
        if request.user.is_authenticated:
            if write_request:
                return JsonResponse(
                    {"detail": "Use either a session or a bearer token for writes."},
                    status=403,
                )
            return

        api_token = ApiToken.resolve_active(raw_token)
        if api_token is None:
            return

        request.user = api_token.user
        request.auth = api_token
        request.api_token = api_token
        api_token.mark_used()
        if write_request and not api_token.can_write:
            return JsonResponse(
                {"detail": "This token is read-only and cannot perform write actions."},
                status=403,
            )
