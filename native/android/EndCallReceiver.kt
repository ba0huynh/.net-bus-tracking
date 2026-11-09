package com.jobfling.jobfling

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.database.sqlite.SQLiteDatabase
import android.util.Log
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

/**
 * Ends the call server-side when the user declines from the Android call
 * notification while the app is not running.
 *
 * Declining a call never starts a React context — Telecom handles it entirely
 * natively — so the JS `addCallEndedListener` that normally calls the API is not
 * there to run. expo-callkit-telecom broadcasts events it could not deliver to
 * JS, and this receiver is registered for them through the `androidEventReceiver`
 * plugin prop.
 *
 * The API call is duplicated here rather than shared with the JS client because
 * there is no JS runtime to share with.
 */
class EndCallReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "EndCallReceiver"
        private const val EVENT_CALL_ENDED = "onCallEnded"

        /** Written into the manifest at build time by `withEndCallReceiver.js`. */
        private const val META_API_URL = "com.jobfling.API_URL"

        /** AsyncStorage's SQLite database — where the session token lives. */
        private const val STORAGE_DB = "RKStorage"
        private const val STORAGE_TABLE = "catalystLocalStorage"
        private const val TOKEN_KEY = "auth_token"
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.getStringExtra("eventName") != EVENT_CALL_ENDED) return

        val payload = intent.getStringExtra("payload") ?: return
        val call = parseCall(payload) ?: return

        val apiUrl = readApiUrl(context)
        if (apiUrl.isNullOrBlank()) {
            Log.w(TAG, "No API url in the manifest — cannot end the call server-side")
            return
        }

        val token = readAuthToken(context)
        if (token.isNullOrBlank()) {
            Log.w(TAG, "No stored session — cannot end the call server-side")
            return
        }

        // onReceive must return quickly, and the process may be killed as soon as
        // it does; goAsync keeps it alive for the request.
        val pending = goAsync()
        Thread {
                try {
                    postEndCall(apiUrl, token, call)
                } catch (error: Throwable) {
                    Log.w(TAG, "Failed to end call: ${error.message}")
                } finally {
                    pending.finish()
                }
            }
            .start()
    }

    private data class EndedCall(val chatId: String, val serverCallId: String?)

    /** Pulls the chat out of `{ id, session: { incomingCallEvent: {...} } }`. */
    private fun parseCall(payload: String): EndedCall? {
        return try {
            val event =
                JSONObject(payload)
                    .optJSONObject("session")
                    ?.optJSONObject("incomingCallEvent")
                    ?: return null

            val serverCallId = event.optString("serverCallId").ifBlank { null }
            val chatId =
                event.optJSONObject("metadata")?.optString("chatId")?.ifBlank { null }
                    ?: serverCallId
                    ?: return null

            EndedCall(chatId = chatId, serverCallId = serverCallId)
        } catch (error: Throwable) {
            Log.w(TAG, "Unparseable call payload: ${error.message}")
            null
        }
    }

    private fun readApiUrl(context: Context): String? =
        try {
            context.packageManager
                .getApplicationInfo(context.packageName, PackageManager.GET_META_DATA)
                .metaData
                ?.getString(META_API_URL)
        } catch (error: Throwable) {
            null
        }

    /**
     * Reads the token straight out of AsyncStorage's database. Read-only, and the
     * same key `storage.helper.ts` writes.
     */
    private fun readAuthToken(context: Context): String? {
        var db: SQLiteDatabase? = null
        return try {
            db =
                SQLiteDatabase.openDatabase(
                    context.getDatabasePath(STORAGE_DB).path,
                    null,
                    SQLiteDatabase.OPEN_READONLY,
                )
            db.query(STORAGE_TABLE, arrayOf("value"), "key = ?", arrayOf(TOKEN_KEY), null, null, null)
                .use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else null }
        } catch (error: Throwable) {
            Log.w(TAG, "Could not read the stored session: ${error.message}")
            null
        } finally {
            db?.close()
        }
    }

    private fun postEndCall(apiUrl: String, token: String, call: EndedCall) {
        val url = URL("${apiUrl.trimEnd('/')}/chats/${call.chatId}/end-call")
        val connection = (url.openConnection() as HttpURLConnection)

        try {
            connection.requestMethod = "POST"
            connection.connectTimeout = 10_000
            connection.readTimeout = 10_000
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            connection.setRequestProperty("Authorization", "Bearer $token")

            val body =
                JSONObject().apply {
                    put("reason", "declined")
                    call.serverCallId?.let { put("serverCallId", it) }
                }

            OutputStreamWriter(connection.outputStream).use { it.write(body.toString()) }

            Log.d(TAG, "Ended call ${call.chatId} - status: ${connection.responseCode}")
        } finally {
            connection.disconnect()
        }
    }
}
