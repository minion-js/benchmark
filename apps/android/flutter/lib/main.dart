import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/scheduler.dart';
import 'package:material_ui/material_ui.dart';

import 'stress.dart';
import 'album.dart';

// Shared benchmark spec (kept identical in the Minion and React Native apps):
// list: 1000 fixed-height (72dp) rows, avatar + two texts + value.
// anim: 300 absolutely positioned 20dp boxes, rebuilt from state every frame.
// nav: standard navigator (MaterialPageRoute), home button opens a 60-row detail page.
// mount: a button replaces the screen with 600 rows (about 1800 nodes).
// tap: a button whose label counts presses.
// images: 300 lazily built rows with a 96x72 bundled JPEG and a title.
const rows = 1000;
const boxes = 300;
const animMs = 12000;
const subtitles = [
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit',
  'Sed do eiusmod tempor incididunt ut labore et dolore',
  'Ut enim ad minim veniam, quis nostrud exercitation',
  'Duis aute irure dolor in reprehenderit in voluptate',
  'Excepteur sint occaecat cupidatat non proident sunt',
];

Color colorFor(int i) =>
    HSLColor.fromAHSL(1, ((i * 37) % 360).toDouble(), 0.65, 0.55).toColor();

// Press-to-visible latency, measured the same way in all three apps: the press handler
// stores its time; the screen that shows the result logs at the first frame callback
// after the frame that contains it.
final clock = Stopwatch()..start();
int pressedAt = 0;

void shown(String name) {
  final started = pressedAt;

  SchedulerBinding.instance.addPostFrameCallback((_) {
    SchedulerBinding.instance.scheduleFrameCallback((_) {
      final ms = (clock.elapsedMicroseconds - started) / 1000;
      print('BENCH_$name latency=${ms.toStringAsFixed(2)}');
    });
  });
}

void main() {
  final route = ui.PlatformDispatcher.instance.defaultRouteName.replaceAll(
    '/',
    '',
  );
  final scenario = scenarios.containsKey(route) ? route : 'list';

  runApp(
    MaterialApp(debugShowCheckedModeBanner: false, home: scenarios[scenario]!()),
  );
  WidgetsBinding.instance.waitUntilFirstFrameRasterized.then(
    (_) => print('BENCH_READY $scenario'),
  );
}

final Map<String, Widget Function()> scenarios = {
  'list': () => const ListScreen(),
  'anim': () => const Anim(),
  'nav': () => const NavHome(),
  'mount': () => const Mount(),
  'tap': () => const Tap(),
  'images': () => const Images(),
  'market': () => const StressScreen(market: true),
  'ranks': () => const StressScreen(market: false),
  'album': () => const AlbumScreen(),
  'albumbench': () => const AlbumScreen(bench: true),
};

class CenterButton extends StatelessWidget {
  const CenterButton({super.key, required this.label, required this.onPress});

  final String label;
  final VoidCallback onPress;

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: Colors.white,
      child: Center(
        child: GestureDetector(
          onTap: () {
            pressedAt = clock.elapsedMicroseconds;
            onPress();
          },
          child: Container(
            width: 300,
            height: 120,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: const Color(0xff2f6fde),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Text(
              label,
              style: const TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w700,
                color: Colors.white,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class SmallRow extends StatelessWidget {
  const SmallRow(this.i, {super.key});

  final int i;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 48,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: colorFor(i),
                borderRadius: BorderRadius.circular(8),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Row $i',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: Color(0xff19232d),
                    ),
                  ),
                  Text(
                    subtitles[i % subtitles.length],
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 12,
                      color: Color(0xff5b6672),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class Row72 extends StatelessWidget {
  const Row72(this.i, {super.key});

  final int i;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 72,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Row(
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: colorFor(i),
                borderRadius: BorderRadius.circular(24),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Item #$i',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: Color(0xff19232d),
                    ),
                  ),
                  Text(
                    subtitles[i % subtitles.length],
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 14,
                      color: Color(0xff5b6672),
                    ),
                  ),
                ],
              ),
            ),
            Text(
              '${(i * 7919) % 10000}',
              style: const TextStyle(fontSize: 14, color: Color(0xff19232d)),
            ),
          ],
        ),
      ),
    );
  }
}

