
from azure.cosmos import CosmosClient
from dotenv import load_dotenv
from pathlib import Path
import os

# Load Azure credentials
load_dotenv(Path(__file__).resolve().parent / ".env")

endpoint = os.getenv("AZURE_ENDPOINT")
key = os.getenv("AZURE_KEY")

if not endpoint or not key:
    print("Missing Azure credentials!")
    raise SystemExit(1)

try:
    print("Connecting to Azure Cosmos DB...")

    # Connect Python with Azure
    client = CosmosClient(endpoint, credential=key)

    # Verify the connection
    databases = list(client.list_databases())

    print("Azure Cosmos DB connected successfully!")
    print("Cloud database is ready!")
    print("Existing databases:", len(databases))

except Exception as error:
    print("Connection failed:", type(error).__name__)
