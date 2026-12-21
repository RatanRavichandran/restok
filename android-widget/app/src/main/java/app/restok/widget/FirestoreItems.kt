package app.restok.widget

import org.json.JSONObject
import java.time.Instant

data class Row(val name: String, val qty: Int)

/** Reads the Firestore REST "list documents" response. */
object FirestoreItems {
    data class Item(val addedAt: Instant, val row: Row)
    data class Page(val items: List<Item>, val nextPageToken: String?)

    /** Unchecked items on one page of results. */
    fun parse(json: String): Page {
        val root = JSONObject(json)
        val docs = root.optJSONArray("documents")
        val items = ArrayList<Item>()
        if (docs != null) for (i in 0 until docs.length()) {
            val f = docs.getJSONObject(i).optJSONObject("fields") ?: continue
            if (f.optJSONObject("checked")?.optBoolean("booleanValue", false) == true) continue
            val name = f.optJSONObject("name")?.optString("stringValue", "") ?: ""
            if (name.isEmpty()) continue
            val qty = f.optJSONObject("qty")?.optString("integerValue", "1")?.toIntOrNull() ?: 1
            val added = f.optJSONObject("addedAt")?.optString("timestampValue", "") ?: ""
            items.add(Item(if (added.isEmpty()) Instant.EPOCH else Instant.parse(added), Row(name, qty)))
        }
        return Page(items, root.optString("nextPageToken", "").ifEmpty { null })
    }

    fun oldestFirst(items: List<Item>): List<Row> = items.sortedBy { it.addedAt }.map { it.row }
}
