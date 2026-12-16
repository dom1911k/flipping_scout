package io.github.dom1911k.rack

import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.provider.MediaStore
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/** Which backup files there are and which old ones go. Pure, so it can be unit-tested. */
object BackupPlan {
    /** One file per day: rack-2026-12-16.json. Rewritten through the day, the newest [keep] days kept. */
    const val DAILY = "rack-"
    /** Written just before a restore replaces everything: the way back. The newest 3 are kept. */
    const val BEFORE_RESTORE = "before-restore-"
    const val BEFORE_RESTORE_KEEP = 3
    val PREFIXES = listOf(DAILY, BEFORE_RESTORE)

    data class File(val id: Long, val name: String, val at: Long)

    fun fileName(kind: String, day: String, now: Long, zone: ZoneId): String =
        if (kind == "before-restore") {
            BEFORE_RESTORE + day + "-" + DateTimeFormatter.ofPattern("HHmm").withZone(zone).format(Instant.ofEpochMilli(now)) + ".json"
        } else {
            "$DAILY$day.json"
        }

    /** Everything but the newest [keep] daily files and the newest 3 before-restore files. */
    fun toDelete(files: List<File>, keep: Int): List<File> = PREFIXES.flatMap { prefix ->
        files.filter { it.name.startsWith(prefix) }
            .sortedWith(compareByDescending<File> { it.name }.thenByDescending { it.at })
            .drop(if (prefix == DAILY) keep else BEFORE_RESTORE_KEEP)
    }
}

/**
 * The backups in Documents/Rack/Backups, written through Android's shared storage so they
 * outlive the app. Needs no permission. After a reinstall Android hides the old files from the
 * app; they can still be opened with the file picker.
 */
object Backups {
    const val FOLDER = "Documents/Rack/Backups/"
    private val lock = Any()
    private val collection: Uri get() = MediaStore.Files.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)

    private fun prefs(ctx: Context) = ctx.applicationContext.getSharedPreferences("backup", Context.MODE_PRIVATE)
    fun lastSentAt(ctx: Context): Long = prefs(ctx).getLong("lastSentAt", 0)
    fun noteSent(ctx: Context, to: String) {
        prefs(ctx).edit().putLong("lastSentAt", System.currentTimeMillis()).putString("lastSentTo", to).apply()
    }

    fun write(ctx: Context, kind: String, day: String, text: String, keep: Int): String = synchronized(lock) {
        try {
            JSONObject(text) // only valid JSON is written
            val now = System.currentTimeMillis()
            val name = BackupPlan.fileName(kind, day, now, ZoneId.systemDefault())
            val cr = ctx.contentResolver
            val existing = if (kind == "daily") list(ctx).firstOrNull { it.first.name == name }?.first else null
            if (existing != null) {
                cr.openOutputStream(uriOf(existing.id), "wt")?.use { it.write(text.toByteArray()) } ?: error("Can't write the backup")
            } else {
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                    put(MediaStore.MediaColumns.MIME_TYPE, "application/json")
                    put(MediaStore.MediaColumns.RELATIVE_PATH, FOLDER)
                    put(MediaStore.MediaColumns.IS_PENDING, 1)
                }
                val uri = cr.insert(collection, values) ?: error("Documents didn't take the backup")
                try {
                    cr.openOutputStream(uri)?.use { it.write(text.toByteArray()) } ?: error("Can't write the backup")
                    cr.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
                } catch (e: Exception) {
                    runCatching { cr.delete(uri, null, null) }
                    throw e
                }
            }
            prefs(ctx).edit().putLong("lastAt", now).putString("lastName", name).remove("lastError").apply()
            for (f in BackupPlan.toDelete(list(ctx).map { it.first }, keep)) runCatching { cr.delete(uriOf(f.id), null, null) }
            name
        } catch (e: Exception) {
            prefs(ctx).edit().putString("lastError", e.message ?: e.javaClass.simpleName).apply()
            throw e
        }
    }

    /** The backups this install wrote, newest first. */
    fun list(ctx: Context): List<Pair<BackupPlan.File, Long>> {
        val out = mutableListOf<Pair<BackupPlan.File, Long>>()
        val projection = arrayOf(MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.DATE_MODIFIED, MediaStore.MediaColumns.SIZE)
        ctx.contentResolver.query(collection, projection, "${MediaStore.MediaColumns.RELATIVE_PATH}=?", arrayOf(FOLDER), null)?.use { c ->
            while (c.moveToNext()) {
                val name = c.getString(1) ?: continue
                if (BackupPlan.PREFIXES.none { name.startsWith(it) } || !name.endsWith(".json")) continue
                out += BackupPlan.File(c.getLong(0), name, c.getLong(2) * 1000) to c.getLong(3)
            }
        }
        return out.sortedByDescending { it.first.at }
    }

    fun uriOf(id: Long): Uri = ContentUris.withAppendedId(collection, id)

    fun json(ctx: Context): JSONObject {
        val p = prefs(ctx)
        val files = JSONArray()
        runCatching { list(ctx) }.getOrDefault(emptyList()).forEach { (f, size) ->
            files.put(JSONObject().put("name", f.name).put("uri", uriOf(f.id).toString()).put("at", f.at).put("bytes", size))
        }
        return JSONObject()
            .put("folder", FOLDER.trimEnd('/'))
            .put("files", files)
            .put("lastAt", p.getLong("lastAt", 0))
            .put("lastName", p.getString("lastName", null) ?: JSONObject.NULL)
            .put("lastError", p.getString("lastError", null) ?: JSONObject.NULL)
            .put("lastSentAt", lastSentAt(ctx))
    }
}
