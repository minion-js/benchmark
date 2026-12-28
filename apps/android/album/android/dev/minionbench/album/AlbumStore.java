package dev.minionbench.album;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** Owns online page metadata and keeps imported photos private to each install. */
public final class AlbumStore {
    public static final int PICK_REQUEST = 17266;
    private static final int PAGE_SIZE = 36;
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private final Context context;

    public AlbumStore(Context context) {
        this.context = context.getApplicationContext();
    }

    public static Intent picker() {
        return new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .setType("image/*")
            .addCategory(Intent.CATEGORY_OPENABLE)
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
    }

    @FunctionalInterface
    private interface Read {
        String run() throws Exception;
    }

    private static CompletableFuture<String> read(Read task) {
        var result = new CompletableFuture<String>();
        IO.execute(() -> {
            try {
                result.complete(task.run());
            } catch (Exception error) {
                result.completeExceptionally(error);
            }
        });
        return result;
    }

    public static void reply(
        CompletableFuture<String> result,
        java.util.function.Consumer<String> success,
        java.util.function.Consumer<Throwable> failure
    ) {
        var main = new Handler(Looper.getMainLooper());
        result.whenComplete((value, error) -> main.post(() -> {
            if (error == null) success.accept(value);
            else failure.accept(error);
        }));
    }

    private static byte[] bytes(InputStream input, int limit) throws IOException {
        var buffer = new ByteArrayOutputStream();
        var chunk = new byte[8192];
        int count;
        while ((count = input.read(chunk)) != -1) {
            if (buffer.size() + count > limit) throw new IOException("Yanıt çok büyük");
            buffer.write(chunk, 0, count);
        }
        return buffer.toByteArray();
    }

    public CompletableFuture<String> page(int page) {
        return read(() -> {
            if (page < 1) throw new IllegalArgumentException("Geçersiz sayfa");
            var uri = new URL(
                "https://images-api.nasa.gov/search?q=Earth%20observation&media_type=image&page="
                    + page + "&page_size=" + PAGE_SIZE
            );
            var connection = (HttpURLConnection) uri.openConnection();
            connection.setConnectTimeout(10000);
            connection.setReadTimeout(12000);

            JSONObject collection;
            try (var input = connection.getInputStream()) {
                collection = new JSONObject(new String(bytes(input, 2_000_000), StandardCharsets.UTF_8))
                    .getJSONObject("collection");
            } finally {
                connection.disconnect();
            }

            var photos = new JSONArray();
            var items = collection.getJSONArray("items");
            for (int i = 0; i < items.length(); i++) {
                var item = items.getJSONObject(i);
                var links = item.optJSONArray("links");
                if (links == null || links.length() == 0) continue;
                var data = item.getJSONArray("data").getJSONObject(0);
                var url = links.getJSONObject(0).optString("href").replace("http://", "https://");
                if (!url.startsWith("https://images-assets.nasa.gov/")) continue;
                var photo = new JSONObject();
                photo.put("id", data.getString("nasa_id"));
                photo.put("thumb", url);
                photo.put("full", url.replace("~thumb.", "~large."));
                photo.put("label", data.optString("title", "NASA"));
                photos.put(photo);
            }

            var links = collection.optJSONArray("links");
            boolean more = false;
            for (int i = 0; links != null && i < links.length(); i++) {
                more |= "next".equals(links.getJSONObject(i).optString("rel"));
            }

            return new JSONObject().put("photos", photos).put("next", more ? page + 1 : JSONObject.NULL).toString();
        });
    }

    public CompletableFuture<String> local() {
        return read(() -> readLocal().toString());
    }

    private JSONArray readLocal() throws Exception {
        var folders = root().listFiles(File::isDirectory);
        var photos = new JSONArray();
        if (folders == null) return photos;
        Arrays.sort(folders, Comparator.comparingLong(File::lastModified).reversed());
        for (var folder : folders) {
            var record = new File(folder, "photo.json");
            if (!record.isFile()) continue;
            try (var input = new java.io.FileInputStream(record)) {
                photos.put(new JSONObject(new String(bytes(input, 32_768), StandardCharsets.UTF_8)));
            }
        }
        return photos;
    }

    public CompletableFuture<String> copy(Intent data) {
        return read(() -> {
            if (data == null) return readLocal().toString();
            var uris = new LinkedHashSet<Uri>();
            ClipData selection = data.getClipData();
            if (selection != null) {
                for (int i = 0; i < selection.getItemCount(); i++) uris.add(selection.getItemAt(i).getUri());
            }
            if (data.getData() != null) uris.add(data.getData());
            if (uris.isEmpty()) return readLocal().toString();
            int copied = 0;
            Exception last = null;
            for (var uri : uris) {
                try {
                    copyPhoto(uri);
                    copied++;
                } catch (Exception error) {
                    last = error;
                }
            }
            if (copied == 0 && last != null) throw last;
            return readLocal().toString();
        });
    }

