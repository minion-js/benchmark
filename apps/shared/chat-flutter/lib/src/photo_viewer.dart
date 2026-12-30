import 'dart:math';

import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'data.dart';
import 'theme.dart';
import 'widgets.dart';

const _pageDuration = Duration(milliseconds: 300);
const _zoomDuration = Duration(milliseconds: 250);
const _doubleTapScale = 2.5;
const _maximumScale = 5.0;
const _wheelScaleFactor = 200;

class PhotoViewer extends StatefulWidget {
  const PhotoViewer({
    required this.photos,
    required this.initialPage,
    required this.onPage,
    super.key,
  });

  final List<Photo> photos;
  final int initialPage;
  final ValueChanged<int> onPage;

  @override
  State<PhotoViewer> createState() => _PhotoViewerState();
}

class _PhotoViewerState extends State<PhotoViewer> {
  late final _pages = PageController(initialPage: widget.initialPage);
  late int _page = widget.initialPage;
  bool _isZoomed = false;

  void _turn(int step) {
    final target = (_page + step).clamp(0, widget.photos.length - 1);

    if (target == _page) return;

    _setPage(target);
    _pages.animateToPage(target, duration: _pageDuration, curve: curve);
  }

  void _setPage(int page) {
    setState(() {
      _page = page;
      _isZoomed = false;
    });
    widget.onPage(page);
  }

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => CallbackShortcuts(
    bindings: {
      const SingleActivator(LogicalKeyboardKey.arrowLeft): () => _turn(-1),
      const SingleActivator(LogicalKeyboardKey.arrowRight): () => _turn(1),
      const SingleActivator(LogicalKeyboardKey.escape): () => Navigator.pop(context),
    },
    child: Focus(
      autofocus: true,
      child: ColoredBox(
        color: Colors.black,
        child: PageView.builder(
          controller: _pages,
          // loads one photo on each side
          allowImplicitScrolling: true,
          physics: isAndroid && !_isZoomed ? null : const NeverScrollableScrollPhysics(),
          onPageChanged: isAndroid ? _setPage : null,
          itemCount: widget.photos.length,
          itemBuilder: (context, index) => _PhotoPage(
            photo: widget.photos[index],
            isCurrent: index == _page,
            onZoom: (isZoomed) => setState(() => _isZoomed = isZoomed),
          ),
        ),
      ),
    ),
  );
}

class _PhotoPage extends StatefulWidget {
  const _PhotoPage({required this.photo, required this.isCurrent, required this.onZoom});

  final Photo photo;
  final bool isCurrent;
  final ValueChanged<bool> onZoom;

  @override
  State<_PhotoPage> createState() => _PhotoPageState();
}

class _PhotoPageState extends State<_PhotoPage> with SingleTickerProviderStateMixin {
  final _transform = TransformationController();
  late final AnimationController _zoom = AnimationController(vsync: this, duration: _zoomDuration)
    ..addListener(() => _transform.value = _path!.transform(curve.transform(_zoom.value)));
  Matrix4Tween? _path;
  ImageProvider? _image;
  Offset _tap = Offset.zero;

  /// The largest zoom that the decoded photo is sharp at.
  double _sharpScale = 1;
  bool _isZoomed = false;

  @override
  void initState() {
    super.initState();
    _transform.addListener(_handleTransform);
  }

  @override
  void didUpdateWidget(_PhotoPage oldWidget) {
    super.didUpdateWidget(oldWidget);

    if (oldWidget.isCurrent && !widget.isCurrent) {
      _zoom.stop();
      _transform.value = Matrix4.identity();
      _sharpScale = 1;
    }
  }

  void _handleTransform() {
    final scale = _transform.value.getMaxScaleOnAxis();
    final isZoomed = scale > 1.001;

    if (isZoomed != _isZoomed && widget.isCurrent) widget.onZoom(isZoomed);

    _isZoomed = isZoomed;

    if (scale > _sharpScale + 0.001) {
      setState(
        () => _sharpScale = scale > _doubleTapScale + 0.001 ? _maximumScale : _doubleTapScale,
      );
    }
  }

  Matrix4 _zoomAt(Offset point, double scale) {
    final size = context.size!;
    final current = _transform.value.getMaxScaleOnAxis();
    final offset = _transform.value.getTranslation();
    final change = scale / current;

    // the photo never leaves the window
    double place(double point, double offset, double length) =>
        (point - (point - offset) * change).clamp(length * (1 - scale), 0);

    return Matrix4.identity()
      ..translateByDouble(
        place(point.dx, offset.x, size.width),
        place(point.dy, offset.y, size.height),
        0,
        1,
      )
      ..scaleByDouble(scale, scale, 1, 1);
  }

  void _toggleZoom() {
    _path = Matrix4Tween(
      begin: _transform.value.clone(),
      end: _isZoomed ? Matrix4.identity() : _zoomAt(_tap, _doubleTapScale),
    );
    _zoom.forward(from: 0);
  }

  void _handleWheel(PointerSignalEvent event) {
    if (event is! PointerScrollEvent || !HardwareKeyboard.instance.isControlPressed) return;

    final scale = _transform.value.getMaxScaleOnAxis();
    final next = scale * exp(-event.scrollDelta.dy / _wheelScaleFactor);
    _transform.value = _zoomAt(event.localPosition, next.clamp(1, _maximumScale));
  }

  @override
  void dispose() {
    // only the current photo and its neighbours stay decoded
    _image?.evict();
    _zoom.dispose();
    _transform.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final fitted = fitSize(widget.photo.size, MediaQuery.sizeOf(context));
    final pixels = fitted.width * MediaQuery.devicePixelRatioOf(context) * _sharpScale;
    final image = ResizeImage(
      NetworkImage('$server/${widget.photo.file}'),
      width: min(pixels.ceil(), widget.photo.size.width.toInt()),
    );

    if (_image != null && _image != image) _image!.evict();

    _image = image;

    return Listener(
      onPointerSignal: isAndroid ? null : _handleWheel,
      child: GestureDetector(
        onDoubleTapDown: (tap) => _tap = tap.localPosition,
        onDoubleTap: _toggleZoom,
        child: InteractiveViewer(
          transformationController: _transform,
          maxScale: _maximumScale,
          minScale: 1,
          scaleEnabled: isAndroid,
          panEnabled: _isZoomed,
          child: Center(
            child: SizedBox.fromSize(
              size: fitted,
              child: Image(
                image: image,
                fit: BoxFit.fill,
                gaplessPlayback: true,
                filterQuality: FilterQuality.medium,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
