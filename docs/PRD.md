# Product Requirements Document (PRD): AGAM Event Photo Booth & Guest Experience Platform

**Document Status:** Draft v1.0  
**Last Updated:** 2026-11-26  
**Project Directory:** `AGAM`

---

## 1. Executive Summary

**AGAM** is an integrated, event-focused photo booth and instant guest-sharing platform designed primarily for weddings, receptions, and private celebrations. It combines three tightly coupled modules into a seamless end-to-end experience:

1. **01 - Instant Photo Booth:** A kiosk/tablet/desktop capture interface with live camera preview, real-time frames & overlays, configurable countdowns, instant physical printing, and immediate QR-code delivery.
2. **02 - Guest Gallery & QR:** A mobile-first, real-time web gallery accessed via QR scan—allowing guests to view, favourite, download, and share event photos without installing an app.
3. **03 - Smart QR Template Designer:** A WYSIWYG visual editor enabling hosts or event coordinators to customize event names, wedding dates, logos/monograms, colour palettes, backgrounds, and QR code placement across photo frames and printable QR cards.

---

## 2. Target Personas & Use Cases

| Persona | Primary Goals | Key Modules Used |
| :--- | :--- | :--- |
| **Event Host / Couple** | Personalize booth templates with wedding branding; ensure guests have a memorable, frictionless photo experience; collect all event photos in one place. | Module 03, Module 02 |
| **Booth Operator / Photographer** | Set up camera & printer quickly; run reliable capture sessions with minimal latency; handle venue Wi-Fi dropouts gracefully; monitor print queues. | Module 01, Module 03 |
| **Event Guest** | Take fun photos with instant visual feedback; grab a physical print; scan a QR code to immediately get digital copies, favourite top shots, and share on social media. | Module 01, Module 02 |

---

## 3. High-Level System Architecture

```mermaid
flowchart LR
    Designer["03: Smart QR Template Designer"] -->|Publishes Templates & Branding| Store[("Event Config & Media Store")]
    Booth["01: Instant Photo Booth"] -->|Reads Active Template| Store
    Booth -->|Uploads Captured Photos & Metadata| Store
    Booth -->|Sends Job| Printer["Local Photo Printer"]
    Booth -->|Displays Session QR| Guest["Event Guest Mobile"]
    Store -->|Real-Time Sync / WebSockets| Gallery["02: Guest Gallery & QR"]
    Guest -->|Scans QR / Browses| Gallery
```

---

## 4. Detailed Module Requirements

### Module 01: Instant Photo Booth

#### 4.1 Camera Capture & Live Preview
- **Camera Input:** Support standard webcams (`MediaDevices.getUserMedia`) and tethered DSLR/mirrorless cameras (via local bridge/helper or virtual webcam driver) at configurable resolutions (minimum 1080p, target 4K/high-res still capture).
- **Live Preview:**
  - Full-screen, low-latency (<100ms) live video feed.
  - Mirror mode toggle (default ON for front-facing preview; final saved/printed photo automatically un-mirrored so text on clothing/props reads correctly).
  - Real-time rendering of the active frame/overlay directly over the live preview so guests can align themselves accurately.
- **Capture Modes:**
  - **Single Shot:** 1 photo per session.
  - **Multi-Shot Strip / Grid:** Configurable 2, 3, or 4 shots per session with an inter-shot interval (e.g., 3 seconds between shots).

#### 4.2 Frames, Overlays & Filters
- **Overlay Engine:** Composite transparent PNG/SVG frames, event monograms, and custom text layers onto captured photos.
- **Layout Presets:** Support standard aspect ratios: `4:6` (portrait/landscape), `2:6` (classic photo strip), and `1:1` (square).
- **Color Filters (Optional Toggle):** Allow guests or operators to select quick presets before or after capture (e.g., Original, Warm, B&W Classic, Soft Glam).

#### 4.3 Countdown & Session Flow
- **Configurable Countdown:** Operator-configurable timer (e.g., 3s, 5s, 10s) with large, high-contrast visual numbers and optional audio chime/shutter sound.
- **Review & Retake:**
  - Post-capture preview screen showing the composited final image.
  - Optional "Retake" button (configurable max retakes or operator-only override) before finalizing.
- **Idle / Attract Screen:** Branded screensaver/start screen displaying "Tap to Start" and an optional event QR code when the booth is idle.

