const _months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const _secondsPerDay = 24 * 60 * 60;

String _twoDigits(int value) => value.toString().padLeft(2, '0');

DateTime _dateOf(int time) => DateTime.fromMillisecondsSinceEpoch(time * 1000, isUtc: true);

int dayOf(int time) => time ~/ _secondsPerDay;

String formatTime(int time) {
  final date = _dateOf(time);

  return '${_twoDigits(date.hour)}:${_twoDigits(date.minute)}';
}

String formatDate(int time) {
  final date = _dateOf(time);

  return '${date.day} ${_months[date.month - 1]} ${date.year}';
}

String formatDuration(num seconds) {
  final whole = seconds.floor();

  return '${whole ~/ 60}:${_twoDigits(whole % 60)}';
}
