from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
import json

app = FastAPI()
app.mount("/static", StaticFiles(directory="app/static"), name="static")

clients: set[WebSocket] = set()

@app.get("/")
async def index():
    with open("app/static/index.html", "r", encoding="utf-8") as f:
        return HTMLResponse(f.read())

@app.websocket("/ws/gyro")
async def gyro_ws(ws: WebSocket):
    await ws.accept()
    clients.add(ws)
    print("Client connected. Total:", len(clients))

    try:
        while True:
            data = await ws.receive_text()

            # log on terminal
            try:
                obj = json.loads(data)
                print(obj)
            except Exception:
                print("RAW:", data)

            # broadcast to everyone (dashboard will get it in onmessage)
            dead = []
            for c in clients:
                try:
                    await c.send_text(data)
                except Exception:
                    dead.append(c)

            for d in dead:
                clients.discard(d)

    except WebSocketDisconnect:
        clients.discard(ws)
        print("Client disconnected. Total:", len(clients))
