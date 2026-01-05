package com.example.gyrostreamer

import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Bundle
import android.os.SystemClock
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import okhttp3.*
import java.util.concurrent.atomic.AtomicBoolean

class MainActivity : AppCompatActivity(), SensorEventListener {

    private lateinit var txtWsUrl: EditText
    private lateinit var btnConnect: Button
    private lateinit var btnStartStop: Button
    private lateinit var txtStatus: TextView
    private lateinit var txtGyro: TextView

    private lateinit var sensorManager: SensorManager
    private var gyro: Sensor? = null

    private val okHttpClient = OkHttpClient()
    private var webSocket: WebSocket? = null

    private val isConnected = AtomicBoolean(false)
    private val isStreaming = AtomicBoolean(false)

    private var seq: Long = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        txtWsUrl = findViewById(R.id.txtWsUrl)
        btnConnect = findViewById(R.id.btnConnect)
        btnStartStop = findViewById(R.id.btnStartStop)
        txtStatus = findViewById(R.id.txtStatus)
        txtGyro = findViewById(R.id.txtGyro)

        // Put your PC IP here (NOT localhost)


        txtWsUrl.setText("ws://192.168.1.101:8000/ws/gyro")

        txtGyro.text = "Gyro (deg/s): -}"

        sensorManager = getSystemService(SENSOR_SERVICE) as SensorManager
        gyro = sensorManager.getDefaultSensor(Sensor.TYPE_GYROSCOPE)

        if (gyro == null) {
            txtStatus.text = "Status: Gyroscope not found!"
            btnConnect.isEnabled = false
            return
        }

        btnConnect.setOnClickListener {
            if (!isConnected.get()) connectWs() else disconnectWs()
        }

        btnStartStop.setOnClickListener {
            if (!isStreaming.get()) startStreaming() else stopStreaming()
        }
    }

    private fun connectWs() {
        val url = txtWsUrl.text.toString().trim()
        if (url.isEmpty()) {
            txtStatus.text = "Status: Enter WS URL"
            return
        }

        txtStatus.text = "Status: Connecting..."
        val request = Request.Builder().url(url).build()

        webSocket = okHttpClient.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                runOnUiThread {
                    isConnected.set(true)
                    btnConnect.text = "Disconnect"
                    btnStartStop.isEnabled = true
                    txtStatus.text = "Status: Connected"
                }
            }

            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                runOnUiThread {
                    isConnected.set(false)
                    btnConnect.text = "Connect"
                    btnStartStop.isEnabled = false
                    txtStatus.text = "Status: WS error: ${t.message}"
                }
            }

            override fun onClosed(ws: WebSocket, code: Int, reason: String) {
                runOnUiThread {
                    isConnected.set(false)
                    btnConnect.text = "Connect"
                    btnStartStop.isEnabled = false
                    txtStatus.text = "Status: Closed ($code): $reason"
                }
            }
        })
    }

    private fun disconnectWs() {
        stopStreaming()
        webSocket?.close(1000, "User disconnect")
        webSocket = null
        isConnected.set(false)
        btnConnect.text = "Connect"
        btnStartStop.isEnabled = false
        txtStatus.text = "Status: Disconnected"
    }

    private fun startStreaming() {
        if (!isConnected.get()) return
        if (isStreaming.get()) return

        seq = 0
        isStreaming.set(true)
        btnStartStop.text = "Stop"
        txtStatus.text = "Status: Streaming..."

        // Reasonable default ~50–100Hz depending on device
        //sensorManager.registerListener(this, gyro, SensorManager.SENSOR_DELAY_GAME)
        sensorManager.registerListener(this, gyro, 5000) // 5000 µs = 200 Hz request

        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun stopStreaming() {
        if (!isStreaming.get()) return
        isStreaming.set(false)
        btnStartStop.text = "Start"
        sensorManager.unregisterListener(this)
        if (isConnected.get()) txtStatus.text = "Status: Connected (not streaming)"
        window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (!isStreaming.get()) return
        if (event.sensor.type != Sensor.TYPE_GYROSCOPE) return

        val x = Math.toDegrees(event.values[0].toDouble())
        val y = Math.toDegrees(event.values[1].toDouble())
        val z = Math.toDegrees(event.values[2].toDouble())

        runOnUiThread {
            txtGyro.text = "Gyro (deg/s): x=${x.f2()}  y=${y.f2()}  z=${z.f2()}"
        }

        val tNs = SystemClock.elapsedRealtimeNanos()
        val json = """{"seq":${seq++},"t_ns":$tNs,"x":$x,"y":$y,"z":$z}"""
        webSocket?.send(json)
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) { }

    override fun onPause() {
        super.onPause()
        //stopStreaming()
    }

    private fun Double.f2(): String = String.format("%.2f", this)
}
