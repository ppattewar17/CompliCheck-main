Write-Host "Setting up and starting CompliCheck..." -ForegroundColor Cyan

# Check if .env exists, if not copy from example
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Created .env file for you. PLEASE add your GROQ_API_KEY in it." -ForegroundColor Yellow
}

# Start backend in a new window
Write-Host "Starting FastAPI Backend..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", ".\backend\venv\Scripts\activate; uvicorn backend.main:app --reload --port 8000"

# Start frontend in a new window
Write-Host "Starting Vite Frontend..." -ForegroundColor Blue
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd frontend; npm run dev"

Write-Host "All systems launched! Check the new windows for server logs." -ForegroundColor Green
