
# ==========================================
# SMART WASTE MANAGEMENT SYSTEM
# Microsoft Azure Cosmos DB
# ==========================================

from azure.cosmos import CosmosClient, exceptions
from dotenv import load_dotenv
from pathlib import Path
from datetime import datetime
from collections import defaultdict

import os
import math
import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt


# ==========================================
# AZURE CONNECTION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")

endpoint = os.getenv("AZURE_ENDPOINT")
key = os.getenv("AZURE_KEY")

if not endpoint or not key:
    print("Missing Azure credentials!")
    raise SystemExit(1)

try:
    client = CosmosClient(endpoint, credential=key)

    database = client.get_database_client(
        "waste_management"
    )

    container = database.get_container_client(
        "waste_records"
    )

    container.read()

    print("Azure Cosmos DB connected successfully!")

except Exception as error:
    print("Connection failed:", type(error).__name__)
    raise SystemExit(1)


# ==========================================
# GET ALL RECORDS
# ==========================================

def get_records():

    records = list(container.read_all_items())

    return sorted(records, key=lambda x: int(x["id"]))


# ==========================================
# 1. ADD WASTE RECORD
# ==========================================

def add_record():

    record_id = int(input("Enter waste ID: "))
    location = input("Enter location: ").strip().title()
    waste_type = input("Enter waste type: ").strip().title()
    weight = float(input("Enter weight (kg): "))

    if record_id <= 0:
        print("Invalid waste ID!")
        return

    if not location or not waste_type:
        print("Location and type cannot be empty!")
        return

    if not math.isfinite(weight) or weight <= 0:
        print("Invalid weight!")
        return

    record = {
        "id": str(record_id),
        "location": location,
        "type": waste_type,
        "weight": weight,
        "status": "Pending"
    }

    try:
        container.create_item(body=record)

        print("Record added to Azure successfully!")

    except exceptions.CosmosResourceExistsError:
        print("Waste ID already exists!")


# ==========================================
# 2. DISPLAY ALL RECORDS
# ==========================================

def display_records(records=None):

    if records is None:
        records = get_records()

    if not records:
        print("No records found!")
        return

    print("-" * 75)

    print(
        f"{'ID':<8}{'Location':<20}"
        f"{'Type':<15}{'Weight(kg)':<15}"
        f"{'Status':<15}"
    )

    print("-" * 75)

    for record in records:

        print(
            f"{record['id']:<8}"
            f"{record['location']:<20}"
            f"{record['type']:<15}"
            f"{record['weight']:<15.2f}"
            f"{record['status']:<15}"
        )

    print("-" * 75)


# ==========================================
# 3. SEARCH RECORDS
# ==========================================

def search_records():

    keyword = input(
        "Enter location or waste type: "
    ).strip().lower()

    query = """
        SELECT * FROM c
        WHERE CONTAINS(LOWER(c.location), @keyword)
        OR CONTAINS(LOWER(c.type), @keyword)
    """

    records = list(container.query_items(
        query=query,
        parameters=[
            {
                "name": "@keyword",
                "value": keyword
            }
        ],
        enable_cross_partition_query=True
    ))

    display_records(records)


# ==========================================
# 4. UPDATE COLLECTION STATUS
# ==========================================

def update_record():

    record_id = str(int(input("Enter waste ID: ")))

    print("1. Pending")
    print("2. Collected")
    print("3. Recycled")

    choice = input("Select status: ")

    statuses = {
        "1": "Pending",
        "2": "Collected",
        "3": "Recycled"
    }

    if choice not in statuses:
        print("Invalid status!")
        return

    try:

        container.patch_item(
            item=record_id,
            partition_key=record_id,
            patch_operations=[
                {
                    "op": "set",
                    "path": "/status",
                    "value": statuses[choice]
                }
            ]
        )

        print("Azure record updated successfully!")

    except exceptions.CosmosResourceNotFoundError:

        print("Record not found!")


