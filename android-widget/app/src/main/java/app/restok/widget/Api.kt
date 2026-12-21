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
    class BadApiKey : Exception()
    class BadProject : Exception()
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

    private fun itemsUrl(s: Settings) =
        "https://firestore.googleapis.com/v1/projects/${s.projectId}/databases/(default)/documents/items"

    /**
     * Called from the setup screen. The passcode is used here and then thrown away.
     * Nothing is saved unless both the login and the database read work.
     */
    fun signIn(c: Context, s: Settings, passcode: String) {
        val body = JSONObject()
            .put("email", s.email)
            .put("password", passcode)
            .put("returnSecureToken", true).toString()
        val r = request(
            "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${s.apiKey}",
            "POST", body
        )
        if (r.body.contains("API key not valid")) throw BadApiKey()
        if (Settings.isLoginRejected(r.code)) throw WrongPasscode()
        if (r.code !in 200..299) throw IOException("HTTP ${r.code}")
        val j = JSONObject(r.body)

        val check = request("${itemsUrl(s)}?pageSize=1", "GET", bearer = j.getString("idToken"))
        if (check.code in 400..499 && check.code != 429) throw BadProject()
        if (check.code !in 200..299) throw IOException("HTTP ${check.code}")

        Store.signOut(c) // drop anything cached from a previous project
        Store.saveSettings(c, s)
        Store.saveTokens(c, j.getString("idToken"), j.getString("refreshToken"), j.getString("expiresIn").toLong())
    }

    @Synchronized
    private fun token(c: Context, s: Settings): String {
        val cached = Store.idToken(c)
        if (cached != null && Store.idExpiry(c) - System.currentTimeMillis() > 60_000) return cached
        val refresh = Store.refreshToken(c) ?: throw NeedLogin()
        val form = "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refresh, "UTF-8")
        val r = request(
            "https://securetoken.googleapis.com/v1/token?key=${s.apiKey}",
            "POST", form, "application/x-www-form-urlencoded"
        )
        // The passcode was changed or the user removed.
        if (Settings.isLoginRejected(r.code)) { Store.signOut(c); throw NeedLogin() }
        if (r.code !in 200..299) throw IOException("HTTP ${r.code}")
        val j = JSONObject(r.body)
        Store.saveTokens(c, j.getString("id_token"), j.getString("refresh_token"), j.getString("expires_in").toLong())
        return j.getString("id_token")
    }

    /** Unchecked items, oldest first. */
    fun fetchOpenItems(c: Context): List<Row> {
        val s = Store.settings(c) ?: throw NeedLogin()
        val tok = token(c, s)
        val found = ArrayList<FirestoreItems.Item>()
        var page: String? = null
        do {
            var url = "${itemsUrl(s)}?pageSize=300"
            if (page != null) url += "&pageToken=" + URLEncoder.encode(page, "UTF-8")
            val r = request(url, "GET", bearer = tok)
            if (r.code == 401 || r.code == 403) { Store.signOut(c); throw NeedLogin() }
            if (r.code !in 200..299) throw IOException("HTTP ${r.code}")
            val parsed = FirestoreItems.parse(r.body)
            found.addAll(parsed.items)
            page = parsed.nextPageToken
        } while (page != null)
        return FirestoreItems.oldestFirst(found)
    }
}
