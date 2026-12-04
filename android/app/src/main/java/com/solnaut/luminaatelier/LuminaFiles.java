package com.solnaut.luminaatelier;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.util.Base64;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "LuminaFiles")
public class LuminaFiles extends Plugin {
    private File cacheFile(PluginCall call) {
        String name = call.getString("cacheName", "");
        if (!name.matches("lumina-[a-f0-9-]{36}\\.(export|html)")) {
            throw new IllegalArgumentException("Invalid export file");
        }
        return new File(getContext().getCacheDir(), name);
    }

    @PluginMethod
    public void stageChunk(PluginCall call) {
        try (FileOutputStream out = new FileOutputStream(cacheFile(call), call.getBoolean("append", false))) {
            out.write(Base64.decode(call.getString("data", ""), Base64.NO_WRAP));
            call.resolve();
        } catch (Exception error) {
            call.reject("无法准备离线导出文件。", error);
        }
    }

    @PluginMethod
    public void removeStagedFile(PluginCall call) {
        try {
            File file = cacheFile(call);
            if (file.exists() && !file.delete()) throw new IOException("Cannot remove cached file");
            call.resolve();
        } catch (Exception error) {
            call.reject("无法清理导出缓存。", error);
        }
    }

    @PluginMethod
    public void saveFile(PluginCall call) {
        String type = call.getString("type", "application/octet-stream");
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(type)
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        try {
            startActivityForResult(call, intent, "savedFile");
        } catch (Exception error) {
            call.reject("无法打开系统文件选择器。", error);
        }
    }

    @ActivityCallback
    private void savedFile(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        JSObject answer = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            call.resolve(answer.put("saved", false));
            return;
        }
        bridge.execute(() -> {
            try (FileInputStream in = new FileInputStream(cacheFile(call));
                 OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException("Missing output stream");
                byte[] buffer = new byte[65536];
                int bytes;
                while ((bytes = in.read(buffer)) != -1) out.write(buffer, 0, bytes);
            } catch (Exception error) {
                call.reject("无法写入所选文件。", error);
                return;
            }
            call.resolve(answer.put("saved", true));
        });
    }

    @PluginMethod
    public void printAlbum(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            WebView page = new WebView(getActivity());
            page.getSettings().setAllowFileAccess(true);
            page.getSettings().setBlockNetworkLoads(true);
            page.setWebViewClient(new WebViewClient() {
                private boolean handled;

                @Override
                public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                    if (!request.isForMainFrame() || handled) return;
                    handled = true;
                    view.destroy();
                    call.reject("无法读取画册打印文件。");
                }

                @Override
                public void onPageFinished(WebView view, String url) {
                    if (handled) return;
                    handled = true;
                    try {
                        String name = call.getString("name", "拾光纪念画册");
                        PrintManager printer = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                        PrintDocumentAdapter document = view.createPrintDocumentAdapter(name);
                        printer.print(name, new PrintDocumentAdapter() {
                            @Override
                            public void onStart() {
                                document.onStart();
                            }

                            @Override
                            public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
                                                 CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
                                document.onLayout(oldAttributes, newAttributes, cancel, callback, extras);
                            }

                            @Override
                            public void onWrite(PageRange[] pages, ParcelFileDescriptor destination,
                                                CancellationSignal cancel, WriteResultCallback callback) {
                                document.onWrite(pages, destination, cancel, callback);
                            }

                            @Override
                            public void onFinish() {
                                document.onFinish();
                                view.destroy();
                            }
                        }, new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                        call.resolve();
                    } catch (Exception error) {
                        view.destroy();
                        call.reject("无法打开系统打印窗口。", error);
                    }
                }
            });
            try {
                page.loadUrl(Uri.fromFile(cacheFile(call)).toString());
            } catch (Exception error) {
                page.destroy();
                call.reject("无法读取画册打印文件。", error);
            }
        });
    }

    @PluginMethod
    public void openExternal(PluginCall call) {
        Uri uri = Uri.parse(call.getString("url", ""));
        String host = uri.getHost();
        if (!"https".equals(uri.getScheme()) || host == null ||
            !(host.equals("github.com") || host.equals("gh-proxy.com") || host.equals("cors.isteed.cc"))) {
            call.reject("更新链接无效。");
            return;
        }
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, uri));
            call.resolve();
        } catch (Exception error) {
            call.reject("无法打开系统浏览器。", error);
        }
    }
}
