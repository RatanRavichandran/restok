package app.restok.widget

/** The four values that point the widget at a household's own Firebase project. None are secret. */
data class Settings(val apiKey: String, val projectId: String, val email: String, val appUrl: String) {
    enum class Field { API_KEY, PROJECT_ID, EMAIL, APP_URL }

    /** Fields that are missing or obviously wrong. */
    fun problems(): List<Field> = buildList {
        if (!apiKey.matches(Regex("[A-Za-z0-9_-]+"))) add(Field.API_KEY)
        if (!projectId.matches(Regex("[a-z0-9-]+"))) add(Field.PROJECT_ID)
        if (!email.matches(Regex("[^@\\s]+@[^@\\s]+\\.[^@\\s]+"))) add(Field.EMAIL)
        if (!appUrl.matches(Regex("https://[A-Za-z0-9.-]+(:\\d+)?(/.*)?"))) add(Field.APP_URL)
    }

    companion object {
        /** Tidies what people paste: stray spaces, a missing "https://", a tags page address. */
        fun from(apiKey: String, projectId: String, email: String, appUrl: String): Settings {
            var url = appUrl.trim()
            if (url.isNotEmpty() && "://" !in url) url = "https://$url"
            url = url.substringBefore('?').substringBefore('#').removeSuffix("/")
                .removeSuffix("/tags.html").removeSuffix("/index.html")
            return Settings(apiKey.trim(), projectId.trim(), email.trim(), url)
        }

        /** Rate limits and server errors are temporary; only these mean the login is no longer valid. */
        fun isLoginRejected(code: Int) = code == 400 || code == 401 || code == 403
    }
}
