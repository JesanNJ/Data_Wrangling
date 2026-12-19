import os
import psycopg2
from azure.cosmos import CosmosClient, PartitionKey
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

load_dotenv()

app = FastAPI(title="Cloud Database Integration API", version="1.0.0")


class ItemPayload(BaseModel):
    id: str
    category: str
    name: str
    price: float


def get_cosmos_container():
    endpoint = os.getenv("COSMOS_ENDPOINT", "")
    key = os.getenv("COSMOS_KEY", "")
    if not endpoint or not key or "your-" in endpoint or "your_" in key:
        raise HTTPException(status_code=503, detail="Azure Cosmos DB is not configured in .env")
    client = CosmosClient(endpoint, credential=key)
    db = client.create_database_if_not_exists(id=os.getenv("COSMOS_DATABASE", "lab04_cosmos_db"))
    return db.create_container_if_not_exists(
        id=os.getenv("COSMOS_CONTAINER", "products"),
        partition_key=PartitionKey(path="/category"),
    )


@app.get("/health")
def health_check():
    status = {"api": "ok", "azure_pg": "unconfigured", "cosmos_db": "unconfigured"}
    pg_host = os.getenv("AZURE_PG_HOST", "")
    if pg_host and "your-" not in pg_host:
        try:
            conn = psycopg2.connect(
                host=pg_host,
                port=int(os.getenv("AZURE_PG_PORT", "5432")),
                dbname=os.getenv("AZURE_PG_DATABASE", "lab04_azure_pg"),
                user=os.getenv("AZURE_PG_USER", ""),
                password=os.getenv("AZURE_PG_PASSWORD", ""),
                sslmode=os.getenv("AZURE_PG_SSLMODE", "require"),
                connect_timeout=3,
            )
            conn.close()
            status["azure_pg"] = "connected"
        except Exception as exc:
            status["azure_pg"] = f"error: {exc}"

    cosmos_endpoint = os.getenv("COSMOS_ENDPOINT", "")
    if cosmos_endpoint and "your-" not in cosmos_endpoint:
        status["cosmos_db"] = "configured"
    return status


@app.post("/items")
def create_item(item: ItemPayload):
    container = get_cosmos_container()
    container.upsert_item(item.model_dump())
    return {"status": "upserted", "item": item}


@app.get("/items/{category}")
def list_items(category: str):
    container = get_cosmos_container()
    items = list(
        container.query_items(
            query="SELECT * FROM c WHERE c.category = @cat",
            parameters=[{"name": "@cat", "value": category}],
            enable_cross_partition_query=False,
        )
    )
    return {"category": category, "items": items}
