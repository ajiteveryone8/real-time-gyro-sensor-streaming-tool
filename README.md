# Real-Time Gyro Sensor Streaming Tool

A lightweight utility for accessing **mobile gyroscope sensor data** and streaming it to a **PC in real time** for visualization, inspection, and logging.

This project is designed to remove dependency on third-party gyro apps and enable a **PC-centric workflow** where the phone acts only as a sensor node.

---

## Minimal Architecture Diagram

```
+-----------------------+        WebSocket        +-----------------------------+
|                       |  (real-time, low-lat)  |                             |
|   Android Phone       | ---------------------> |        PC Dashboard          |
|   (Gyro Sensor)       |                        |   (Visualization & Logging) |
|                       | <--------------------- |                             |
+-----------------------+     Control / Status   +-----------------------------+
        |
        |  Gyroscope (rad/s)
        v
  Conversion to deg/s
```

**Conceptual model**
- Phone = sensor node only
- PC = control, visualization, logging, analysis

---

## Motivation

In many engineering, testing, and validation scenarios, mobile gyroscope data is required to measure **rotational speed** or analyze motion behavior.

However, commonly available third-party gyro applications have several limitations:

- Limited control over sampling rate and data format
- Do not reliably work across all devices or regions
- Restricted access to raw sensor data
- No direct way to stream data to a PC
- Manual interaction required after every test (reset, restart, export)
- Difficult to integrate into repeatable or automated workflows

This tool was built to address those gaps.

---

## What This Tool Provides

- Direct access to **mobile gyroscope sensor data**
- Real-time streaming from phone to PC using **WebSocket**
- High-frequency data streaming (up to ~200 Hz, device dependent)
- Gyro data converted and transmitted in **degree/sec**
- Live visualization on PC with scrolling time window
- Pause, zoom, pan, and inspect historical data
- Freedom to log, analyze, and extend data processing on the PC
- No dependency on closed or third-party applications

---

## System Overview

The project consists of **two equal components**:

### 1. Android Application (GyroStreamer)
- Runs on an Android phone
- Reads the device gyroscope sensor
- Converts angular velocity from rad/sec to **deg/sec**
- Streams data over WebSocket
- Designed for long-running sessions
- Treats the phone purely as a **sensor device**

### 2. PC Dashboard
- Runs a WebSocket server
- Receives gyro data from the phone
- Displays live scrolling charts
- Adjustable time window (e.g. 10–30 seconds)
- Pause / resume data view
- Zoom, pan, and hover inspection
- Supports logging and further analysis

---

## Repository Structure

```
real-time-gyro-sensor-streaming-tool/
├── GyroStreamer/         # Android GyroStreamer application
├── gyro_dashboard_pc/    # PC WebSocket server and live dashboard
└── README.md
```

---

## Build & Run

### Android App (GyroStreamer)

#### Prerequisites
- Android Studio (latest stable)
- Android phone with gyroscope sensor
- USB debugging enabled (or wireless debugging)
- Phone and PC connected to the same network

#### Build & Install
1. Open **Android Studio**
2. Open the project located in `android/`
3. Allow Gradle to sync and download dependencies
4. Connect the Android phone (USB or wireless debugging)
5. Click **Run** to install the app on the phone

#### Runtime Usage
- Enter the PC WebSocket URL in the app  
  Example:
  ```
  ws://<PC-IP>:8000/ws/gyro
  ```
- Start streaming
- Gyro values are transmitted in **degree/sec**
- Keep the app in foreground (or disable battery optimization for long sessions)

---

### PC Dashboard

#### Prerequisites
- Python 3.9 or newer
- Modern web browser (Chrome / Edge / Firefox)
- Phone and PC on the same network

#### Setup
1. Navigate to the `pc-dashboard/` directory
2. (Optional) Create and activate a virtual environment
   ```bash
   python -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   ```
3. Install dependencies
   ```bash
   pip install -r requirements.txt
   ```

#### Run
Start the dashboard server:
```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

Open a browser and navigate to:
```
http://<PC-IP>:8000
```

The dashboard will display live gyro data once the Android app connects.

---

## Typical Workflow

1. Start the PC dashboard server
2. Note the PC IP address
3. Launch the Android app
4. Enter the WebSocket URL pointing to the PC
5. Start streaming gyro data
6. Inspect, pause, zoom, and log data from the PC dashboard

---

## Example Use Cases

- Measuring rotational speed of a rotating system
- Engineering test-bench validation
- Motion analysis and debugging
- Real-time sensor data inspection
- Logging gyro data for offline analysis

---

## Design Philosophy

- **Open and extensible**
- **PC-centric workflow**
- **Repeatable testing**
- **Clear separation of concerns**
  - Phone = sensing
  - PC = control & analysis

---

## Notes

- Gyro sampling rate depends on device hardware
- WebSocket communication requires phone and PC on the same network
- Intended for engineering and testing workflows

---

## License

MIT License.
