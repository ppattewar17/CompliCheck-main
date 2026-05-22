#Complicheck - Project Documentation

This document provides a comprehensive overview of the CompliCheck project, detailing the implemented features, the technology stack, and the libraries used across the full-stack application and browser extension.

## 1. Project Overview

**CompliCheck** is an automated regulatory compliance checker for packaged products and e-commerce listings. It acts as a market surveillance ecosystem that allows users to upload product images or URLs, extracts structured data using AI (Groq), validates compliance against legal rules, identifies deceptive patterns, cross-checks pricing on competitor platforms, and displays results in a modern SaaS dashboard.

## 2. Implemented Features

### Core Extraction & Analysis

- **Image Parsing & OCR**: Extracts product details (name, category, MRP, net quantity, manufacturer, expiry, FSSAI license, ingredients, warnings) from uploaded product images.
- **URL Scraping**: Extracts visible text, meta descriptions, pricing, and high-resolution gallery images from e-commerce URLs (with specific optimizations for Amazon and Flipkart).
- **Hybrid Extraction**: Combines image analysis and text extraction to reliably source all necessary compliance fields.

### Compliance Validation

- **Category-Based Rules**: Applies dynamic rules based on the product category. For example, "Food" requires FSSAI and ingredients, whereas "Electronics" has different or optional requirements.
- **Scoring System**: Calculates a compliance score (0-100%) and assigns a risk level (Safe, Medium Risk, High Risk) with a Pass/Fail status based on missing required fields or deceptive patterns.
- **Deceptive Pattern Detection**: The AI checks marketing claims against actual text to flag inconsistencies (e.g., false discounts or hidden terms).

### AI Remediation & Feedback

- **Actionable Solutions**: For every compliance violation detected, the AI generates a clear 1-2 sentence solution/remediation action that the seller should take to fix the issue.

### Cross-Platform Verification

- **Pricing Consistency Check**: Uses DuckDuckGo search to find the product on competing domains (e.g., Amazon, Flipkart) and scrapes them to detect MRP inconsistencies across platforms.

### Chrome Extension Integration

- **One-Click Scanning**: A native Chrome Extension that bridges e-commerce product pages directly to the CompliCheck neural engine for instant compliance analysis.

---

## 3. Technology Stack & Architecture

The project is structured into three main components: a Backend API, a Frontend Web App, and a Chrome Extension.

### 3.1 Backend (Python / FastAPI)

The backend serves as the core intelligence engine, handling database operations, web scraping, and AI model orchestration.

**Core Tech:**

- **FastAPI**: High-performance asynchronous web framework for building the API endpoints.
- **SQLite & SQLAlchemy**: Relational database for storing products, extracted fields, compliance scores, and violations.

**Key Libraries (Python):**

- `fastapi` & `uvicorn`: API routing and server.
- `sqlalchemy`: Object Relational Mapper (ORM) for SQLite.
- `groq`: Official SDK to interact with the Groq API, using `meta-llama/llama-4-scout-17b-16e-instruct` for visual/text extraction and `llama-3.3-70b-versatile` for text-only processing and remediation generation.
- `curl_cffi`: Used to bypass basic bot-protection mechanisms when scraping e-commerce sites (impersonates a Chrome browser).
- `beautifulsoup4` (`bs4`): For parsing HTML and extracting metadata, titles, and image URLs.
- `duckduckgo_search`: Used for cross-platform product lookup without needing official search APIs.
- `python-dotenv`: Environment variable management (for the Groq API key).

### 3.2 Frontend (React / Vite)

A modern, responsive, and minimalist SaaS UI dashboard built as a Single Page Application (SPA).

**Core Tech:**

- **React 18**: UI library.
- **Vite**: Ultra-fast build tool and development server.
- **Tailwind CSS**: Utility-first CSS framework for rapid UI styling and premium aesthetic design.

**Key Libraries (Node/NPM):**

- `react-router-dom`: Client-side routing (Dashboard, Analyze, Result, Products, Alerts pages).
- `recharts`: Composable charting library for rendering compliance statistics and visual data on the dashboard.
- `lucide-react`: Clean, consistent iconography used throughout the interface.
- `clsx` & `tailwind-merge`: Utilities for conditionally joining and merging Tailwind CSS classes safely in reusable components.

### 3.3 Chrome Extension (Manifest V3)

A lightweight browser extension that communicates with the local backend.

**Core Tech:**

- **Manifest V3**: The latest standard for Chrome extensions.
- **Vanilla JavaScript/HTML/CSS**: Powers the popup interface.
- **Permissions**: Uses `activeTab` to capture the current product URL and `host_permissions` to seamlessly communicate with the local FastAPI backend (`http://localhost:8000/*`).

---

## 4. Directory Structure Overview

- `/backend/`
  - `main.py`: FastAPI application entry point.
  - `database.py`: SQLAlchemy engine and session setup.
  - `models.py` & `schemas.py`: Database models and Pydantic validation schemas.
  - `routers/`: API route definitions (`analyze.py`, `products.py`).
  - `services/`: Core logic modules (`llm.py` for Groq AI, `scraper.py` for web scraping, `compliance.py` for rules, `cross_platform.py` for competitor checks).
- `/frontend/`
  - `src/pages/`: React views for the various dashboard screens.
  - `src/App.jsx`: Main routing setup.
  - `package.json` & `vite.config.js`: Dependencies and build configuration.
- `/extension/`
  - `manifest.json`: Chrome extension config.
  - `popup.html` & `popup.js`: Extension UI and logic for sending the active URL to the backend.

---

## 5. Summary of Workflow

1. **Input**: A user either uploads an image on the frontend, pastes a URL, or clicks "Scan" via the Chrome Extension.
2. **Data Sourcing**: The backend either decodes the image or uses `curl_cffi` + `bs4` to scrape the URL for text and gallery images.
3. **AI Processing**: Data is passed to Groq LLaMA models to extract strict JSON structures representing the product's claims and identify any deceptive marketing.
4. **Validation**: The extracted fields are checked against hardcoded compliance rules in Python.
5. **Enrichment**: Cross-platform checks run via DuckDuckGo to flag pricing mismatches, and AI generates human-readable explanations and actionable solutions for any violations.
6. **Storage & UI**: Results are stored in SQLite and presented back to the user via the React/Tailwind frontend.
