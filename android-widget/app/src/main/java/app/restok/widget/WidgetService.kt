package app.restok.widget

import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import android.widget.RemoteViewsService

class WidgetService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = Factory(applicationContext)

    private class Factory(val ctx: Context) : RemoteViewsFactory {
        private var rows: List<Row> = emptyList()

        // Runs on a binder thread, so blocking network calls are allowed here.
        override fun onDataSetChanged() {
            rows = try {
                if (!Store.isLoggedIn(ctx)) listOf(Row(ctx.getString(R.string.tap_to_sign_in), 0))
                else Api.fetchOpenItems(ctx).also { Store.saveRows(ctx, it) }
            } catch (e: Api.NeedLogin) {
                listOf(Row(ctx.getString(R.string.tap_to_sign_in), 0))
            } catch (e: Exception) {
                Store.cachedRows(ctx).ifEmpty { listOf(Row(ctx.getString(R.string.cant_reach), 0)) }
            }
        }

        override fun getViewAt(position: Int): RemoteViews {
            val row = rows[position]
            return RemoteViews(ctx.packageName, R.layout.widget_item).apply {
                setTextViewText(R.id.item_name, row.name)
                setTextViewText(R.id.item_qty, if (row.qty > 1) "×${row.qty}" else "")
                setOnClickFillInIntent(R.id.item_root, Intent())
            }
        }

        override fun onCreate() {}
        override fun onDestroy() {}
        override fun getCount() = rows.size
        override fun getLoadingView(): RemoteViews? = null
        override fun getViewTypeCount() = 1
        override fun getItemId(position: Int) = position.toLong()
        override fun hasStableIds() = false
    }
}
