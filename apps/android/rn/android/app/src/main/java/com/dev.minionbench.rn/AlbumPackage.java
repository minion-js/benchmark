package dev.minionbench.rn;

import android.app.Activity;
import android.content.Intent;
import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.BaseActivityEventListener;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.uimanager.ViewManager;
import dev.minionbench.album.AlbumStore;
import java.util.List;

public final class AlbumPackage implements ReactPackage {
    @Override
    public List<NativeModule> createNativeModules(ReactApplicationContext context) {
        return java.util.Collections.singletonList(new AlbumModule(context));
    }

    @Override
    public List<ViewManager> createViewManagers(ReactApplicationContext context) {
        return java.util.Collections.emptyList();
    }

    static final class AlbumModule extends ReactContextBaseJavaModule {
        private final AlbumStore store;
        private Promise selection;

        AlbumModule(ReactApplicationContext context) {
            super(context);
            store = new AlbumStore(context);
            context.addActivityEventListener(new BaseActivityEventListener() {
                @Override
                public void onActivityResult(Activity activity, int request, int result, Intent data) {
                    if (request != AlbumStore.PICK_REQUEST || selection == null) return;
                    var promise = selection;
                    selection = null;
                    AlbumStore.reply(result == Activity.RESULT_OK ? store.copy(data) : store.local(),
                        promise::resolve, error -> promise.reject("album", error));
                }
            });
        }

        @Override public String getName() { return "KarelerAlbum"; }

        @ReactMethod public void page(int index, Promise promise) {
            AlbumStore.reply(store.page(index), promise::resolve, error -> promise.reject("album", error));
        }

        @ReactMethod public void local(Promise promise) {
            AlbumStore.reply(store.local(), promise::resolve, error -> promise.reject("album", error));
        }

        @ReactMethod public void pick(Promise promise) {
            var activity = getReactApplicationContext().getCurrentActivity();
            if (activity == null) {
                promise.reject("album", "Fotoğraf seçici açılamadı");
                return;
            }
            activity.runOnUiThread(() -> {
                if (selection != null) {
                    promise.reject("album", "Fotoğraf seçici açık");
                    return;
                }
                selection = promise;
                try {
                    activity.startActivityForResult(AlbumStore.picker(), AlbumStore.PICK_REQUEST);
                } catch (Exception error) {
                    selection = null;
                    promise.reject("album", error);
                }
            });
        }
    }
}
