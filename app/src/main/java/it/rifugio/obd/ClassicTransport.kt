package it.rifugio.obd

import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothSocket
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.util.UUID

@SuppressLint("MissingPermission")
class ClassicTransport(private val device: BluetoothDevice) : Transport {
    private var socket: BluetoothSocket? = null
    private val spp = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

    override suspend fun connect() = withContext(Dispatchers.IO) {
        val s = device.createRfcommSocketToServiceRecord(spp)
        s.connect()
        socket = s
    }

    override suspend fun write(data: ByteArray) = withContext(Dispatchers.IO) {
        socket!!.outputStream.apply { write(data); flush() }
    }

    override suspend fun readUntilPrompt(timeoutMs: Long): String = withContext(Dispatchers.IO) {
        val input = socket!!.inputStream
        val sb = StringBuilder()
        withTimeoutOrNull(timeoutMs) {
            while (true) {
                if (input.available() > 0) {
                    val c = input.read().toChar()
                    if (c == '>') break
                    sb.append(c)
                } else kotlinx.coroutines.delay(10)
            }
        }
        sb.toString()
    }

    override fun close() { runCatching { socket?.close() } }
}
