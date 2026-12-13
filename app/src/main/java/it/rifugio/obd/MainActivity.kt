package it.rifugio.obd

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.widget.*
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

@SuppressLint("MissingPermission")
class MainActivity : AppCompatActivity() {
    private lateinit var logView: TextView
    private lateinit var spinner: Spinner
    private var devices: List<BluetoothDevice> = emptyList()
    private var transport: Transport? = null
    private var elm: Elm327? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(24, 24, 24, 24) }
        spinner = Spinner(this)
        val bClassic = Button(this).apply { text = "Connetti (Bluetooth classico)"; setOnClickListener { connect(false) } }
        val bBle = Button(this).apply { text = "Connetti (BLE 4.0/5.0)"; setOnClickListener { connect(true) } }
        val bRead = Button(this).apply { text = "Test lettura (tensione, PID, giri, DTC)"; setOnClickListener { runRead() } }
        val bClear = Button(this).apply { text = "Cancella codici errore (scrittura)"; setOnClickListener { confirmClear() } }
        logView = TextView(this).apply { typeface = android.graphics.Typeface.MONOSPACE; textSize = 12f }
        listOf(spinner, bClassic, bBle, bRead, bClear).forEach(root::addView)
        root.addView(ScrollView(this).apply { addView(logView) })
        setContentView(root)
        ensurePermissions()
    }

    private fun log(s: String) = runOnUiThread { logView.append(s + "\n") }

    private fun ensurePermissions() {
        val perms = if (Build.VERSION.SDK_INT >= 31)
            arrayOf(Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN)
        else arrayOf(Manifest.permission.ACCESS_FINE_LOCATION)
        if (perms.any { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }) requestPermissions(perms, 1)
        else loadDevices()
    }

    override fun onRequestPermissionsResult(c: Int, p: Array<out String>, r: IntArray) { loadDevices() }

    /** Mostra i dispositivi già associati (accoppia prima l'adattatore dalle impostazioni Bluetooth, PIN di solito 1234 o 0000). */
    private fun loadDevices() {
        val ad: BluetoothAdapter = (getSystemService(BLUETOOTH_SERVICE) as BluetoothManager).adapter
        devices = ad.bondedDevices.toList()
        spinner.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, devices.map { "${it.name} (${it.address})" })
        if (devices.isEmpty()) log("Nessun dispositivo associato. Associa l'adattatore dalle impostazioni Bluetooth.")
    }

    private fun connect(ble: Boolean) {
        val d = devices.getOrNull(spinner.selectedItemPosition) ?: return log("Seleziona un dispositivo")
        transport?.close()
        val t: Transport = if (ble) BleTransport(this, d) else ClassicTransport(d)
        lifecycleScope.launch {
            try {
                log("Connessione a ${d.name}...")
                t.connect()
                transport = t
                val e = Elm327(t, ::log); elm = e
                log("ELM: ${e.init()}")
                log("Protocollo: ${e.protocol()}")
                log("Connesso.")
            } catch (ex: Exception) { log("ERRORE: ${ex.message}"); t.close() }
        }
    }

    private fun runRead() {
        val e = elm ?: return log("Non connesso")
        lifecycleScope.launch {
            try {
                log("Tensione: ${e.voltage()}")
                log("PID supportati: ${e.readSupportedPids()}")
                log("Giri motore: ${e.rpm()}  Temp. liquido: ${e.coolantTemp()}")
                log("DTC: ${e.readDtc()}")
            } catch (ex: Exception) { log("ERRORE: ${ex.message}") }
        }
    }

    private fun confirmClear() {
        val e = elm ?: return log("Non connesso")
        AlertDialog.Builder(this)
            .setTitle("Cancellare i codici errore?")
            .setMessage("Cancella anche i dati di freeze frame e resetta i monitor di emissione. Chiave su ON, preferibilmente motore spento.")
            .setPositiveButton("Cancella") { _, _ -> lifecycleScope.launch { log("Risposta: ${e.clearDtc()}") } }
            .setNegativeButton("Annulla", null).show()
    }

    override fun onDestroy() { transport?.close(); super.onDestroy() }
}
