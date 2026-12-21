package app.restok.widget

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import kotlin.concurrent.thread

/**
 * Opened from the launcher icon, the widget header, or a list row.
 * Not signed in            -> setup form.
 * Signed in, from widget   -> opens the web app.
 * Signed in, from launcher -> small screen to open the list or change settings.
 */
class SetupActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val settings = Store.settings(this)
        val signedIn = settings != null && Store.isLoggedIn(this)

        if (signedIn && intent.action != Intent.ACTION_MAIN) {
            openList(settings!!)
            finish()
            return
        }
        setContentView(R.layout.activity_setup)
        findViewById<View>(R.id.signed_in).visibility = if (signedIn) View.VISIBLE else View.GONE
        findViewById<View>(R.id.form).visibility = if (signedIn) View.GONE else View.VISIBLE

        val fields = mapOf(
            Settings.Field.API_KEY to findViewById<EditText>(R.id.api_key),
            Settings.Field.PROJECT_ID to findViewById(R.id.project_id),
            Settings.Field.EMAIL to findViewById(R.id.email),
            Settings.Field.APP_URL to findViewById(R.id.app_url),
        )
        settings?.let {
            fields.getValue(Settings.Field.API_KEY).setText(it.apiKey)
            fields.getValue(Settings.Field.PROJECT_ID).setText(it.projectId)
            fields.getValue(Settings.Field.EMAIL).setText(it.email)
            fields.getValue(Settings.Field.APP_URL).setText(it.appUrl)
        }

        findViewById<Button>(R.id.open_list).setOnClickListener { settings?.let(::openList) }
        findViewById<Button>(R.id.change).setOnClickListener {
            findViewById<View>(R.id.signed_in).visibility = View.GONE
            findViewById<View>(R.id.form).visibility = View.VISIBLE
        }

        val pass = findViewById<EditText>(R.id.pass)
        val err = findViewById<TextView>(R.id.err)
        val go = findViewById<Button>(R.id.go)
        go.setOnClickListener {
            fun text(f: Settings.Field) = fields.getValue(f).text.toString()
            val entered = Settings.from(
                text(Settings.Field.API_KEY), text(Settings.Field.PROJECT_ID),
                text(Settings.Field.EMAIL), text(Settings.Field.APP_URL),
            )
            val problems = entered.problems()
            fields.forEach { (field, box) -> box.error = if (field in problems) getString(R.string.check_this) else null }
            val p = pass.text.toString()
            if (problems.isNotEmpty() || p.isEmpty()) return@setOnClickListener

            go.isEnabled = false
            err.text = ""
            thread {
                val failure = try {
                    Api.signIn(this, entered, p)
                    null
                } catch (e: Api.WrongPasscode) {
                    R.string.wrong_passcode
                } catch (e: Api.BadApiKey) {
                    R.string.bad_api_key
                } catch (e: Api.BadProject) {
                    R.string.bad_project
                } catch (e: Exception) {
                    R.string.no_connection
                }
                runOnUiThread {
                    if (failure == null) {
                        refreshWidgets()
                        Toast.makeText(this, R.string.signed_in_toast, Toast.LENGTH_LONG).show()
                        finish()
                    } else {
                        err.setText(failure)
                        go.isEnabled = true
                    }
                }
            }
        }
    }

    private fun openList(s: Settings) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(s.appUrl)))
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, R.string.no_browser, Toast.LENGTH_LONG).show()
        }
    }

    private fun refreshWidgets() {
        val mgr = AppWidgetManager.getInstance(this)
        val ids = mgr.getAppWidgetIds(ComponentName(this, RestokWidget::class.java))
        mgr.notifyAppWidgetViewDataChanged(ids, R.id.list)
    }
}
