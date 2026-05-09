🚩 Problem
When someone asks "How do I post on LinkedIn?" you either explain on a call, send a Loom video, or type out steps. The user still gets confused and makes mistakes.

💡 Solution
Record your browser actions once → get a shareable link → task runs automatically in their browser.

✨ Features
>🎬 Chrome extension records clicks, typing & navigation
>🔗 Generates a unique shareable link per task
>🤖 Replay engine auto-executes the task in any browser
>🧠 SuperMemory — search and reuse past recordings

🛠️ Tech Stack
Layer       Tech
Extension   Chrome Manifest V3
Backend     Node.js + Express + SQLite
Replay     Playwright + Chromium
Memory     ChromaDB + OpenAI Embeddings

⚡ Quick Start
  # Backend
>cd tasklink-backend
>npm install
>node server.js

# Replay a task
>node replay.js YOUR-TASK-ID
Load the tasklink/ folder as an unpacked extension in chrome://extensions.

👨‍💻 Built By
IdeaNexus — Canara Engineering College
Built for a hackathon to make browser task sharing effortless.
