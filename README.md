# Il Rifugio — OBD2 per Alfa Romeo Giulia 2.2 (2016)

App Android (Kotlin) per adattatore ELM327 Bluetooth.

**Fase 1 (attuale):** connessione all'adattatore, init ELM327, lettura (tensione, PID, giri, DTC), cancellazione DTC (Mode 04).
Supporta Bluetooth classico (SPP) e BLE (con scansione e scelta del dispositivo): se "Bluetooth 4.0/5.0" e non si associa dalle impostazioni, usa "Cerca dispositivi BLE".

Uso: associa l'adattatore dalle impostazioni Android, chiave su ON, apri l'app, scegli il dispositivo e "Connetti".
Build: apri in Android Studio (o `gradle assembleDebug`, serve Android SDK).

Prossimi passi: dashboard, poi comandi UDS verso le altre centraline (ABS, airbag, cambio) con intestazioni CAN specifiche.
