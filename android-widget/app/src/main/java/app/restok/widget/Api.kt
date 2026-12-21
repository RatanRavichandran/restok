package app.restok.widget

import android.content.Context
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/** Talks to Firebase Auth + Firestore over plain REST, so no Firebase SDK is needed. */
object Api {
    class WrongPasscode : Exception()
    class NeedLogin : Exception()

    private class Http(val code: Int, val body: String)

    private fun request(url: String, method: String, body: String? = null, type: String? = null, bearer: String? = null): Http {
        val c = URL(url).openConnection() as HttpURLConnection
        c.requestMethod = method
        c.connectTimeout = 10000
        c.readTimeout = 15000
        if (bearer != null) c.setRequestProperty("Authorization", "Bearer $bearer")
        if (body != null) {
            c.doOutput = true
            c.setRequestProperty("Content-Type", type ?: "application/json")
            c.outputStream.use { it.write(body.toByteArray()) }
        }
        val code = c.responseCode
        val stream = if (code in 200..299) c.inputStream else c.errorStream
        val text = stream?.bufferedReader()?.use { it.readText() } ?: ""
        c.disconnect()
        return Http(code, text)
    }

    /** Called once from the setup screen. The passcode is used here and then thrown away. */
    fun signIn(c: Context, passcode: String) {
        val body = JSONObject()
            .put("email", Config.HOUSEHOLD_EMAIL)
            .put("password", passcode)
            .put("returnSecureToken", true).toString()
        val r = request(
            "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${Config.API_KEY}",
            "POST", body
        )
        if (r.code in 400..499) throw WrongPasscode()
        if (r.code !in 200..299) throw IOException("HTTP ${r.code}")
        val j = JSONObject(r.body)
        Store.saveTokens(c, j.getString("idToken"), j.getString("refreshToken"), j.getString("expiresIn").toLong())
    }

    @Synchronized
    private fun token(c: Context): String {
        val cached = Store.idToken(c)
        if (cached != null && Store.idExpiry(c) - System.currentTimeMillis() > 60_000) return cached
        val refresh = Store.refreshToken(c) ?: throw NeedLogin()
        val form = "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refresh, "UTF-8")
        val r = request(
            "https://securetoken.googleapis.com/v1/token?key=${Config.API_KEY}",
            "POST", form, "application/x-www-form-urlencoded"
        )
        if (r.code in 400..499) { Store.clear(c); throw NeedLogin() } // passcode was changed / user removed
        if (r.code !in 200..299) throw IOException("HTTP ${r.code}")
        val j = JSONObject(r.body)
        Store.saveTokens(c, j.getString("id_token"), j.getString("refresh_token"), j.getString("expires_in").toLong())
        return j.getString("id_token")
    }

    /** Unchecked items, oldest first. */
    fun fetchOpenItems(c: Context): List<Row> {
        val tok = token(c)
        val found = ArrayList<Pair<String, Row>>()
        var page: String? = null
        do {
            var url = "https://firestore.googleapis.com/v1/projects/${Config.PROJECT_ID}/databases/(default)/documents/items?pageSize=300"
            if (page != null) url += "&pageToken=" + URLEncoder.encode(page, "UTF-8")
            val r = request(url, "GET", bearer = tok)
            if (r.code == 401 || r.code == 403) { Store.clear(c); throw NeedLogin() }
            if (r.code !in 200..299) throw IOException("HTTP ${r.code}")
            val j = JSONObject(r.body)
            val docs = j.optJSONArray("documents")
            if (docs != null) for (i in 0 until docs.length()) {
                val f = docs.getJSONObject(i).optJSONObject("fields") ?: continue
                if (f.optJSONObject("checked")?.optBoolean("booleanValue", false) == true) continue
                val name = f.optJSONObject("name")?.optString("stringValue", "") ?: ""
                if (name.isEmpty()) continue
                val qty = f.optJSONObject("qty")?.optString("integerValue", "1")?.toIntOrNull() ?: 1
                val added = f.optJSONObject("addedAt")?.optString("timestampValue", "") ?: ""
                found.add(added to Row(name, qty))
            }
            page = j.optString("nextPageToken", "").ifEmpty { null }
        } while (page != null)
        return found.sortedBy { it.first }.map { it.second }
    }
}
