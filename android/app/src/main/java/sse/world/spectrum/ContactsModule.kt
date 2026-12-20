package sse.world.spectrum

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import com.facebook.react.bridge.*

class ContactsModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
    override fun getName() = "Contacts"

    // Every contact with a phone number; the app picks the best name match itself.
    @ReactMethod
    fun all(promise: Promise) {
        if (ctx.checkSelfPermission(android.Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            promise.reject("permission", "Contacts permission is missing")
            return
        }
        try {
            val out = Arguments.createArray()
            val cursor = ctx.contentResolver.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                arrayOf(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER),
                null, null, ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC"
            )
            cursor?.use {
                while (it.moveToNext() && out.size() < 5000) {
                    val row = Arguments.createMap()
                    row.putString("name", it.getString(0) ?: "")
                    row.putString("number", it.getString(1) ?: "")
                    out.pushMap(row)
                }
            }
            promise.resolve(out)
        } catch (e: Exception) {
            promise.reject("contacts", e.message, e)
        }
    }

    // ACTION_CALL places the call at once. ACTION_VIEW would only open the dialer.
    @ReactMethod
    fun call(number: String, promise: Promise) {
        if (ctx.checkSelfPermission(android.Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
            promise.reject("permission", "Calling permission is missing")
            return
        }
        try {
            val intent = Intent(Intent.ACTION_CALL, Uri.parse("tel:" + Uri.encode(number)))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            ctx.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("call", e.message, e)
        }
    }
}
