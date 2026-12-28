import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

const _album = MethodChannel('dev.minionbench.album');
const _bg = Color(0xfff7f5ef);
const _ink = Color(0xff182625);
const _accent = Color(0xff196762);
const _placeholder = Color(0xffdce6e3);
const _padding = 12.0;
const _gap = 5.0;
const _ease = Cubic(.2, 0, 0, 1);

void _mark(bool bench, String value) {
  if (bench) debugPrint('BENCH_ALBUM_$value');
}

String _elapsed(Stopwatch timer) =>
    (timer.elapsedMicroseconds / 1000).toStringAsFixed(2);

class _Photo {
  _Photo(Map<String, dynamic> json)
    : id = json['id'] as String,
      thumb = json['thumb'] as String,
      full = json['full'] as String,
      label = json['label'] as String;

  final String id, thumb, full, label;
}

List<_Photo> _readPhotos(dynamic json) =>
    (json as List).cast<Map<String, dynamic>>().map(_Photo.new).toList();

Widget _picture(String url, BoxFit fit) {
  Widget failed(BuildContext _, Object error, StackTrace? stack) =>
      const SizedBox.expand();

  return url.startsWith('file:')
      ? Image.file(File.fromUri(Uri.parse(url)), fit: fit, errorBuilder: failed)
      : Image.network(url, fit: fit, errorBuilder: failed);
}

