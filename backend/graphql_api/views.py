from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
from strawberry.django.views import GraphQLView

from .schema import schema

# CSRF protects state-changing requests made with the visitor's cookies. This
# endpoint is read-only (no mutations) and never reads the session, so there
# is nothing to protect, and server-side and mobile clients can POST queries
# without a CSRF token. GraphiQL is only served in development.
graphql_view = csrf_exempt(GraphQLView.as_view(schema=schema, graphql_ide="graphiql" if settings.DEBUG else None))
