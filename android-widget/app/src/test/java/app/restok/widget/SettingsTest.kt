package app.restok.widget

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SettingsTest {
    private val good = Settings.from(" key-1 ", " demo-proj ", " home@example.com ", "demo-proj.web.app/")

    @Test fun trimsPastedValuesAndCompletesTheAppAddress() {
        assertEquals(Settings("key-1", "demo-proj", "home@example.com", "https://demo-proj.web.app"), good)
        assertTrue(good.problems().isEmpty())
    }

    @Test fun dropsTagPageAndQueryFromAPastedAddress() {
        assertEquals("https://a.example", Settings.from("k", "p", "a@b.co", "https://a.example/tags.html?add=x").appUrl)
    }

    @Test fun namesEveryMissingOrWrongField() {
        val problems = Settings.from("", "My Project", "nope", "http://plain.example").problems()
        assertEquals(
            listOf(Settings.Field.API_KEY, Settings.Field.PROJECT_ID, Settings.Field.EMAIL, Settings.Field.APP_URL),
            problems,
        )
    }

    @Test fun onlyARejectedLoginSignsThePhoneOut() {
        assertTrue(Settings.isLoginRejected(400))
        assertTrue(Settings.isLoginRejected(403))
        assertFalse(Settings.isLoginRejected(429)) // rate limited: try again later
        assertFalse(Settings.isLoginRejected(500))
    }
}