# ==========================================
# 5. DELETE RECORD
# ==========================================

def delete_record():

    record_id = str(int(input("Enter waste ID: ")))

    confirm = input("Confirm deletion (y/n): ")

    if confirm.lower() != "y":
        print("Deletion cancelled.")
        return

    try:

        container.delete_item(
            item=record_id,
            partition_key=record_id
        )

        print("Record deleted from Azure!")

    except exceptions.CosmosResourceNotFoundError:

        print("Record not found!")


# ==========================================
# CALCULATE STATISTICS
# ==========================================

def calculate_statistics(records=None):

    if records is None:
        records = get_records()

    total = sum(
        r["weight"] for r in records
    )

    collected = sum(
        r["weight"] for r in records
        if r["status"] in ["Collected", "Recycled"]
    )

    recycled = sum(
        r["weight"] for r in records
        if r["status"] == "Recycled"
    )

    pending = sum(
        r["weight"] for r in records
        if r["status"] == "Pending"
    )

    percentage = (
        recycled / collected * 100
        if collected > 0 else 0
    )

    return total, collected, recycled, pending, percentage


# ==========================================
# 6. TOTAL WASTE COLLECTED
# ==========================================

def total_waste():

    total, collected, recycled, pending, rate = (
        calculate_statistics()
    )

    print("\nWASTE COLLECTION SUMMARY")

    print(f"Total waste     : {total:.2f} kg")
    print(f"Collected waste : {collected:.2f} kg")
    print(f"Recycled waste  : {recycled:.2f} kg")
    print(f"Pending waste   : {pending:.2f} kg")


# ==========================================
# 7. RECYCLING PERCENTAGE
# ==========================================

def recycling_rate():

    total, collected, recycled, pending, rate = (
        calculate_statistics()
    )

    print(f"Collected waste: {collected:.2f} kg")
    print(f"Recycled waste : {recycled:.2f} kg")
    print(f"Recycling rate : {rate:.2f}%")


# ==========================================
# 8. PENDING COLLECTIONS
# ==========================================

def pending_collections():

    query = """
        SELECT * FROM c
        WHERE c.status = 'Pending'
    """

    records = list(container.query_items(
        query=query,
        enable_cross_partition_query=True
    ))

    print("\nPENDING COLLECTIONS")

    display_records(records)

    print("Pending records:", len(records))

    print(
        "Pending weight:",
        sum(r["weight"] for r in records),
        "kg"
    )


# ==========================================
# 9. GENERATE REPORT
# ==========================================

def generate_report():

    records = get_records()

    total, collected, recycled, pending, rate = (
        calculate_statistics(records)
    )

    report = BASE_DIR / "azure_waste_report.txt"

    with open(report, "w", encoding="utf-8") as file:

        file.write("SMART WASTE MANAGEMENT REPORT\n")
        file.write("Database: Azure Cosmos DB\n")
        file.write("=" * 50 + "\n")

        file.write(
            f"Date: {datetime.now():%d-%m-%Y %H:%M:%S}\n"
        )

        file.write(f"Total records: {len(records)}\n")
        file.write(f"Total waste: {total:.2f} kg\n")
        file.write(f"Collected: {collected:.2f} kg\n")
        file.write(f"Recycled: {recycled:.2f} kg\n")
        file.write(f"Pending: {pending:.2f} kg\n")
        file.write(f"Recycling rate: {rate:.2f}%\n")

        file.write("\nDETAILED RECORDS\n")
        file.write("-" * 50 + "\n")

        for r in records:

            file.write(
                f"{r['id']} | {r['location']} | "
                f"{r['type']} | {r['weight']} kg | "
                f"{r['status']}\n"
            )

    print("Azure waste report generated!")
    print("Saved at:", report)


# ==========================================
# 10. GENERATE FOUR CHARTS
# ==========================================

