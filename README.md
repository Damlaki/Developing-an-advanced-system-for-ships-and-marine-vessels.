⚓ Smart Deck e-Logbook (Akıllı Güverte Jurnali)

A modern, offline-first web application designed to digitize the maritime Deck Logbook. Built for ships and marine vessels, this system automates sensor data entry, enforces International Maritime Organization (IMO) compliant audit trails, and provides seamless satellite synchronization with shore offices.

📖 Project Overview

Deck Officers currently spend a significant amount of time manually entering navigational and weather data into paper logbooks at the end of every watch. This process is prone to human error, typos, and messy corrections.

The Smart Deck e-Logbook solves this by:

Automating Data Entry: Fetching metrics directly from ship sensors (NMEA 0183 / Signal K).

Ensuring Legal Compliance: Providing an immutable, strike-through audit trail for any amendments.

Working Offline: Operating seamlessly on the ship's local edge server, syncing to the cloud only when satellite internet is available.

✨ Key Features

📡 Offline-First Architecture: Built to operate entirely offline using Local Storage, simulating a ship's edge server.

☁️ Cloud Synchronization: Syncs approved logs to the Shore Office via Supabase (PostgreSQL REST API) when satellite connection is active.

🚢 Sensor Automation: Simulates automated fetching of GPS, Gyro/True Course, Log Speed, Engine RPM, Barometric Pressure, Wind, and Sea State.

🛡️ IMO Compliant Audit Trail: Complies with maritime regulations. Corrections do not delete old data; instead, they strike through the original text and append the amended values with a timestamp, reason, and digital signature.

🔐 Role-Based Access Control (RBAC):

Watch Officer (3rd/2nd Mate): Can create hourly entries, input tank soundings, and amend unapproved logs.

Master (Captain): Can approve/lock daily logs, issue Night Orders, and oversee the voyage.

Shore Office (DPA): Read-only mode to monitor live vessel operations globally.

🌍 Bilingual Interface: Instant toggle between Turkish (TR) and English (EN) without page reloads.

⚓ Smart Voyage Setup: Intelligent UN/LOCODE datalist for seamless port and voyage configuration.

🛠️ Technology Stack

Frontend: HTML5, CSS3, Bootstrap 5 (Dark Mode optimized for bridge night navigation)

Logic & Interactivity: Vanilla JavaScript (ES6+)

Database & Auth (Cloud): Supabase (PostgreSQL)

Icons: Bootstrap Icons

📂 Project Structure

├── index.html            # Redirects to the login system
├── login.html            # User authentication & RBAC demo
├── app.html              # Main logbook dashboard & entry interface
├── css/
│   └── style.css         # Custom styling and night/day mode adjustments
└── js/
    ├── translations.js   # TR/EN dictionaries and quick templates
    ├── common.js         # Supabase config, Theme/Language toggles, LocalStorage helpers
    ├── auth.js           # Authentication logic and role switching
    └── app.js            # Core logbook logic (Sensors, Audit Trail, UI rendering)


🚀 Getting Started

Local Development (Simulating Ship Environment)

Clone or download the repository.

No local server is strictly required for the UI prototype. You can simply double-click index.html to open it in your browser.

For the best experience, use the Live Server extension in VS Code.

Cloud Configuration (Supabase)

To enable real-time syncing to the Shore Office, configure your Supabase credentials in js/common.js:

const SUPABASE_CONFIG = {
  url: "https://[YOUR_PROJECT_ID].supabase.co",
  anonKey: "[YOUR_PUBLISHABLE_KEY]"
};


📋 Usage Guide

Login: Start at index.html (which redirects to login.html). Choose a demo role (Officer, Master, or Shore Office).

Voyage Setup: If you log in as an Officer or Master, configure the Ship Name, Voyage Number, and Ports.

Hourly Logging: Click "Sensörlerden Otomatik Çek" (Auto-Fetch Sensors) to simulate NMEA 2000 data retrieval. Add narrative remarks (or use quick templates) and sign the log.

Amendments: Click "Düzelt" (Amend) on an unapproved log. Notice how the system strikes through the old data instead of erasing it, maintaining legal integrity.

Master Approval: Log out and log back in as Master. Review the logs and approve them, locking them permanently.

Sync: Click the "Supabase Sync" button to push local offline data to the cloud.

🔮 Future Roadmap

Refactor the vanilla JavaScript prototype into a full React (Next.js) application.

Integrate actual Signal K WebSocket endpoints for live NMEA sensor data.

Build a centralized Shore Office Dashboard for fleet-wide monitoring.

Designed by a software engineer for modern mariners.
