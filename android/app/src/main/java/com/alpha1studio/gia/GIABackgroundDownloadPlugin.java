package com.alpha1studio.gia;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "GIABackgroundDownload")
public class GIABackgroundDownloadPlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        String modelId = call.getString("modelId", "model");
        String label = call.getString("label", "GIA model");
        int total = call.getInt("total", 0);
        GIADownloadService.start(getContext(), modelId, label, total);
        call.resolve();
    }

    @PluginMethod
    public void progress(PluginCall call) {
        int loaded = call.getInt("loaded", 0);
        int total = call.getInt("total", 0);
        String file = call.getString("file", "");
        GIADownloadService.updateProgress(getContext(), loaded, total, file);
        call.resolve();
    }

    @PluginMethod
    public void complete(PluginCall call) {
        int total = call.getInt("total", 0);
        GIADownloadService.complete(getContext(), total);
        call.resolve();
    }

    @PluginMethod
    public void fail(PluginCall call) {
        String message = call.getString("message", "Download failed");
        GIADownloadService.fail(getContext(), message);
        call.resolve();
    }
}
