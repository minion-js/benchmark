package dev.minionbench.minion;

import android.content.Intent;
import dev.minion.MinionActivity;
import dev.minionbench.album.AlbumStore;
import java.util.concurrent.CompletableFuture;

public final class MainActivity extends MinionActivity {
    private CompletableFuture<String> selection;

    CompletableFuture<String> pickAlbumPhotos() {
        if (selection != null) return selection;
        var result = new CompletableFuture<String>();
        selection = result;
        try {
            startActivityForResult(AlbumStore.picker(), AlbumStore.PICK_REQUEST);
        } catch (Exception error) {
            selection = null;
            result.completeExceptionally(error);
        }
        return result;
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != AlbumStore.PICK_REQUEST || selection == null) return;
        var reply = selection;
        selection = null;
        var store = new AlbumStore(this);
        AlbumStore.reply(result == RESULT_OK ? store.copy(data) : store.local(),
            reply::complete, reply::completeExceptionally);
    }
}
