package it.rifugio.obd

import android.annotation.SuppressLint
import android.bluetooth.*
import android.content.Context
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.withTimeoutOrNull
import java.util.UUID

/** Adattatori "Bluetooth 4.0/5.0" tipo Vgate/Veepeak/OBDLink CX: GATT con una caratteristica notify + una write. */
@SuppressLint("MissingPermission")
class BleTransport(private val ctx: Context, private val device: BluetoothDevice) : Transport {
    private var gatt: BluetoothGatt? = null
    private var writeChar: BluetoothGattCharacteristic? = null
    private val rx = Channel<Char>(Channel.UNLIMITED)
    private val connected = CompletableDeferred<Unit>()
    private val servicesFound = CompletableDeferred<Unit>()
    private val descWritten = CompletableDeferred<Unit>()
    private var writeDone: CompletableDeferred<Unit>? = null
    private var mtu = 20

    private val cb = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
            if (newState == BluetoothProfile.STATE_CONNECTED) g.requestMtu(185)
            else if (!connected.isCompleted) connected.completeExceptionally(Exception("BLE disconnesso (status $status)"))
        }
        override fun onMtuChanged(g: BluetoothGatt, m: Int, status: Int) {
            if (status == BluetoothGatt.GATT_SUCCESS) mtu = m - 3
            connected.complete(Unit); g.discoverServices()
        }
        override fun onServicesDiscovered(g: BluetoothGatt, status: Int) { servicesFound.complete(Unit) }
        override fun onDescriptorWrite(g: BluetoothGatt, d: BluetoothGattDescriptor, status: Int) { descWritten.complete(Unit) }
        override fun onCharacteristicWrite(g: BluetoothGatt, c: BluetoothGattCharacteristic, status: Int) { writeDone?.complete(Unit) }
        @Deprecated("API < 33")
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic) {
            c.value?.forEach { rx.trySend(it.toInt().toChar()) }
        }
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic, v: ByteArray) {
            v.forEach { rx.trySend(it.toInt().toChar()) }
        }
    }

    override suspend fun connect() {
        gatt = device.connectGatt(ctx, false, cb, BluetoothDevice.TRANSPORT_LE)
        withTimeoutOrNull(10_000) { connected.await() } ?: error("Timeout connessione BLE")
        withTimeoutOrNull(10_000) { servicesFound.await() } ?: error("Timeout scoperta servizi")
        val g = gatt!!
        // Cerca una caratteristica notify/indicate (RX) e una scrivibile (TX) fra i servizi non standard.
        var notifyC: BluetoothGattCharacteristic? = null
        for (s in g.services) {
            if (s.uuid.toString().startsWith("00001800") || s.uuid.toString().startsWith("00001801")) continue
            for (c in s.characteristics) {
                val p = c.properties
                if (notifyC == null && (p and (BluetoothGattCharacteristic.PROPERTY_NOTIFY or BluetoothGattCharacteristic.PROPERTY_INDICATE)) != 0) notifyC = c
                if (writeChar == null && (p and (BluetoothGattCharacteristic.PROPERTY_WRITE or BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE)) != 0) writeChar = c
            }
        }
        val n = notifyC ?: error("Nessuna caratteristica notify trovata")
        writeChar ?: error("Nessuna caratteristica write trovata")
        g.setCharacteristicNotification(n, true)
        n.getDescriptor(UUID_CCCD)?.let {
            it.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
            g.writeDescriptor(it)
            withTimeoutOrNull(5_000) { descWritten.await() }
        }
    }

    override suspend fun write(data: ByteArray) {
        val c = writeChar!!
        for (chunk in data.toList().chunked(mtu)) {
            writeDone = CompletableDeferred()
            c.value = chunk.toByteArray()
            c.writeType = if (c.properties and BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE != 0)
                BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE else BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
            gatt!!.writeCharacteristic(c)
            withTimeoutOrNull(2_000) { writeDone!!.await() }
        }
    }

    override suspend fun readUntilPrompt(timeoutMs: Long): String {
        val sb = StringBuilder()
        withTimeoutOrNull(timeoutMs) {
            while (true) { val c = rx.receive(); if (c == '>') break; sb.append(c) }
        }
        return sb.toString()
    }

    override fun close() { runCatching { gatt?.close() } }

    companion object { val UUID_CCCD: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb") }
}
