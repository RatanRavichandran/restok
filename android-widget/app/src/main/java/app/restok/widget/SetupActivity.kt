package app.restok.widget

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import kotlin.concurrent.thread

/**
 * Opened from the launcher icon, the widget header, or a list row.
 * Signed in  -> opens the Restok web app.
 * Signed out -> asks for the household passcode once.
 */
class SetupActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Store.isLoggedIn(this)) {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(Config.APP_URL)))
            finish()
            return
        }
        setContentView(R.layout.activity_setup)
        val pass = findViewById<EditText>(R.id.pass)
        val err = findViewById<TextView>(R.id.err)
        val go = findViewById<Button>(R.id.go)

        go.setOnClickListener {
            val p = pass.text.toString()
            if (p.isEmpty()) return@setOnClickListener
            go.isEnabled = false
            err.text = ""
            thread {
                try {
                    Api.signIn(this, p)
                    runOnUiThread {
                        refreshWidgets()
                        Toast.makeText(this, "Signed in. Now add the widget from your home screen.", Toast.LENGTH_LONG).show()
                        finish()
                    }
                } catch (e: Api.WrongPasscode) {
                    runOnUiThread { err.text = "Wrong passcode."; go.isEnabled = true }
                } catch (e: Exception) {
                    runOnUiThread { err.text = "No connection. Try again."; go.isEnabled = true }
                }
            }
        }
    }

    private fun refreshWidgets() {
        val mgr = AppWidgetManager.getInstance(this)
        val ids = mgr.getAppWidgetIds(ComponentName(this, RestokWidget::class.java))
        mgr.notifyAppWidgetViewDataChanged(ids, R.id.list)
    }
}
