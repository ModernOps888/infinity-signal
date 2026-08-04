@echo off
title Infinity Signal - Trading Signal Dashboard
color 0B

echo.
echo  ============================================
echo    INFINITY SIGNAL - Prediction Dashboard
echo  ============================================
echo.
echo  Starting on http://localhost:3001 ...
echo  Memory limit: 512MB
echo  Press Ctrl+C to stop.
echo.

cd /d "c:\InfinitySignal"
set NODE_OPTIONS=--max-old-space-size=512
npm run dev
