#!/usr/bin/env pwsh
# Sphere Predict — Quick Start Script
# Run this once to install all dependencies

$ErrorActionPreference = "Stop"
$nodePath = "C:\Program Files\nodejs"
$env:PATH = "$nodePath;" + $env:PATH

Write-Host ""
Write-Host "🔮 Sphere Predict — Quick Start" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan

# Check Node.js
try {
  $nodeVer = node --version
  Write-Host "✅ Node.js: $nodeVer" -ForegroundColor Green
} catch {
  Write-Host "❌ Node.js not found. Install from https://nodejs.org" -ForegroundColor Red
  exit 1
}

# Install backend
Write-Host ""
Write-Host "📦 Installing backend dependencies..." -ForegroundColor Yellow
Set-Location backend
if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  Write-Host "   ✅ Created backend/.env from .env.example"
}
npm install
Write-Host "✅ Backend dependencies installed" -ForegroundColor Green
Set-Location ..

# Install frontend
Write-Host ""
Write-Host "📦 Installing frontend dependencies..." -ForegroundColor Yellow
Set-Location frontend
if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  Write-Host "   ✅ Created frontend/.env from .env.example"
}
npm install
Write-Host "✅ Frontend dependencies installed" -ForegroundColor Green
Set-Location ..

Write-Host ""
Write-Host "🎉 Setup complete! Next steps:" -ForegroundColor Cyan
Write-Host ""
Write-Host "  1. Terminal 1 — Start backend:" -ForegroundColor White
Write-Host "     cd backend && npm run dev" -ForegroundColor Gray
Write-Host ""
Write-Host "  2. Terminal 2 — Start frontend:" -ForegroundColor White
Write-Host "     cd frontend && npm run dev" -ForegroundColor Gray
Write-Host ""
Write-Host "  3. Terminal 3 — Seed demo markets (after backend is up):" -ForegroundColor White
Write-Host "     cd backend && npm run seed" -ForegroundColor Gray
Write-Host ""
Write-Host "  4. Open: http://localhost:5173" -ForegroundColor White
Write-Host ""
