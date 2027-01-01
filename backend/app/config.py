import os
from functools import lru_cache
from typing import Literal
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    dev_mode: bool = True

    database_url: str = "postgresql+psycopg2://coursebase:coursebase@localhost:5432/coursebase"

    jwt_secret: str = "change-this-to-a-long-random-string"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480

    frontend_url: str = "http://localhost:5173"
    frontend_base_url: str = ""
    allowed_origins: str = "http://localhost:5173"

    polar_access_token: str = Field(default="", repr=False)
    polar_product_id: str = ""
    polar_webhook_secret: str = Field(default="", repr=False)
    polar_server: Literal["sandbox", "production"] = "sandbox"

    storage_provider: str = "local"  # local | supabase | s3
    storage_bucket: str = "documents"
    s3_endpoint_url: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_region: str = "us-east-1"
    signed_url_expiry_seconds: int = 900

    mpesa_consumer_key: str = ""
    mpesa_consumer_secret: str = ""
    mpesa_shortcode: str = ""
    mpesa_passkey: str = ""
    mpesa_callback_url: str = ""

    paypal_client_id: str = ""
    paypal_client_secret: str = ""
    paypal_env: str = "sandbox"

    card_processor_secret_key: str = ""
    card_processor_webhook_secret: str = ""

    email_provider: str = "console"  # console | sendgrid | smtp
    email_from: str = "no-reply@coursebase.example"
    sendgrid_api_key: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""

    access_token_expiry_hours: int = 24
    access_token_download_limit: int = 5
    recovery_token_expiry_minutes: int = 30

    @property
    def allowed_origins_list(self) -> list[str]:
        origins = [o.strip()
                   for o in self.allowed_origins.split(",") if o.strip()]
        localhost_frontend = "http://localhost:5173"
        loopback_frontend = "http://127.0.0.1:5173"
        if localhost_frontend in origins and loopback_frontend not in origins:
            origins.append(loopback_frontend)
        return origins

    @property
    def is_production(self) -> bool:
        return (
            self.environment.casefold() in {"production", "prod"}
            or os.environ.get("RENDER", "").casefold() == "true"
        )

    @property
    def payments_are_mocked(self) -> bool:
        # Payments run in mock mode whenever DEV_MODE is on, OR whenever a
        # hosted production runtime must always use a real provider.
        return self.dev_mode and not self.is_production


@lru_cache
def get_settings() -> Settings:
    return Settings()
