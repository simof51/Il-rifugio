package it.rifugio.obd

class Elm327(private val t: Transport, private val log: (String) -> Unit) {

    /** Invia un comando e restituisce la risposta ripulita (righe, senza echo). */
    suspend fun send(cmd: String, timeoutMs: Long = 4000): String {
        log("> $cmd")
        t.write("$cmd\r".toByteArray())
        val raw = t.readUntilPrompt(timeoutMs)
        val clean = raw.replace("\r", "\n").lines().map { it.trim() }.filter { it.isNotEmpty() && it != cmd }.joinToString("\n")
        log("< ${clean.replace("\n", " | ")}")
        return clean
    }

    /** Inizializzazione: reset, no echo, no spazi, header ON (serve per distinguere le centraline), protocollo automatico. */
    suspend fun init(): String {
        send("ATZ", 6000)
        for (c in listOf("ATE0", "ATL0", "ATS0", "ATH1", "ATSP0")) send(c)
        val ver = send("ATI")
        return ver
    }

    suspend fun voltage() = send("ATRV")
    suspend fun protocol() = send("ATDP")

    /** Test di lettura: PID supportati 01 00. Verifica che l'ECU risponda. */
    suspend fun readSupportedPids(): String = send("0100", 10_000)

    suspend fun rpm(): Int? = pid("010C")?.let { (it[0] * 256 + it[1]) / 4 }
    suspend fun coolantTemp(): Int? = pid("0105")?.let { it[0] - 40 }

    /** Restituisce i byte dati del primo frame di risposta al PID, o null. */
    private suspend fun pid(cmd: String): List<Int>? {
        val resp = send(cmd)
        val hdr = "4" + cmd[1] + cmd.substring(2)
        val line = resp.lines().firstOrNull { it.contains(hdr) } ?: return null
        val bytes = line.substring(line.indexOf(hdr) + hdr.length).chunked(2).mapNotNull { it.toIntOrNull(16) }
        return bytes.ifEmpty { null }
    }

    /** Mode 03: codici errore memorizzati (solo motore/OBD standard). */
    suspend fun readDtc(): String = send("03", 8000)

    /** Mode 04: cancella DTC e spegne la MIL. Azione di scrittura: chiamare solo dopo conferma utente. */
    suspend fun clearDtc(): String = send("04", 8000)
}
