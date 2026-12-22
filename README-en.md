### 🇺🇸 `README_EN.md` (Inglés)


# 📄 CV Builder & AI Coach

A modern, fast, 100% client-side web application to create, edit, and export your Resume. Powered by AI to import data from old resumes, get real-time professional feedback, and export ATS-optimized files.

## ✨ Key Features

- 🤖 **Integrated AI CV Coach:** An intelligent chat that reads your CV in real-time and provides personalized advice to level up your professional profile.
- 🪄 **Magic AI Import:** Upload an old PDF or Word doc, provide your API Key, and let the AI populate the form for you automatically.
- 📄 **ATS-Friendly Export:** Includes a dedicated download mode (no tables, no complex graphics) designed to ensure that Applicant Tracking Systems (ATS) read your experience perfectly.
- 📷 **Profile Photo Support:** Upload, crop, and adjust your photo directly from the visual editor.
- 🆓 **100% Free & Open Source:** No sign-ups, no watermarks, no paywalls.
- 💾 **Auto-Save & Absolute Privacy:** Data is saved in your browser's `localStorage`. **Your API Key is NEVER stored** (RAM only) and there are no middleman servers.
- 🌐 **Bilingual (ES / EN):** Switch the entire UI language with one click.
- 🛠️ **Lightweight:** HTML, CSS, and Vanilla JS. Ready for GitHub Pages.
- ✍️ **Direct CV editing:** Click any text in the document to edit it inline and jump to the exact field in the sidebar.
- 🔎 **Adjustable font size:** Scale the preview and PDF between 80% and 125%.
- 📎 **Chat attachments with AI:** Attach certificates, courses or notes (PDF, DOCX, TXT or image) directly in the chat; text is extracted locally and scanned PDFs/images are read with vision.
- 🤖 **Current default models:** `gpt-6.2-sol`, `claude-haiku-5-5`, `gemini-3.8-flash` and `openai/gpt-oss-120b`; the model field stays editable.
- 📄 **PDF page counter:** Estimates how many A4 pages the CV will take while you edit.
- ♿ **Responsive and accessible:** Keyboard navigation, visible focus, modal focus handling and a single-column view on small screens.

---

## 🚀 Quick Start

1. **Open `index.html`:** Run it directly in your browser.
2. **Edit your CV:** Use the left sidebar. You can hide or rename sections as needed.
3. **Optimize with AI:** Use the **💬 AI Chat** for professional advice and the **🤖 Import CV** button to parse old documents.
4. **Export:**
   - **📄 PDF:** Perfect for email or printing.
   - **📝 Word:** Standard visual format.
   - **📋 ATS:** Optimized plain-text structure. *We recommend checking your result at [Resume Worded](https://resumeworded.com/) to maximize your score.*

---

## 🔒 Privacy and Security

Your data stays on your machine:
- **Zero-Server:** All processing happens locally in your browser.
- **RAM-Only:** API Keys are never written to disk. They disappear as soon as you close the tab.

---

## 🏗️ Project Structure

```text
├── index.html                 ← Main entry point
├── style.css                  ← Styles (UI, responsive, print)
├── style-ats.css              ← ATS modal styles
└── assets/js/
    ├── core/                  ← utils, state, storage, events, settings, a11y
    ├── localization/data.js   ← UI labels and default data
    ├── media/photo-upload.js  ← Profile photo management
    ├── editor/                ← Form, dynamic sections and inline editing
    ├── preview/               ← Preview and pagination
    ├── exports/               ← PDF, Word and ATS exports
    ├── ai/                    ← Providers, prompts, import and coaching chat
    └── app.js                 ← Boot and orchestration
```

---

## 🤝 Contributing & License

This project is **Public Domain / MIT License**. Feel free to clone, modify, host it on GitHub Pages, and share it.

*Built by developers, for developers. Best of luck in your job search!* 🚀
