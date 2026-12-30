import 'dart:io';

/// Test runs play everything with volume 0.
final isSilent =
    const bool.fromEnvironment('SILENT') || Platform.environment['BENCH_SILENT'] == '1';

double audible(double volume) => isSilent ? 0 : volume;