#### 4.4 Printing
- **Direct Print Queue:** One-tap "Print" (or auto-print on capture) sending the composited high-DPI image (300 DPI target) to a configured local or network photo printer (e.g., DNP, Canon Selphy, thermal dye-sub, or OS print spooler).
- **Print Controls:**
  - Configurable copy count per session (e.g., 1 to 4 copies) and total event print cap.
  - Print queue status indicator (Printing, Queued, Failed) with one-click retry for operators.

#### 4.5 Instant QR Delivery
- **Per-Session QR Code:** Immediately upon photo finalization, generate and display a scannable QR code on the booth completion screen.
- **Deep-Link Target:** Scanning the QR opens the exact photo (or multi-photo session) in Module 02 (Guest Gallery) with instant download/share actions.
- **Offline Resilience:** If venue internet drops, the booth must queue uploads locally, still allow printing, and either serve over local hotspot/LAN or display a "Syncing—check gallery shortly" state until connectivity resumes.

---

### Module 02: Guest Gallery & QR

#### 4.1 Real-Time Gallery
- **Live Updates:** Newly captured photos from Module 01 appear in the Guest Gallery in real time (via WebSockets/SSE or sub-5-second polling) without requiring a manual page refresh.
- **Gallery Views:**
  - Responsive masonry or uniform grid optimized for mobile portrait viewing.
  - Full-screen lightbox/carousel view with swipe navigation.
  - Filter tabs: **All Photos**, **My Favourites**, and **Latest**.

#### 4.2 QR Scanning & Guest Access
- **Zero-App Friction:** Runs entirely in standard mobile browsers (iOS Safari, Android Chrome) with no app install or mandatory account creation.
- **Dual QR Entry Points:**
  - **Session QR (from Booth):** Opens directly to the guest's just-taken photo(s) with a link to "View Full Event Gallery".
  - **Event QR (table cards / signage):** Opens the main real-time event gallery.
- **Access Control:**
  - Public link with unguessable event slug/token by default.
  - Optional 4-digit Guest PIN / Passcode gate configurable by the host.
  - Operator/Host ability to hide or delete specific photos from the public gallery.

#### 4.3 Downloads
- **Single Photo Download:** One-tap high-resolution JPEG/PNG download (using native browser download or iOS-friendly "Save Image" prompt).
- **Original vs. Framed:** Configurable by host—download the framed booth output, the raw unframed photo, or both.
- **Bulk Download:** Optional "Download All Favourites" or "Download Event Album" (ZIP) for hosts and guests.

#### 4.4 Favourites
- **Guest Favouriting:** Heart/star toggle on any photo, persisted locally (`localStorage` / anonymous guest session ID) so guests can curate their personal favourites without signing up.
- **Engagement Metrics:** Track aggregate favourite counts per photo so hosts can identify top moments.

#### 4.5 Sharing
- **Native Share Sheet:** Integrate Web Share API (`navigator.share`) on supported mobile browsers to share the image file or link directly to WhatsApp, Instagram Stories, Messages, AirDrop, etc.
- **Copy Link:** One-tap "Copy Photo Link" fallback for desktop or unsupported browsers.

---

### Module 03: Smart QR Template Designer

#### 5.1 Visual Canvas & Editor
- **Template Types:**
  - **Photo Booth Frame / Overlay:** Defines where captured photo(s) sit, border styling, and overlay graphics.
  - **QR Signage / Table Card:** Printable/digital cards featuring event branding and the Event Gallery QR code.
  - **Digital Delivery Card:** The branded wrapper/screen shown around the QR on the booth and gallery header.
- **Interactive Controls:** Drag-and-drop positioning, resize handles, snap-to-center/grid guides, undo/redo history, and zoom controls.

#### 5.2 Editable Event Metadata
- **Couple / Host Names:** Editable text fields (e.g., "Ananya & Rohan") with font family, weight, size, letter-spacing, and alignment controls.
- **Wedding / Event Date:** Formatted date field (e.g., "26 November 2026") and optional venue/hashtag line.
- **Dynamic Placeholders:** Support template variables like `{{couple_names}}`, `{{event_date}}`, `{{venue}}` so templates can be reused across events.