class ListScreen extends StatelessWidget {
  const ListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: Colors.white,
      child: ListView.builder(
        itemCount: rows,
        itemExtent: 72,
        itemBuilder: (context, i) => Row72(i),
      ),
    );
  }
}

class Anim extends StatefulWidget {
  const Anim({super.key});

  @override
  State<Anim> createState() => _AnimState();
}

class _AnimState extends State<Anim> with SingleTickerProviderStateMixin {
  late final Ticker ticker;
  double t = 0;
  int ticks = 0;

  @override
  void initState() {
    super.initState();
    ticker = createTicker((elapsed) {
      ticks++;
      setState(() => t = elapsed.inMicroseconds / 1000);
      if (t >= animMs) {
        ticker.stop();
        print('BENCH_ANIM ticks=$ticks ms=${t.round()}');
      }
    })..start();
  }

  @override
  void dispose() {
    ticker.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = t / 1000;

    return ColoredBox(
      color: Colors.white,
      child: Stack(
        children: [
          for (var i = 0; i < boxes; i++)
            Positioned(
              left:
                  (math.sin(s * (0.5 + (i % 7) * 0.15) + i) * 0.45 + 0.5) * 372,
              top:
                  (math.cos(s * (0.4 + (i % 5) * 0.2) + i * 1.3) * 0.45 + 0.5) *
                  820,
              width: 20,
              height: 20,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: colorFor(i),
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class NavHome extends StatelessWidget {
  const NavHome({super.key});

  @override
  Widget build(BuildContext context) {
    return CenterButton(
      label: 'Open details',
      onPress: () => Navigator.of(
        context,
      ).push(MaterialPageRoute<void>(builder: (_) => const NavDetail())),
    );
  }
}

class NavDetail extends StatefulWidget {
  const NavDetail({super.key});

  @override
  State<NavDetail> createState() => _NavDetailState();
}

class _NavDetailState extends State<NavDetail> {
  @override
  void initState() {
    super.initState();
    shown('NAV');
  }

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: Colors.white,
      child: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'Details',
                style: TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w700,
                  color: Color(0xff19232d),
                ),
              ),
            ),
            for (var i = 0; i < 60; i++) SmallRow(i),
          ],
        ),
      ),
    );
  }
}

class MountedRows extends StatefulWidget {
  const MountedRows({super.key});

  @override
  State<MountedRows> createState() => _MountedRowsState();
}

class _MountedRowsState extends State<MountedRows> {
  @override
  void initState() {
    super.initState();
    shown('MOUNT');
  }

  @override
  Widget build(BuildContext context) {
    // A Column mounts every row, like the JS ScrollView with mapped children.
    return ColoredBox(
      color: Colors.white,
      child: SingleChildScrollView(
        child: Column(children: [for (var i = 0; i < 600; i++) SmallRow(i)]),
      ),
    );
  }
}

class Mount extends StatefulWidget {
  const Mount({super.key});

  @override
  State<Mount> createState() => _MountState();
}

class _MountState extends State<Mount> {
  bool open = false;

  @override
  Widget build(BuildContext context) {
    return open
        ? const MountedRows()
        : CenterButton(
            label: 'Render 600 rows',
            onPress: () => setState(() => open = true),
          );
  }
}

class Tap extends StatefulWidget {
  const Tap({super.key});

  @override
  State<Tap> createState() => _TapState();
}

class _TapState extends State<Tap> {
  int count = 0;

  @override
  Widget build(BuildContext context) {
    return CenterButton(
      label: 'Count: $count',
      onPress: () {
        setState(() => count++);
        shown('TAP');
      },
    );
  }
}

class Images extends StatelessWidget {
  const Images({super.key});

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: Colors.white,
      child: ListView.builder(
        itemCount: 300,
        itemExtent: 88,
        itemBuilder: (context, i) => Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: Image.asset(
                  'assets/img_${i % 24}.jpg',
                  width: 96,
                  height: 72,
                  fit: BoxFit.cover,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  'Photo #$i',
                  style: const TextStyle(
                    fontSize: 16,
                    color: Color(0xff19232d),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
