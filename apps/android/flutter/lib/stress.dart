import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

const _columns = 8;
const _rows = 100;
const _players = 100;
const _sorts = 48;
const _rowHeight = 48.0;
const _sortMs = 250.0;
const _marketMs = 12000.0;
const _palette = [
  Color(0xff3086c5),
  Color(0xff8852bc),
  Color(0xff178a67),
  Color(0xffcf4a60),
];

int _cents(int index, int tick) => 3500 + (index * 7919 + tick * 1133) % 18500;
int _score(int id, int sort) =>
    650 + (id * 137 + sort * (19 * id % 61 + 10)) % 670;

List<int> _order(int sort) =>
    List.generate(_players, (i) => i + 1)..sort((a, b) {
      final diff = _score(b, sort) - _score(a, sort);
      return diff == 0 ? a - b : diff;
    });

class StressScreen extends StatefulWidget {
  const StressScreen({super.key, required this.market});

  final bool market;

  @override
  State<StressScreen> createState() => _StressScreenState();
}

class _StressScreenState extends State<StressScreen> {
  Timer? _warmup;
  int? _frame;
  double? _start;
  double _sortAt = 0;
  int _tick = 0;
  int _commits = 0;
  final _clock = Stopwatch()..start();
  final _sortTimes = <double>[];
  double _progress = 1;
  List<int> _next = _order(0);
  List<int> _previous = _order(0);

  String get _name => widget.market ? 'market' : 'ranks';

  @override
  void initState() {
    super.initState();
    _warmup = Timer(const Duration(seconds: 1), _schedule);
  }

  void _schedule() {
    _frame = SchedulerBinding.instance.scheduleFrameCallback(_step);
  }

  void _step(Duration timestamp) {
    _frame = null;
    final now = timestamp.inMicroseconds / 1000;
    if (_start == null) {
      _start = now;
      _sortAt = now - _sortMs;
      if (widget.market) print('BENCH_STRESS_START $_name');
    }
    if (widget.market) {
      if (now - _start! >= _marketMs) {
        _finish(_cents(_columns * _rows - 1, _tick));
        return;
      }
      setState(() => _tick++);
    } else {
      var nextTick = _tick;
      if (now - _sortAt >= _sortMs) {
        if (_tick == _sorts) {
          setState(() => _progress = 1);
          SchedulerBinding.instance.addPostFrameCallback((_) {
            _finish(_score(_next.first, _tick));
          });
          return;
        }
        nextTick++;
        if (nextTick == 1) {
          _sortAt = now;
          print('BENCH_STRESS_START $_name');
        } else {
          _sortAt += _sortMs;
        }
        final started = _clock.elapsedMicroseconds;
        SchedulerBinding.instance.addPostFrameCallback((_) {
          SchedulerBinding.instance.scheduleFrameCallback((_) {
            _sortTimes.add((_clock.elapsedMicroseconds - started) / 1000);
          });
        });
      }
      final unit = math.min(1.0, (now - _sortAt) / _sortMs);
      setState(() {
        if (nextTick != _tick) {
          _previous = _next;
          _next = _order(nextTick);
          _tick = nextTick;
        }
        _progress = 1 - (1 - unit) * (1 - unit) * (1 - unit);
      });
    }
    SchedulerBinding.instance.addPostFrameCallback((_) => _commits++);
    _schedule();
  }

  void _finish(int check) {
    print(
      'BENCH_STRESS_END $_name ticks=$_tick commits=$_commits check=$check',
    );
    if (!widget.market) {
      print(
        'BENCH_STRESS_SORT_TIMES ${_sortTimes.map((ms) => ms.toStringAsFixed(3)).join(',')}',
      );
    }
  }

  @override
  void dispose() {
    _warmup?.cancel();
    if (_frame case final id?)
      SchedulerBinding.instance.cancelFrameCallbackWithId(id);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: const Color(0xfffafafa),
      child: Padding(
        padding: const EdgeInsets.only(top: 24),
        child: SingleChildScrollView(
          child: widget.market ? _market() : _ranks(),
        ),
      ),
    );
  }

  Widget _market() {
    return Column(
      children: List.generate(
        _rows,
        (row) => SizedBox(
          height: 24,
          child: Row(
            children: List.generate(_columns, (column) {
              final index = row * _columns + column;
              final price = _cents(index, _tick);
              final color = (index + _tick).isEven
                  ? (price.isOdd
                        ? const Color(0xff27895c)
                        : const Color(0xff389975))
                  : (price.isOdd
                        ? const Color(0xffbb4d53)
                        : const Color(0xffca6262));
              return Expanded(
                child: Container(
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: color,
                    border: Border.all(
                      color: const Color(0xffffffff),
                      width: .5,
                    ),
                  ),
                  child: Text(
                    (price / 100).toStringAsFixed(2),
                    maxLines: 1,
                    style: const TextStyle(
                      color: Color(0xffffffff),
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
      ),
    );
  }

  Widget _ranks() {
    return SizedBox(
      width: double.infinity,
      height: _players * _rowHeight,
      child: Stack(
        children: List.generate(_players, (index) {
          final id = _next[index];
          final old = _previous.indexOf(id);
          final change = old - index;
          final y = (old + (index - old) * _progress) * _rowHeight;
          final score = _score(id, _tick);
          const dark = Color(0xff202631);
          const title = TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: dark,
          );
          return Positioned(
            key: ValueKey(id),
            left: 0,
            right: 0,
            top: y,
            height: _rowHeight,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              decoration: BoxDecoration(
                color: index == 0
                    ? const Color(0xfffff5dc)
                    : const Color(0xfffafafa),
                border: const Border(
                  bottom: BorderSide(width: .5, color: Color(0xffe2e5ea)),
                ),
              ),
              child: Row(
                children: [
                  SizedBox(
                    width: 25,
                    child: Text(
                      '${index + 1}',
                      style: const TextStyle(
                        color: Color(0xff5a6470),
                        fontSize: 11,
                      ),
                    ),
                  ),
                  Container(
                    width: 29,
                    height: 29,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: _palette[id % _palette.length],
                    ),
                    child: Text(
                      '$id',
                      style: const TextStyle(
                        color: Color(0xffffffff),
                        fontSize: 11,
                      ),
                    ),
                  ),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.only(left: 10),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Player ${id.toString().padLeft(4, '0')}',
                            style: title,
                          ),
                          Text(
                            'Level ${score ~/ 100}',
                            style: const TextStyle(
                              fontSize: 10,
                              color: Color(0xff66717d),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text('$score', style: title),
                      Text(
                        change > 0
                            ? '▲ $change'
                            : change < 0
                            ? '▼ ${-change}'
                            : ' ',
                        style: TextStyle(
                          fontSize: 10,
                          color: change > 0
                              ? const Color(0xff187e57)
                              : const Color(0xffb94550),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        }),
      ),
    );
  }
}
