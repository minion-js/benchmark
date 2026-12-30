import 'dart:convert';
import 'dart:io';

import 'data.dart';

const _address = 'ws://127.0.0.1:8787/stream';

sealed class StreamEvent {}

class NewMessage extends StreamEvent {
  NewMessage(this.message);

  final Message message;
}

class Typing extends StreamEvent {
  Typing(this.author);

  final int? author;
}

/// The messages for chat 1. Connected at launch.
final Stream<StreamEvent> stream = Stream.fromFuture(WebSocket.connect(_address))
    .asyncExpand((socket) => socket)
    .map((frame) {
      final Json json = jsonDecode(frame);

      return json['type'] == 'typing'
          ? Typing(json['author'])
          : NewMessage(Message.parse(json['message']));
    })
    .asBroadcastStream();
