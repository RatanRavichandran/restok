package app.restok.widget

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Two separate files on purpose:
 *  - "settings": which Firebase project to talk to. Kept when the phone is signed out.
 *  - "session": refresh token (never the passcode), short-lived id token and the last list.
 */
object Store {
    private fun settingsFile(c: Context) = c.getSharedPreferences("settings", Context.MODE_PRIVATE)
    private fun p(c: Context) = c.getSharedPreferences("session", Context.MODE_PRIVATE)

    fun settings(c: Context): Settings? {
        val s = settingsFile(c)
        val apiKey = s.getString("apiKey", null) ?: return null
        return Settings(
            apiKey, s.getString("projectId", "")!!, s.getString("email", "")!!, s.getString("appUrl", "")!!
        )
    }

    fun saveSettings(c: Context, s: Settings) {
        settingsFile(c).edit()
            .putString("apiKey", s.apiKey).putString("projectId", s.projectId)
            .putString("email", s.email).putString("appUrl", s.appUrl)
            .apply()
    }

    fun isLoggedIn(c: Context) = !p(c).getString("refresh", null).isNullOrEmpty()
    fun refreshToken(c: Context) = p(c).getString("refresh", null)
    fun idToken(c: Context) = p(c).getString("idToken", null)
    fun idExpiry(c: Context) = p(c).getLong("idExp", 0L)

    fun saveTokens(c: Context, id: String, refresh: String, expiresInSec: Long) {
        p(c).edit()
            .putString("idToken", id)
            .putString("refresh", refresh)
            .putLong("idExp", System.currentTimeMillis() + expiresInSec * 1000)
            .apply()
    }

    /** Signs the phone out. Settings stay, so only the passcode has to be typed again. */
    fun signOut(c: Context) = p(c).edit().clear().apply()

    fun saveRows(c: Context, rows: List<Row>) {
        val a = JSONArray()
        rows.forEach { a.put(JSONObject().put("n", it.name).put("q", it.qty)) }
        p(c).edit().putString("rows", a.toString()).apply()
    }

    fun cachedRows(c: Context): List<Row> {
        val s = p(c).getString("rows", null) ?: return emptyList()
        val a = JSONArray(s)
        return (0 until a.length()).map { Row(a.getJSONObject(it).getString("n"), a.getJSONObject(it).getInt("q")) }
    }
}
