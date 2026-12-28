package dev.minionbench.minion;

import android.net.Uri;
import dev.minion.plugins.MinionPlugin;
import dev.minion.plugins.PluginMethod;
import dev.minionbench.album.AlbumStore;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import org.json.JSONArray;

public final class AlbumPlugin extends MinionPlugin {
    @PluginMethod
    public CompletableFuture<String> page(int index) {
        return new AlbumStore(getContext()).page(index);
    }

    @PluginMethod
    public CompletableFuture<String> local() {
        return managed(new AlbumStore(getContext()).local());
    }

    @PluginMethod(uiThread = true)
    public CompletableFuture<String> pick() {
        return managed(((MainActivity) requireActivity()).pickAlbumPhotos());
    }

    // Minion includes the managed image cache in its local image allowlist.
    private CompletableFuture<String> managed(CompletableFuture<String> source) {
        return source.thenApplyAsync(json -> {
            try {
                var photos = new JSONArray(json);
                var root = new File(getContext().getCacheDir(), "minion-images");
                if (!root.isDirectory() && !root.mkdirs()) throw new IOException("Görsel önbelleği açılamadı");
                for (int i = 0; i < photos.length(); i++) {
                    var photo = photos.getJSONObject(i);
                    String id = photo.getString("id");
                    for (String key : new String[] {"thumb", "full"}) {
                        var cached = new File(root, "album-" + id + "-" + key + ".jpg");
                        if (!cached.isFile()) {
                            var partial = new File(root, cached.getName() + ".partial");
                            try {
                                try (var in = new FileInputStream(Uri.parse(photo.getString(key)).getPath());
                                     var out = new FileOutputStream(partial)) {
                                    byte[] buffer = new byte[8192];
                                    int count;
                                    while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
                                }
                                if (!partial.renameTo(cached)) throw new IOException("Görsel önbelleğe alınamadı");
                            } finally {
                                partial.delete();
                            }
                        }
                        photo.put(key, Uri.fromFile(cached).toString());
                    }
                }
                return photos.toString();
            } catch (Exception error) {
                throw new CompletionException(error);
            }
        });
    }
}
