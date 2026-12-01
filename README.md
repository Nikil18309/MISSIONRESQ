# AegisGeo Command — Agentic AI Disaster Assessment & Emergency Response System

An integrated, full-stack disaster management command centre combining satellite and UAV computer vision, before-and-after structural damage assessment, WGS84 camera-to-ground georeferencing, interactive Leaflet mapping, 6-agent AI orchestration, and human-approved emergency response planning.

## Architecture & Modules

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts + Leaflet + jsPDF + Lucide Icons.
- **Backend**: Express.js (`server.ts`) + WebSockets (`ws`) + Multer multipart uploads + OpenAPI 3.0 documentation (`/api/docs`).
- **AI Engine**: Server-side `@google/genai` (`gemini-4-hydrogen`) powering multimodal object detection, pre/post damage comparison, risk prioritisation, emergency response planning, and executive report generation.
- **Georeferencing Engine**: Collinearity pinhole projection (`server/georef.ts`) converting UAV GNSS coordinates, altitude, gimbal attitude, and focal geometry to WGS84 coordinates, plus Haversine ground-truth accuracy auditing.
- **Security & Governance**:
  - Salted `scrypt` password hashing and HMAC-SHA256 Bearer session authentication.
  - Role-based access control (`administrator`, `officer`, `responder`).
  - Path-confined file uploads (`JPG`, `JPEG`, `PNG`, `MP4`, `MOV`, `GeoJSON`, `CSV`, `TIFF`).
  - Clear distinction between **Simulated Demo**, **AI Estimate**, and **Field Verified** records, plus mandatory human command approval prior to dispatch.

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (`.env`):
   - `GEMINI_API_KEY`: Gemini API key for live vision detection and multi-agent reasoning.
3. Start the full-stack server on port 3000:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Demonstration Mode

Click **Open Live Demonstration Mode** on the landing page or **Enter Demonstration Mode** on the sign-in screen to test the complete workflow with realistic simulated coastal flood and seismic viaduct datasets, interactive Leaflet layers, georeferencing accuracy checkpoints, and GeoJSON/CSV/PDF exports.
