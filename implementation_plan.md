# Implementation Plan - Premium Spin Wheel with Real-time Join

## 1. Project Structure
- `index.html`: The Host interface (Spin Wheel, QR Code, Timer).
- `join.html`: The Participant interface (Join form, Win notification).
- `style.css`: Premium aesthetics (Dark mode, glassmorphism, animations).
- `app.js`: Logic for PeerJS connection, sound effects, and spin wheel physics.

## 2. Key Features
- **Real-time Joining**: Uses PeerJS for P2P connection (no backend required).
- **QR Code**: Automatically generated for participants to scan.
- **Unique Users**: Host validates name uniqueness.
- **Join Timer**: Adjustable window for joining.
- **Sound Effects**: 
  - Ticking sound during spin.
  - Fanfare sound for winning.
- **Winner Notification**:
  - Vibration API for "shaking" effect on mobile.
  - Sound on winner's device.

## 3. Libraries (via CDN)
- `PeerJS`: For P2P communication.
- `QRCode.js`: For generating the join link.
- `CanvasConfetti`: For celebration effects.

## 4. Aesthetics
- Modern dark theme with HSL colors.
- Smooth canvas-based wheel rotation with easing.
- Glassmorphic UI elements.
