"""Serve the built interface after all API routes on the same origin."""
from pathlib import Path

from fastapi.staticfiles import StaticFiles

from main import app

app.mount("/", StaticFiles(directory=Path(__file__).with_name("static"), html=True), name="frontend")
