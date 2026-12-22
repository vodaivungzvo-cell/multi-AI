import fs from 'node:fs';
import path from 'node:path';

const appDir = path.resolve('android/app');
const gradle = path.join(appDir, 'build.gradle');
if (!fs.existsSync(gradle)) throw new Error('android/app/build.gradle not found');
let gradleText = fs.readFileSync(gradle, 'utf8');
if (!gradleText.includes('org.nanohttpd:nanohttpd')) {
  gradleText = gradleText.replace(/dependencies\s*\{/, match => match + '\n    implementation "org.nanohttpd:nanohttpd:2.3.1"');
  fs.writeFileSync(gradle, gradleText);
}

const mainManifest = path.resolve('android/app/src/main/AndroidManifest.xml');
let manifest = fs.readFileSync(mainManifest, 'utf8');
if (!manifest.includes('android:networkSecurityConfig=')) {
  manifest = manifest.replace(/<application\b/, '<application android:networkSecurityConfig="@xml/local_ota_network_security_config"');
}
fs.writeFileSync(mainManifest, manifest);
const xmlDir = path.resolve('android/app/src/main/res/xml');
fs.mkdirSync(xmlDir, { recursive: true });
fs.writeFileSync(path.join(xmlDir, 'local_ota_network_security_config.xml'), `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
  </domain-config>
</network-security-config>`);

const javaRoot = path.resolve('android/app/src/main/java');
function findMain(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { const found = findMain(full); if (found) return found; }
    else if (entry.name === 'MainActivity.kt' || entry.name === 'MainActivity.java') return full;
  }
  return null;
}
const main = findMain(javaRoot);
if (!main) throw new Error('Generated MainActivity was not found');
let mainText = fs.readFileSync(main, 'utf8');
if (!mainText.includes('LocalOtaBridgePlugin')) {
  if (main.endsWith('.kt')) {
    mainText = mainText.replace(/(package [^\n]+\n)/, '$1\nimport com.vodaivungzvo.multiai.LocalOtaBridgePlugin\n');
    mainText = mainText.replace(/class MainActivity\s*:\s*BridgeActivity\s*(?:\(\))?\s*\{?\s*\}?/,
      'class MainActivity : BridgeActivity() {\n  override fun onCreate(savedInstanceState: android.os.Bundle?) {\n    registerPlugin(LocalOtaBridgePlugin::class.java)\n    super.onCreate(savedInstanceState)\n  }\n}');
  } else {
    mainText = mainText.replace(/(package [^;]+;)/, '$1\nimport com.vodaivungzvo.multiai.LocalOtaBridgePlugin;');
    mainText = mainText.replace(/public class MainActivity extends BridgeActivity\s*\{\s*\}/,
      'public class MainActivity extends BridgeActivity {\n  @Override public void onCreate(android.os.Bundle savedInstanceState) {\n    registerPlugin(LocalOtaBridgePlugin.class);\n    super.onCreate(savedInstanceState);\n  }\n}');
  }
  if (!mainText.includes('LocalOtaBridgePlugin')) throw new Error('Could not register LocalOtaBridgePlugin in MainActivity');
  fs.writeFileSync(main, mainText);
}