    private File root() {
        return new File(context.getFilesDir(), "kareler");
    }

    private void copyPhoto(Uri uri) throws Exception {
        String id = UUID.randomUUID().toString();
        File folder = new File(root(), id);
        if (!folder.mkdirs()) throw new IOException("Albüm klasörü açılamadı");
        var full = new File(folder, "photo.jpg");
        var thumb = new File(folder, "thumb.jpg");
        var info = new File(folder, "photo.json");
        try {
            Bitmap picture = decode(uri);
            try {
                jpeg(picture, full, 94);
                int side = Math.min(picture.getWidth(), picture.getHeight());
                var crop = Bitmap.createBitmap(
                    picture, (picture.getWidth() - side) / 2, (picture.getHeight() - side) / 2, side, side
                );
                var tiny = Bitmap.createScaledBitmap(crop, 256, 256, true);
                try {
                    jpeg(tiny, thumb, 86);
                } finally {
                    if (tiny != crop) tiny.recycle();
                    if (crop != picture) crop.recycle();
                }
            } finally {
                picture.recycle();
            }
            var p = new JSONObject()
                .put("id", id)
                .put("thumb", Uri.fromFile(thumb).toString())
                .put("full", Uri.fromFile(full).toString())
                .put("label", "Fotoğraf");
            try (var output = new FileOutputStream(info)) {
                output.write(p.toString().getBytes(StandardCharsets.UTF_8));
            }
        } catch (Exception error) {
            info.delete();
            thumb.delete();
            full.delete();
            folder.delete();
            throw error;
        }
    }

    private Bitmap decode(Uri uri) throws IOException {
        var resolver = context.getContentResolver();
        if (Build.VERSION.SDK_INT >= 28) {
            return ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, uri), (decoder, info, source) -> {
                var size = info.getSize();
                float scale = Math.min(1f, 2560f / Math.max(size.getWidth(), size.getHeight()));
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                decoder.setTargetSize(Math.max(1, Math.round(scale * size.getWidth())),
                                      Math.max(1, Math.round(scale * size.getHeight())));
            });
        }

        var opts = new BitmapFactory.Options();
        opts.inJustDecodeBounds = true;
        try (var stream = resolver.openInputStream(uri)) {
            BitmapFactory.decodeStream(stream, null, opts);
        }
        opts.inSampleSize = 1;
        while (Math.max(opts.outWidth, opts.outHeight) / opts.inSampleSize > 2560) opts.inSampleSize *= 2;
        opts.inJustDecodeBounds = false;
        Bitmap picture;
        try (var stream = resolver.openInputStream(uri)) {
            picture = BitmapFactory.decodeStream(stream, null, opts);
        }
        if (picture == null) throw new IOException("Fotoğraf okunamadı");
        try (var stream = resolver.openInputStream(uri)) {
            int orientation = new ExifInterface(stream).getAttributeInt(
                ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL
            );
            var matrix = new Matrix();
            switch (orientation) {
                case ExifInterface.ORIENTATION_FLIP_HORIZONTAL: matrix.setScale(-1, 1); break;
                case ExifInterface.ORIENTATION_FLIP_VERTICAL: matrix.setScale(1, -1); break;
                case ExifInterface.ORIENTATION_ROTATE_90: matrix.setRotate(90); break;
                case ExifInterface.ORIENTATION_ROTATE_180: matrix.setRotate(180); break;
                case ExifInterface.ORIENTATION_ROTATE_270: matrix.setRotate(270); break;
                case ExifInterface.ORIENTATION_TRANSPOSE: matrix.setRotate(90); matrix.postScale(-1, 1); break;
                case ExifInterface.ORIENTATION_TRANSVERSE: matrix.setRotate(270); matrix.postScale(-1, 1); break;
                default: return picture;
            }
            var rotated = Bitmap.createBitmap(picture, 0, 0, picture.getWidth(), picture.getHeight(), matrix, true);
            if (rotated != picture) picture.recycle();
            return rotated;
        } catch (IOException ignored) {
            return picture;
        }
    }

    private static void jpeg(Bitmap image, File file, int quality) throws IOException {
        try (var output = new FileOutputStream(file)) {
            if (!image.compress(Bitmap.CompressFormat.JPEG, quality, output)) throw new IOException("Fotoğraf kaydedilemedi");
        }
    }
}
