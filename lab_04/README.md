# Python Database Integration Project

A complete, modular Python database integration project in VS Code using Jupyter Notebook (`.ipynb`), covering **SQL**, **NoSQL**, **Azure Cloud Databases**, and a **FastAPI** cloud API.

## Project Structure

- `database_integrations.ipynb` — Main Jupyter Notebook with all three modules, availability checks, CRUD, queries, transactions, error handling, and final comparison.
- `.env.example` — Shared environment variable template for all local and cloud databases.
- `requirements.txt` — Python dependencies.
- `app.py` — FastAPI service connected to Azure cloud databases.
- `README.md` — Setup and execution guide.

## Setup Instructions

1. **Create and activate a virtual environment:**
   ```bash
   python -m venv .venv
   # Windows PowerShell:
   .venv\Scripts\Activate.ps1
   # macOS/Linux:
   source .venv/bin/activate
   ```

2. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in credentials for the databases you want to run:
   ```bash
   cp .env.example .env
   ```
   > **Note:** Every section in `database_integrations.ipynb` runs an availability check first. Unconfigured or unreachable databases will skip gracefully without blocking other sections.

4. **Run the Jupyter Notebook in VS Code:**
   - Open `database_integrations.ipynb` in VS Code.
   - Select the `.venv` Python kernel.
   - Run Section `0` first to load `.env`, then run any database section independently.

5. **Run the FastAPI Cloud API (Module 3.4):**
   ```bash
   uvicorn app:app --host 0.0.0.0 --port 8000 --reload
   ```
   Open `http://localhost:8000/docs` for interactive Swagger UI.