const pluginDir = path.join(javaRoot, 'com/vodaivungzvo/multiai');
fs.mkdirSync(pluginDir, { recursive: true });
fs.writeFileSync(path.join(pluginDir, 'LocalOtaBridgePlugin.kt'), `package com.vodaivungzvo.multiai

import android.app.Activity
import android.content.Intent
import com.getcapacitor.*
import com.getcapacitor.annotation.*
import fi.iki.elonen.NanoHTTPD
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.zip.ZipInputStream

@CapacitorPlugin(name = "LocalOtaBridge")
class LocalOtaBridgePlugin : Plugin() {
  private var server: NanoHTTPD? = null
  private var zipFile: File? = null

  @PluginMethod
  fun pickZip(call: PluginCall) {
    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = "application/zip"
      putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/zip", "application/x-zip-compressed", "application/octet-stream"))
    }
    startActivityForResult(call, intent, "onZipPicked")
  }

  @ActivityCallback
  private fun onZipPicked(call: PluginCall, result: ActivityResult) {
    if (result.resultCode != Activity.RESULT_OK) { call.reject("Bạn đã hủy chọn file OTA."); return }
    val uri = result.data?.data ?: run { call.reject("Không đọc được file đã chọn."); return }
    try {
      val target = File(context.cacheDir, "multiai-local-ota.zip")
      context.contentResolver.openInputStream(uri).use { input ->
        if (input == null) throw Exception("Không mở được file ZIP.")
        FileOutputStream(target).use { output ->
          val buffer = ByteArray(64 * 1024)
          var total = 0L
          while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            total += count
            if (total > 250L * 1024L * 1024L) throw Exception("Gói OTA vượt quá giới hạn 250 MB.")
            output.write(buffer, 0, count)
          }
        }
      }
      val detectedVersion = validateZip(target)
      zipFile = target
      server?.stop()
      val token = java.util.UUID.randomUUID().toString().replace("-", "")
      server = object : NanoHTTPD("127.0.0.1", 0) {
        override fun serve(session: IHTTPSession): Response {
          if (session.uri != "/ota-$token.zip" || session.method != Method.GET) {
            return newFixedLengthResponse(Response.Status.NOT_FOUND, "text/plain", "Not found")
          }
          val file = zipFile ?: return newFixedLengthResponse(Response.Status.GONE, "text/plain", "Expired")
          return newChunkedResponse(Response.Status.OK, "application/zip", FileInputStream(file)).apply {
            addHeader("Cache-Control", "no-store")
            addHeader("Content-Disposition", "attachment; filename=MultiAI-OTA.zip")
          }
        }
      }
      server?.start(NanoHTTPD.SOCKET_READ_TIMEOUT, false)
      val ret = JSObject()
      ret.put("url", "http://127.0.0.1:\${server?.listeningPort}/ota-$token.zip")
      ret.put("fileName", uri.lastPathSegment ?: "MultiAI-OTA.zip")
      ret.put("size", target.length())
      ret.put("version", detectedVersion)
      call.resolve(ret)
    } catch (error: Exception) {
      call.reject(error.message ?: "File OTA không hợp lệ.", error)
    }
  }

  @PluginMethod
  fun stopServing(call: PluginCall) {
    server?.stop()
    server = null
    zipFile?.delete()
    zipFile = null
    call.resolve()
  }

  private fun validateZip(file: File): String {
    var hasIndex = false
    var detectedVersion = ""
    var totalExpanded = 0L
    var entries = 0
    ZipInputStream(FileInputStream(file)).use { zip ->
      while (true) {
        val entry = zip.nextEntry ?: break
        entries++
        if (entries > 20000) throw Exception("ZIP có quá nhiều tệp.")
        val name = entry.name.replace('\\\\', '/')
        if (name.startsWith("/") || name.split("/").any { it == ".." }) throw Exception("ZIP chứa đường dẫn không an toàn.")
        if (!entry.isDirectory && (name == "index.html" || name.endsWith("/index.html"))) hasIndex = true
        if (name == "release-info.json") {
          val bytes = zip.readBytes()
          if (bytes.size > 65536) throw Exception("Thông tin phiên bản trong ZIP quá lớn.")
          detectedVersion = org.json.JSONObject(String(bytes, Charsets.UTF_8)).optString("otaSemver", "")
        } else {
          val buffer = ByteArray(65536)
          while (true) {
            val count = zip.read(buffer)
            if (count < 0) break
            totalExpanded += count
            if (totalExpanded > 500L * 1024L * 1024L) throw Exception("Gói OTA giải nén vượt giới hạn 500 MB.")
          }
        }
        zip.closeEntry()
      }
    }
    if (!hasIndex) throw Exception("ZIP không phải gói OTA Multi-AI: thiếu index.html.")
    return detectedVersion
  }

  override fun handleOnDestroy() {
    server?.stop()
    zipFile?.delete()
    super.handleOnDestroy()
  }
}
`);
console.log('Installed local OTA ZIP picker, validation bridge and loopback transport.');