Widget _button(String label, VoidCallback onPress) => Semantics(
  button: true,
  child: GestureDetector(
    onTap: onPress,
    child: Container(
      height: 40,
      alignment: Alignment.center,
      padding: const EdgeInsets.symmetric(horizontal: 14),
      decoration: BoxDecoration(
        color: _accent,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 14,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
  ),
);

class AlbumScreen extends StatefulWidget {
  const AlbumScreen({super.key, this.bench = false});

  final bool bench;

  @override
  State<AlbumScreen> createState() => _AlbumScreenState();
}

class _AlbumScreenState extends State<AlbumScreen> {
  final _root = GlobalKey();
  final _scroll = ScrollController();
  final _photos = <_Photo>[];
  final _ids = <String>{};
  List<_Photo> _localPhotos = [];
  int? _next = 1;
  bool _loading = false,
      _error = false,
      _local = false,
      _localError = false,
      _picking = false;
  _Photo? _selected;
  late Rect _tile;
  late Stopwatch _openTimer;
  double _side = 0;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_paginate);
    unawaited(_load());
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _paginate() {
    if (!_local &&
        !_error &&
        _scroll.hasClients &&
        _scroll.position.extentAfter <= 3 * (_side + _gap)) {
      unawaited(_load());
    }
  }

  Future<void> _load() async {
    final index = _next;
    if (_loading || index == null) return;
    setState(() {
      _loading = true;
      _error = false;
    });
    final timer = Stopwatch()..start();

    try {
      final raw = await _album.invokeMethod<String>('page', index);
      final data = jsonDecode(raw!) as Map<String, dynamic>;
      if (!mounted) return;
      final photos = _readPhotos(data['photos']);
      setState(() {
        _next = data['next'] as int?;
        _photos.addAll(photos.where((photo) => _ids.add(photo.id)));
        _loading = false;
      });
      _mark(
        widget.bench,
        'PAGE index=$index count=${photos.length} ms=${_elapsed(timer)}',
      );

      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        if (widget.bench && _photos.isNotEmpty) {
          final box = _root.currentContext!.findRenderObject()! as RenderBox;
          final origin = box.localToGlobal(Offset.zero);
          final top = MediaQuery.paddingOf(context).top;
          _mark(
            widget.bench,
            'LAYOUT x=${origin.dx + _padding + _side / 2} y=${origin.dy + top + 112 + _side / 2} '
            'closeY=${origin.dy + top + 28} width=${box.size.width} height=${box.size.height}',
          );
        }
        _paginate();
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          _loading = false;
          _error = true;
        });
      }
    }
  }

  Future<void> _localAction({required bool pick}) async {
    if (pick && _picking) return;
    setState(() {
      _picking = pick;
      _localError = false;
      if (!pick) _local = true;
    });
    try {
      final list = _readPhotos(
        jsonDecode(
          (await _album.invokeMethod<String>(pick ? 'pick' : 'local'))!,
        ),
      );
      if (!mounted) return;
      setState(() {
        _localPhotos = list;
        if (list.isNotEmpty) _local = true;
        _picking = false;
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          _local = true;
          _localError = true;
          _picking = false;
        });
      }
    }
  }

  void _open(_Photo photo, BuildContext tileContext) {
    final box = tileContext.findRenderObject()! as RenderBox;
    final root = _root.currentContext!.findRenderObject()! as RenderBox;
    _openTimer = Stopwatch()..start();
    _mark(widget.bench, 'OPEN_BEGIN id=${photo.id}');
    setState(() {
      _tile = box.localToGlobal(Offset.zero, ancestor: root) & box.size;
      _selected = photo;
    });
  }

  @override
  Widget build(BuildContext context) {
    final insets = MediaQuery.paddingOf(context);
    final selected = _selected;
    final active = _local ? _localPhotos : _photos;
    final status = _local
        ? (_localError
              ? 'Fotoğraf işlemi başarısız. Tekrar dene.'
              : active.isEmpty
              ? 'Albümüne fotoğraf ekleyebilirsin.'
              : '')
        : (_error
              ? 'Bağlantı kurulamadı. Tekrar dene.'
              : _loading
              ? 'Fotoğraflar yükleniyor…'
              : '');
    Widget tab(String label, bool current, VoidCallback onTap) => Semantics(
      button: true,
      selected: current,
      child: GestureDetector(
        onTap: onTap,
        child: Text(
          label,
          style: TextStyle(
            color: current ? _accent : _ink,
            fontSize: 14,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: selected == null
          ? SystemUiOverlayStyle.dark
          : SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: _bg,
        body: LayoutBuilder(
          builder: (context, constraints) {
            _side = math.max(
              1,
              (constraints.maxWidth - _padding * 2 - _gap * 2) / 3,
            );
            final selectedPhoto = selected;

            return Stack(
              key: _root,
              fit: StackFit.expand,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Padding(
                      padding: EdgeInsets.fromLTRB(
                        _padding,
                        insets.top,
                        _padding,
                        0,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(
                            height: 53,
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Text(
                                  'Kareler',
                                  style: TextStyle(
                                    fontSize: 30,
                                    fontWeight: FontWeight.w700,
                                    color: _ink,
                                  ),
                                ),
                                _button(
                                  '+ Fotoğraf',
                                  () => unawaited(_localAction(pick: true)),
                                ),
                              ],
                            ),
                          ),
                          SizedBox(
                            height: 36,
                            child: Row(
                              children: [
                                tab(
                                  'Keşfet',
                                  !_local,
                                  () => setState(() => _local = false),
                                ),
                                const SizedBox(width: 18),
                                tab(
                                  'Fotoğraflarım',
                                  _local,
                                  () => unawaited(_localAction(pick: false)),
                                ),
                              ],
                            ),
                          ),
                          SizedBox(
                            height: 23,
                            child: Text(
                              _local
                                  ? 'Cihazındaki albüm'
                                  : 'NASA · Dünya fotoğrafları',
                              style: const TextStyle(
                                fontSize: 12,
                                color: Color(0xff546664),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: Padding(
                        padding: EdgeInsets.only(bottom: insets.bottom),
                        child: ListView.builder(
                          key: PageStorageKey(_local ? 'local' : 'online'),
                          controller: _local ? null : _scroll,
                          padding: const EdgeInsets.symmetric(
                            horizontal: _padding,
                          ),
                          scrollCacheExtent: ScrollCacheExtent.pixels(
                            math.max(
                                  0,
                                  constraints.maxHeight - insets.top - 112,
                                ) /
                                2,
                          ),
                          itemCount: (active.length + 2) ~/ 3 + 1,
                          itemBuilder: (context, row) {
                            final start = row * 3;
                            if (start >= active.length) {
                              return status.isEmpty
                                  ? const SizedBox(height: _padding)
                                  : GestureDetector(
                                      onTap: _local
                                          ? () => _localAction(pick: false)
                                          : _error
                                          ? _load
                                          : null,
                                      child: Padding(
                                        padding: const EdgeInsets.all(16),
                                        child: Text(
                                          status,
                                          style: const TextStyle(color: _ink),
                                        ),
                                      ),
                                    );
                            }
                            return SizedBox(
                              height: _side + _gap,
                              child: Row(
                                children: [
                                  for (final photo
                                      in active.skip(start).take(3)) ...[
                                    if (photo != active[start])
                                      const SizedBox(width: _gap),
                                    Builder(
                                      builder: (tileContext) => Semantics(
                                        button: true,
                                        label: photo.label,
                                        child: GestureDetector(
                                          onTap: () =>
                                              _open(photo, tileContext),
                                          child: SizedBox.square(
                                            dimension: _side,
                                            child: ColoredBox(
                                              color: _placeholder,
                                              child: _picture(
                                                photo.thumb,
                                                BoxFit.cover,
                                              ),
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                            );
                          },
                        ),
                      ),
                    ),
                  ],
                ),
                if (selectedPhoto != null)
                  _Viewer(
                    photo: selectedPhoto,
                    tile: _tile,
                    insets: insets,
                    bench: widget.bench,
                    timer: _openTimer,
                    done: () => setState(() => _selected = null),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _Viewer extends StatefulWidget {
  const _Viewer({
    required this.photo,
    required this.tile,
    required this.insets,
    required this.bench,
    required this.timer,
    required this.done,
  });
  final _Photo photo;
  final Rect tile;
  final EdgeInsets insets;
  final bool bench;
  final Stopwatch timer;
  final VoidCallback done;

  @override
  State<_Viewer> createState() => _ViewerState();
}

class _ViewerState extends State<_Viewer> with TickerProviderStateMixin {
  late final AnimationController _hero;
  late final AnimationController _zoom;
  final _transform = TransformationController();
  bool _interactive = false, _closing = false, _zoomed = false;

  @override
  void initState() {
    super.initState();
    _hero = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 300),
    );
    _zoom = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 220),
    );
    _open();
  }

  Future<void> _open() async {
    try {
      await _hero.animateTo(1, curve: _ease).orCancel;
      if (!mounted || _closing) return;
      setState(() => _interactive = true);
      _mark(widget.bench, 'OPEN_END ms=${_elapsed(widget.timer)}');
    } on TickerCanceled {
      // The viewer was closed while opening.
    }
  }

  Future<void> _close() async {
    if (_closing) return;
    _closing = true;
    final timer = Stopwatch()..start();
    _mark(widget.bench, 'CLOSE_BEGIN');
    _zoom.stop(canceled: true);
    setState(() => _interactive = false);
    try {
      await _hero
          .animateBack(
            0,
            curve: _ease,
            duration: const Duration(milliseconds: 300),
          )
          .orCancel;
      if (!mounted) return;
      _mark(widget.bench, 'CLOSE_END ms=${_elapsed(timer)}');
      widget.done();
    } on TickerCanceled {
      // The screen was disposed.
    }
  }

  Future<void> _toggleZoom(Size size) async {
    if (_zoom.isAnimating) return;
    final target = _transform.value.getMaxScaleOnAxis() < 1.25 ? 2.0 : 1.0;
    final timer = Stopwatch()..start();
    _mark(widget.bench, 'ZOOM_BEGIN');
    final tween = Matrix4Tween(
      begin: _transform.value.clone(),
      end: Matrix4.diagonal3Values(target, target, 1)
        ..setTranslationRaw(
          (1 - target) * size.width / 2,
          (1 - target) * size.height / 2,
          0,
        ),
    );
    void update() =>
        _transform.value = tween.transform(_ease.transform(_zoom.value));
    _zoom.addListener(update);
    try {
      await _zoom.forward(from: 0).orCancel;
      if (!mounted) return;
      setState(() => _zoomed = target > 1);
      _mark(
        widget.bench,
        'ZOOM_END ms=${_elapsed(timer)} scale=${target.toStringAsFixed(2)}',
      );
    } on TickerCanceled {
      // Pinch or close interrupted button zoom.
    } finally {
      if (mounted) _zoom.removeListener(update);
    }
  }

  @override
  void dispose() {
    _hero.dispose();
    _zoom.dispose();
    _transform.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final photo = widget.photo;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) {
        if (!didPop) unawaited(_close());
      },
      child: LayoutBuilder(
        builder: (context, bounds) {
          final size = Size(bounds.maxWidth, bounds.maxHeight);
          final side = math.min(size.width, size.height);
          final dest = Rect.fromCenter(
            center: size.center(Offset.zero),
            width: side,
            height: side,
          );
          return Stack(
            fit: StackFit.expand,
            children: [
              FadeTransition(
                opacity: _hero,
                child: const ColoredBox(color: Color(0xff0e1516)),
              ),
              if (!_interactive)
                Positioned.fromRect(
                  rect: dest,
                  child: AnimatedBuilder(
                    animation: _hero,
                    child: _picture(photo.thumb, BoxFit.cover),
                    builder: (context, child) {
                      final rect = Rect.lerp(widget.tile, dest, _hero.value)!;
                      final shift = rect.center - dest.center;
                      return Transform(
                        alignment: Alignment.center,
                        transform:
                            Matrix4.translationValues(shift.dx, shift.dy, 0)
                              ..multiply(
                                Matrix4.diagonal3Values(
                                  rect.width / side,
                                  rect.width / side,
                                  1,
                                ),
                              ),
                        child: child,
                      );
                    },
                  ),
                ),
              if (_interactive)
                InteractiveViewer(
                  transformationController: _transform,
                  minScale: 1,
                  maxScale: 4,
                  onInteractionStart: (_) => _zoom.stop(canceled: true),
                  onInteractionEnd: (_) => setState(
                    () =>
                        _zoomed = _transform.value.getMaxScaleOnAxis() >= 1.25,
                  ),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      _picture(photo.thumb, BoxFit.contain),
                      _picture(photo.full, BoxFit.contain),
                    ],
                  ),
                ),
              Positioned(
                top: widget.insets.top + 8,
                left: _padding,
                right: _padding,
                child: FadeTransition(
                  opacity: _hero,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _button('Kapat', () => unawaited(_close())),
                      if (_interactive)
                        _button(
                          _zoomed ? '1×' : '2×',
                          () => unawaited(_toggleZoom(size)),
                        ),
                    ],
                  ),
                ),
              ),
              if (_interactive)
                Positioned(
                  left: 16,
                  right: 16,
                  bottom: widget.insets.bottom + 14,
                  child: IgnorePointer(
                    child: Text(
                      photo.label,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 14, color: Colors.white),
                    ),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}
