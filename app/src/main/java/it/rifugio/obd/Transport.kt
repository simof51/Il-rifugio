package it.rifugio.obd

/** Canale grezzo verso l'adattatore ELM327 (classico o BLE). */
interface Transport {
    suspend fun connect()
    suspend fun write(data: ByteArray)
    /** Legge fino al prompt '>' dell'ELM327 o timeout. Restituisce il testo senza '>'. */
    suspend fun readUntilPrompt(timeoutMs: Long): String
    fun close()
}