def visualize_statistics():

    records = get_records()

    if not records:
        print("No records available!")
        return

    types = defaultdict(float)
    locations = defaultdict(float)
    statuses = defaultdict(float)

    for r in records:

        types[r["type"]] += r["weight"]
        locations[r["location"]] += r["weight"]
        statuses[r["status"]] += r["weight"]

    # Chart 1: Waste types

    plt.figure(figsize=(8, 5))

    plt.bar(
        list(types.keys()),
        list(types.values()),
        color="seagreen"
    )

    plt.title("Waste Distribution by Type - Azure")
    plt.xlabel("Waste Type")
    plt.ylabel("Weight (kg)")
    plt.tight_layout()

    plt.savefig(
        BASE_DIR / "azure_waste_types.png",
        dpi=150
    )

    plt.close()

    # Chart 2: Collection status

    plt.figure(figsize=(7, 7))

    plt.pie(
        list(statuses.values()),
        labels=list(statuses.keys()),
        autopct="%1.1f%%",
        startangle=90
    )

    plt.title("Waste Collection Status - Azure")
    plt.tight_layout()

    plt.savefig(
        BASE_DIR / "azure_waste_status.png",
        dpi=150
    )

    plt.close()

    # Chart 3: Location-wise waste

    plt.figure(figsize=(9, 5))

    plt.barh(
        list(locations.keys()),
        list(locations.values()),
        color="steelblue"
    )

    plt.title("Location-wise Waste - Azure")
    plt.xlabel("Weight (kg)")
    plt.ylabel("Location")
    plt.tight_layout()

    plt.savefig(
        BASE_DIR / "azure_waste_locations.png",
        dpi=150
    )

    plt.close()

    # Chart 4: Waste management performance

    total, collected, recycled, pending, rate = (
        calculate_statistics(records)
    )

    plt.figure(figsize=(8, 5))

    plt.bar(
        ["Collected only", "Recycled", "Pending"],
        [collected - recycled, recycled, pending],
        color=["royalblue", "green", "orange"]
    )

    plt.title("Waste Management Performance - Azure")
    plt.ylabel("Weight (kg)")
    plt.tight_layout()

    plt.savefig(
        BASE_DIR / "azure_waste_performance.png",
        dpi=150
    )

    plt.close()

    print("All four Azure charts generated!")
    print("Charts saved in:", BASE_DIR)


# ==========================================
# MAIN MENU
# ==========================================

def main():

    operations = {
        "1": add_record,
        "2": display_records,
        "3": search_records,
        "4": update_record,
        "5": delete_record,
        "6": total_waste,
        "7": recycling_rate,
        "8": pending_collections,
        "9": generate_report,
        "10": visualize_statistics
    }

    while True:

        print("\n" + "=" * 50)
        print("SMART WASTE MANAGEMENT SYSTEM")
        print("DATABASE: MICROSOFT AZURE COSMOS DB")
        print("=" * 50)

        print("1. Add waste record")
        print("2. Display all waste records")
        print("3. Search waste records")
        print("4. Update collection status")
        print("5. Delete waste record")
        print("6. Calculate total waste collected")
        print("7. Calculate recycling percentage")
        print("8. Identify pending collections")
        print("9. Generate waste management report")
        print("10. Visualize waste statistics")
        print("0. Exit")

        choice = input("\nEnter your choice: ").strip()

        if choice == "0":
            print("Thank you!")
            break

        try:

            if choice in operations:
                operations[choice]()

            else:
                print("Invalid choice!")

        except ValueError:
            print("Enter a valid number!")

        except exceptions.CosmosHttpResponseError as error:
            print("Azure database error!")
            print("Status code:", error.status_code)

        except OSError:
            print("Unable to save output file!")


# ==========================================
# START APPLICATION
# ==========================================

if __name__ == "__main__":

    try:
        main()

    finally:
        client.close()
        print("Azure connection closed.")
