from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    transducerlab_env: str = "development"
    database_url: str | None = None
    api_title: str = "TransducerLab Catalog API"


settings = Settings()
