from pathlib import Path

from django.core.management.base import BaseCommand

from graphql_api.schema import schema

SCHEMA_FILE = Path(__file__).resolve().parents[2] / "schema.graphql"


class Command(BaseCommand):
    help = "Write the GraphQL schema to graphql_api/schema.graphql (clients and reviewers read it there)."

    def handle(self, *args, **options):
        SCHEMA_FILE.write_text(schema.as_str() + "\n", encoding="utf-8", newline="\n")
        self.stdout.write(f"Wrote {SCHEMA_FILE}")
