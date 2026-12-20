
from azure.cosmos import CosmosClient, PartitionKey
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

    # Connect to Azure
    client = CosmosClient(endpoint, credential=key)

    print("Azure Cosmos DB connected successfully!")

    # Create database
    database = client.create_database_if_not_exists(
        id="waste_management"
    )

    print("Database created successfully!")

    # Create container with 400 RU/s
    container = database.create_container_if_not_exists(
        id="waste_records",
        partition_key=PartitionKey(path="/id"),
        offer_throughput=400
    )

    print("Container created successfully!")

    # Original sample records
    records = [
        {
            "id": "101",
            "location": "Coimbatore",
            "type": "Plastic",
            "weight": 120,
            "status": "Collected"
        },
        {
            "id": "102",
            "location": "Tiruppur",
            "type": "Organic",
            "weight": 250,
            "status": "Pending"
        },
        {
            "id": "103",
            "location": "Avinashi",
            "type": "E-waste",
            "weight": 45,
            "status": "Recycled"
        },
        {
            "id": "104",
            "location": "Udumalpet",
            "type": "Paper",
            "weight": 85,
            "status": "Recycled"
        },
        {
            "id": "105",
            "location": "Pollachi",
            "type": "Metal",
            "weight": 150,
            "status": "Collected"
        }
    ]

    # Check existing records
    existing = list(container.query_items(
        query="SELECT VALUE COUNT(1) FROM c",
        enable_cross_partition_query=True
    ))[0]

    # Insert only if container is empty
    if existing == 0:

        for record in records:
            container.create_item(body=record)

        print("Five sample records inserted successfully!")

    else:
        print("Existing records retained.")

    # Display stored records
    print("\nWASTE RECORDS")
    print("-" * 60)

    items = list(container.read_all_items())

    for item in items:

        print(
            item["id"],
            item["location"],
            item["type"],
            item["weight"],
            item["status"]
        )

    print("-" * 60)
    print("Total records:", len(items))

except Exception as error:
    print("Azure database error:", type(error).__name__)
    print("Status code:", getattr(error, "status_code", "N/A"))
