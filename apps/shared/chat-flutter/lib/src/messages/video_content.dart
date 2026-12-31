import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';

import '../data.dart';
import '../expanding.dart';
import '../format.dart';
import '../full_screen.dart';
import '../message_list.dart';
import '../theme.dart';
import '../video_controls.dart';
import '../video_playback.dart';
import '../widgets.dart';
import 'message_content.dart';

class VideoContent extends StatefulWidget {
  const VideoContent({required this.message, super.key});

  final VideoMessage message;

  @override
  State<VideoContent> createState() => _VideoContentState();
}

class _VideoContentState extends State<VideoContent>
    with AutomaticKeepAliveClientMixin
    implements PlayableVideo {
  final _box = GlobalKey();
  late final VideoPlayback _playback = MessageListState.of(context).playback;
  late final _size = widget.message.video.size;
  VideoPlayerController? _player;
  final _firstFrame = Completer<void>();
  final _hasFrame = ValueNotifier(false);
  bool _isPlaying = false;
  bool _isFullScreen = false;

  // the row of a full-screen video has to stay
  @override
  bool get wantKeepAlive => _isFullScreen;

  @override
  Rect? get rect {
    final box = _box.currentContext?.findRenderObject() as RenderBox?;

    return box == null || !box.attached ? null : box.localToGlobal(Offset.zero) & box.size;
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _playback.add(this);
    });
  }

  @override
  void setPlaying(bool isPlaying) {
    _isPlaying = isPlaying;

    if (_player == null) {
      _start();
    } else {
      isPlaying ? _player!.play() : _player!.pause();
    }
  }

  Future<void> _start() async {
    final player = _player = VideoPlayerController.networkUrl(
      Uri.parse('$server/${widget.message.video.file}'),
    );
    final start = _playback.positions[widget.message.id] ?? Duration.zero;

    // full screen sets its own volume
    if (!_isFullScreen) await player.setVolume(0);
    await player.setLooping(true);

    final initialized = player.initialize();
    // media_kit waits for the next frame, and a chat at rest draws none
    WidgetsBinding.instance.scheduleFrame();
    await initialized;

    if (start > Duration.zero) await player.seekTo(start);

    // the clock starts with the first frame
    void waitForFrame() {
      if (player.value.position <= start) return;

      player.removeListener(waitForFrame);
      _firstFrame.complete();

      if (mounted) _hasFrame.value = true;
    }

    player.addListener(waitForFrame);

    if (_isPlaying) await player.play();
  }

  Future<void> _release(VideoPlayerController player) async {
    // media_kit_video can end the app when a player is released before its first frame
    if (!_firstFrame.isCompleted) {
      await player.play();
      await _firstFrame.future;
    }

    await player.dispose();
  }

  Future<void> _open() async {
    final navigator = Navigator.of(context);

    setState(() => _isFullScreen = true);
    updateKeepAlive();
    _playback.openFullScreen(this);
    await setFullScreen(true);
    // ends when the video starts to go back
    await navigator.push(
      ExpandingRoute(
        origin: _box,
        sizeOf: () => _size,
        moving: (_) => _picture,
        builder: (_) => FullScreenVideo(
          player: _player!,
          child: AspectRatio(aspectRatio: _size.aspectRatio, child: _picture),
        ),
      ),
    );
    await _player!.setVolume(0);
    await setFullScreen(false);
    _playback.closeFullScreen();

    if (!mounted) return;

    setState(() => _isFullScreen = false);
    updateKeepAlive();
  }

  Widget get _picture => ValueListenableBuilder(
    valueListenable: _hasFrame,
    builder: (context, hasFrame, _) => hasFrame
        ? VideoPlayer(_player!)
        : FittedBox(
            fit: BoxFit.fill,
            child: RemoteImage(file: widget.message.video.poster, size: rect!.size),
          ),
  );

  @override
  void dispose() {
    final player = _player;

    if (player != null) {
      _playback.positions[widget.message.id] = player.value.position;
      _release(player);
    }

    _hasFrame.dispose();
    _playback.remove(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);

    return GestureDetector(
      onTap: _open,
      child: MediaFrame(
        key: _box,
        size: _size,
        time: widget.message.time,
        label: Row(
          spacing: 4,
          children: [
            Text(formatDuration(widget.message.video.seconds)),
            const Icon(Icons.volume_off_outlined, size: 14, color: ChatColors.onAccent),
          ],
        ),
        builder: (size) => ValueListenableBuilder(
          valueListenable: _hasFrame,
          builder: (context, hasFrame, _) => hasFrame
              ? VideoPlayer(_player!)
              : RemoteImage(file: widget.message.video.poster, size: size),
        ),
      ),
    );
  }
}
