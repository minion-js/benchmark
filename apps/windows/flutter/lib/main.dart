import 'package:flutter/widgets.dart';

import 'data.dart';

import 'dart:math';
import 'dart:io';

import 'package:flutter/rendering.dart';

import 'dart:ui' as ui;

void main() => runApp(
  const Directionality(textDirection: TextDirection.ltr, child: Bench()),
);

class Bench extends StatefulWidget {
  const Bench({super.key});
  @override
  State<Bench> createState() => BenchState();
}

class BenchState extends State<Bench> with SingleTickerProviderStateMixin {
  int p = 0;
  late final clock = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 4),
  );
  @override
  void dispose() {
    scroll.dispose();
    clock.dispose();
    super.dispose();
  }

  final key = GlobalKey();
  final times = <double>[];
  @override
  void initState() {
    super.initState();
    clock.addListener(() {
      times.add((clock.value * 4000000).round() / 1000);
      if (clock.isCompleted)
        File('times$p.txt').writeAsStringSync(times.toString());
    });
    mark();
  }

  void mark() {
    final n = p;
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      File('phase.txt').writeAsStringSync(n.toString());
      if (Platform.environment.containsKey('BENCH_CAPTURE')) {
        await Future.delayed(
          Duration(milliseconds: n == 2 || n == 4 ? 4100 : 250),
        );
        final image =
            await (key.currentContext!.findRenderObject()
                    as RenderRepaintBoundary)
                .toImage();
        File('shot$n.png').writeAsBytesSync(
          (await image.toByteData(format: ui.ImageByteFormat.png))!.buffer
              .asUint8List(),
        );
      }
    });
  }

  final scroll = ScrollController();
  void advance(TapUpDetails event) {
    setState(
      () => p = p == 0 ? [1, 3, 5, 6, 8][event.localPosition.dx ~/ 192] : p + 1,
    );
    mark();
    if (p == 8) clock.forward();
    if (p == 2 || p == 4) {
      final timer = Stopwatch()..start();
      scroll.addListener(() => times.add(timer.elapsedMicroseconds / 1000));
      scroll
          .animateTo(
            7200,
            duration: const Duration(seconds: 4),
            curve: Curves.linear,
          )
          .then((_) {
            File('times$p.txt').writeAsStringSync(times.toString());
          });
    }
  }

  Widget text(
    String s,
    double size, {
    bool bold = false,
    int color = 0xff19232d,
  }) => Text(
    s,
    style: TextStyle(
      fontFamily: 'Segoe UI',
      fontSize: size,
      color: Color(color),
      fontWeight: bold ? FontWeight.bold : FontWeight.normal,
    ),
  );
  Widget row(int i) {
    final small = p == 5, photo = p == 3 || p == 4;
    final d = small ? 32.0 : 48.0;
    return SizedBox(
      height: small
          ? 48
          : photo
          ? 88
          : 72,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Row(
          children: [
            if (photo)
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: Image.asset(
                  'photos/img_${i % 24}.jpg',
                  width: 96,
                  height: 72,
                  fit: BoxFit.cover,
                ),
              )
            else
              Container(
                width: d,
                height: d,
                decoration: BoxDecoration(
                  color: Color(palette[i % 24]),
                  borderRadius: BorderRadius.circular(small ? 8 : 24),
                ),
              ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  text(
                    photo
                        ? 'Photo #$i'
                        : small
                        ? 'Row $i'
                        : 'Item #$i',
                    small ? 15 : 16,
                    bold: !photo,
                  ),
                  if (!photo)
                    text(subtitles[i % 5], small ? 12 : 14, color: 0xff5b6672),
                ],
              ),
            ),
            if (!photo && !small) text('${i * 7919 % 10000}', 14),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => RepaintBoundary(
    key: key,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapUp: advance,
      child: ColoredBox(
        color: const Color(0xffffffff),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (p > 0 && p <= 4)
              ListView.builder(
                controller: scroll,
                itemExtent: p <= 2 ? 72 : 88,
                itemCount: p <= 2 ? 1000 : 300,
                itemBuilder: (_, i) => row(i),
              ),
            if (p == 5)
              SingleChildScrollView(
                child: Column(children: List.generate(600, row)),
              ),
            if (p == 6 || p == 7) Center(child: text('Count ${p - 6}', 32)),
            if (p == 8)
              AnimatedBuilder(
                animation: clock,
                builder: (context, child) {
                  final t = clock.value * 4;
                  return Stack(
                    children: List.generate(
                      300,
                      (i) => Positioned(
                        left:
                            (.5 + .45 * sin(t * (.5 + i % 7 * .15) + i)) * 940,
                        top:
                            (.5 + .45 * cos(t * (.4 + i % 5 * .2) + i * 1.3)) *
                            620,
                        child: Container(
                          width: 20,
                          height: 20,
                          decoration: BoxDecoration(
                            color: Color(palette[i % 24]),
                            borderRadius: BorderRadius.circular(4),
                          ),
                        ),
                      ),
                    ),
                  );
                },
              ),
            Positioned(
              left: 0,
              top: 0,
              width: 12,
              height: 12,
              child: ColoredBox(color: Color(palette[p])),
            ),
          ],
        ),
      ),
    ),
  );
}