#### 5.3 Logos, Monograms & Media Assets
- **Asset Upload:** Upload custom PNG/SVG logos, wedding monograms, floral crests, or sponsor marks (max 10 MB, transparent background supported).
- **Layer Ordering:** Bring forward / send backward controls to layer logos above or below photo slots and backgrounds.

#### 5.4 Colours & Backgrounds
- **Colour System:** Custom hex/RGB colour picker plus curated wedding/event palette presets (e.g., Ivory & Gold, Sage & Cream, Midnight & Silver, Terracotta).
- **Background Options:**
  - Solid colour or linear/radial gradient.
  - Uploaded background image/texture with opacity, blur, and tint overlay controls.

#### 5.5 Smart QR Placement & Scannability Guardrails
- **Flexible Placement:** Drag, resize, and snap the QR code block anywhere on the canvas (corner badge on photo print, or centerpiece on a table card).
- **QR Styling:** Customize QR foreground/background colours, corner finder styles, and optional center logo/monogram.
- **Smart Scannability Validation:**
  - Enforce minimum physical/pixel size for reliable scanning.
  - Enforce mandatory quiet-zone margin around the QR code.
  - **Contrast Check:** Warn the user in real time if the chosen QR foreground vs. background colour contrast ratio is too low to scan reliably.
- **Live Preview & Publish:** Preview the template with sample guest photos and test-scan the QR before clicking **Publish to Booth & Gallery**.

---

## 5. Non-Functional Requirements

| Category | Requirement |
| :--- | :--- |
| **Performance** | Live camera preview at ≥30 FPS; photo composite + QR generation in <2 seconds after final shutter; Gallery initial load <2 seconds on 4G mobile. |
| **Reliability & Offline** | Module 01 must continue capturing and printing if internet disconnects, queuing cloud uploads automatically and syncing when online. |
| **Image Quality** | Print outputs rendered at 300 DPI; digital downloads preserved at ≥1920px on the long edge. |
| **Security & Privacy** | HTTPS everywhere; unguessable UUID/nanoid event & photo tokens; optional event PIN; host ability to disable public gallery or delete photos instantly. |
| **Compatibility** | Booth UI: Chrome/Edge on Windows/macOS/iPadOS. Guest Gallery: iOS Safari 15+, Android Chrome 100+. Designer: Desktop Chrome/Edge/Safari/Firefox. |

---

## 6. Core Data Model (Conceptual)

- **`Event`**: `id`, `slug`, `title`, `couple_names`, `event_date`, `pin_code` (nullable), `active_template_id`, `settings` (countdown, print limits, filters)
- **`Template`**: `id`, `event_id`, `type` (`frame` | `qr_card`), `dimensions`, `background_config`, `layers[]` (text, logo, photo_slot, qr_block), `published_at`
- **`PhotoSession`**: `id`, `event_id`, `qr_token`, `created_at`, `sync_status` (`pending` | `synced`)
- **`Photo`**: `id`, `session_id`, `event_id`, `raw_url`, `composited_url`, `thumb_url`, `favourite_count`, `is_hidden`, `created_at`
- **`PrintJob`**: `id`, `session_id`, `copies`, `status` (`queued` | `printing` | `completed` | `failed`), `created_at`

---

## 7. Success Metrics (KPIs)

- **QR Scan-to-Gallery Conversion:** ≥70% of booth sessions result in at least one QR scan.
- **Gallery Engagement:** Average ≥2 downloads or shares per scanned guest session.
- **Booth Uptime / Reliability:** ≥99.5% successful capture-to-QR completion rate during live events.
- **Template Setup Time:** Hosts/operators can customize and publish a branded template in <5 minutes.

---

## 8. Suggested Delivery Milestones

1. **Phase 1 — Core MVP:**
   - Module 01: Webcam capture, 1-shot & 4-shot strip, fixed overlay, countdown, local OS print, session QR generation.
   - Module 02: Real-time gallery grid, QR deep-link, single photo download, native share.
   - Module 03: Basic template editor (names, date, colour, background, QR placement + contrast check).
2. **Phase 2 — Enhanced Event Experience:**
   - Offline upload queue & auto-sync, guest favourites, bulk ZIP download, custom logo/monogram uploads, printable QR table card export (PDF/PNG).
3. **Phase 3 — Pro & Studio Features:**
   - Tethered DSLR support, silent thermal printer spooler integration, AI background removal/filters, multi-event agency dashboard, analytics.
