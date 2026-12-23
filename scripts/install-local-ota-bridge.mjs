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
fs.writeFileSync(path.join(pluginDir, 'LocalOtaBridgePlugin.java'), String.raw`package com.vodaivungzvo.multiai;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import fi.iki.elonen.NanoHTTPD;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.JSONObject;

@CapacitorPlugin(name = "LocalOtaBridge")
public class LocalOtaBridgePlugin extends Plugin {
  private NanoHTTPD server;
  private File zipFile;

  @PluginMethod
  public void pickZip(PluginCall call) {
    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
    intent.addCategory(Intent.CATEGORY_OPENABLE);
    intent.setType("application/zip");
    intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {
      "application/zip", "application/x-zip-compressed", "application/octet-stream"
    });
    startActivityForResult(call, intent, "onZipPicked");
  }

  @ActivityCallback
  private void onZipPicked(PluginCall call, ActivityResult result) {
    if (call == null) return;
    if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
      call.reject("Bạn đã hủy chọn file OTA.");
      return;
    }
    Uri uri = result.getData().getData();
    if (uri == null) {
      call.reject("Không đọc được file đã chọn.");
      return;
    }
    try {
      File target = new File(getContext().getCacheDir(), "multiai-local-ota.zip");
      try (InputStream input = getContext().getContentResolver().openInputStream(uri);
           FileOutputStream output = new FileOutputStream(target)) {
        if (input == null) throw new Exception("Không mở được file ZIP.");
        byte[] buffer = new byte[64 * 1024];
        long total = 0;
        int count;
        while ((count = input.read(buffer)) != -1) {
          total += count;
          if (total > 250L * 1024L * 1024L) throw new Exception("Gói OTA vượt quá giới hạn 250 MB.");
          output.write(buffer, 0, count);
        }
      }
      String detectedVersion = validateZip(target);
      zipFile = target;
      if (server != null) server.stop();
      final String token = UUID.randomUUID().toString().replace("-", "");
      server = new NanoHTTPD("127.0.0.1", 0) {
        @Override
        public Response serve(IHTTPSession session) {
          if (!("/ota-" + token + ".zip").equals(session.getUri()) || session.getMethod() != Method.GET) {
            return newFixedLengthResponse(Response.Status.NOT_FOUND, "text/plain", "Not found");
          }
          File current = zipFile;
          if (current == null || !current.isFile()) {
            return newFixedLengthResponse(Response.Status.GONE, "text/plain", "Expired");
          }
          try {
            Response response = newChunkedResponse(Response.Status.OK, "application/zip", new FileInputStream(current));
            response.addHeader("Cache-Control", "no-store");
            response.addHeader("Content-Disposition", "attachment; filename=MultiAI-OTA.zip");
            return response;
          } catch (Exception error) {
            return newFixedLengthResponse(Response.Status.INTERNAL_ERROR, "text/plain", "Unable to read OTA file");
          }
        }
      };
      server.start(NanoHTTPD.SOCKET_READ_TIMEOUT, false);
      JSObject response = new JSObject();
      response.put("url", "http://127.0.0.1:" + server.getListeningPort() + "/ota-" + token + ".zip");
      response.put("fileName", uri.getLastPathSegment() == null ? "MultiAI-OTA.zip" : uri.getLastPathSegment());
      response.put("size", target.length());
      response.put("version", detectedVersion);
      call.resolve(response);
    } catch (Exception error) {
      call.reject(error.getMessage() == null ? "File OTA không hợp lệ." : error.getMessage(), error);
    }
  }

  @PluginMethod
  public void stopServing(PluginCall call) {
    if (server != null) {
      server.stop();
      server = null;
    }
    if (zipFile != null) {
      zipFile.delete();
      zipFile = null;
    }
    call.resolve();
  }

  private String validateZip(File file) throws Exception {
    boolean hasIndex = false;
    String detectedVersion = "";
    long totalExpanded = 0;
    int entries = 0;
    try (ZipInputStream zip = new ZipInputStream(new FileInputStream(file))) {
      ZipEntry entry;
      byte[] buffer = new byte[64 * 1024];
      while ((entry = zip.getNextEntry()) != null) {
        entries++;
        if (entries > 20000) throw new Exception("ZIP có quá nhiều tệp.");
        String name = entry.getName().replace('\\', '/');
        if (name.startsWith("/") || name.matches("^[A-Za-z]:.*") || java.util.Arrays.asList(name.split("/")).contains("..")) {
          throw new Exception("ZIP chứa đường dẫn không an toàn.");
        }
        if (!entry.isDirectory() && ("index.html".equals(name) || name.endsWith("/index.html"))) hasIndex = true;
        if ("release-info.json".equals(name)) {
          ByteArrayOutputStream bytes = new ByteArrayOutputStream();
          int count;
          while ((count = zip.read(buffer)) != -1) {
            if (bytes.size() + count > 65536) throw new Exception("Thông tin phiên bản trong ZIP quá lớn.");
            bytes.write(buffer, 0, count);
          }
          detectedVersion = new JSONObject(new String(bytes.toByteArray(), StandardCharsets.UTF_8)).optString("otaSemver", "");
        } else {
          int count;
          while ((count = zip.read(buffer)) != -1) {
            totalExpanded += count;
            if (totalExpanded > 500L * 1024L * 1024L) throw new Exception("Gói OTA giải nén vượt giới hạn 500 MB.");
          }
        }
        zip.closeEntry();
      }
    }
    if (!hasIndex) throw new Exception("ZIP không phải gói OTA Multi-AI: thiếu index.html.");
    return detectedVersion;
  }

  @Override
  protected void handleOnDestroy() {
    if (server != null) {
      server.stop();
      server = null;
    }
    if (zipFile != null) {
      zipFile.delete();
      zipFile = null;
    }
    super.handleOnDestroy();
  }
}
`);
console.log('Installed Java local OTA ZIP picker, validation bridge and loopback transport.');
