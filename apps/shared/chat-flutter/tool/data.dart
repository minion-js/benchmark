// Copies the generated data that the apps package: dart run tool/data.dart <data folder>
import 'dart:io';

void main(List<String> arguments) {
  final source = arguments.single;
  final assets = Platform.script.resolve('../assets/').toFilePath();

  Directory('${assets}messages').createSync(recursive: true);

  for (final name in ['people.json', 'chats.json']) {
    File('$source/$name').copySync('$assets$name');
  }

  for (final file in Directory('$source/messages').listSync().cast<File>()) {
    file.copySync('${assets}messages/${file.uri.pathSegments.last}');
  }
}
