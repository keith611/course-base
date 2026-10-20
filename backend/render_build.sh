#!/usr/bin/env bash
set -euo pipefail

# DOC/DOCX previews are rendered through LibreOffice before PyMuPDF creates
# the public page images. Render's native Python image does not include it.
apt-get update
apt-get install -y --no-install-recommends libreoffice-writer
rm -rf /var/lib/apt/lists/*

python -m pip install -r requirements.txt
