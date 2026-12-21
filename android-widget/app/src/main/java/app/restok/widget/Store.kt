package app.restok.widget

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class Row(val name: String, val qty: Int)

/** Keeps only a refresh token (never the passcode), the short-lived id token, and the last list. */
object Store {
    private fun p(c: Context) = c.getSharedPreferences("restok", Context.MODE_PRIVATE)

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

    fun clear(c: Context) = p(c).edit().clear().apply()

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
