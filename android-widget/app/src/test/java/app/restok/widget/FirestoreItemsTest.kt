package app.restok.widget

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FirestoreItemsTest {
    private val sample = javaClass.getResource("/firestore-items.json")!!.readText()

    @Test fun keepsOnlyOpenItemsAndDefaultsQuantityToOne() {
        val page = FirestoreItems.parse(sample)
        assertEquals(listOf(Row("Eggs", 3), Row("Milk", 1)), page.items.map { it.row })
        assertEquals("page-2", page.nextPageToken)
    }

    @Test fun sortsOldestFirstEvenWhenFractionDigitsDiffer() {
        val rows = FirestoreItems.oldestFirst(FirestoreItems.parse(sample).items)
        assertEquals(listOf("Milk", "Eggs"), rows.map { it.name })
    }

    @Test fun emptyCollectionHasNoItemsAndNoNextPage() {
        val page = FirestoreItems.parse("{}")
        assertEquals(0, page.items.size)
        assertNull(page.nextPageToken)
    }
}
