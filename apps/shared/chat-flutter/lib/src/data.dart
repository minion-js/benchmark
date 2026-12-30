import 'dart:convert';

import 'package:flutter/services.dart';

const server = 'http://127.0.0.1:8787';

typedef Json = Map<String, dynamic>;

class Person {
  Person(Json json) : name = json['name'], avatar = json['avatar'];

  final String name;
  final String avatar;
}

class Chat {
  Chat(Json json)
    : id = json['id'],
      title = json['title'],
      avatar = json['avatar'],
      isGroup = json['isGroup'],
      preview = json['preview'],
      time = json['time'],
      unread = json['unread'];

  final int id;
  final String title;
  final String avatar;
  final bool isGroup;
  final String preview;
  final int time;
  int unread;
}

sealed class Message {
  Message({required this.id, required this.author, required this.time});

  factory Message.parse(Json json) {
    final (int id, int author, int time) = (json['id'], json['author'], json['time']);

    return switch (json['kind']) {
      'text' => TextMessage(id: id, author: author, time: time, text: json['text']),
      'emoji' => EmojiMessage(id: id, author: author, time: time, text: json['text']),
      'reply' => ReplyMessage(
        id: id,
        author: author,
        time: time,
        text: json['text'],
        replyTo: json['replyTo'],
      ),
      'link' => LinkMessage(
        id: id,
        author: author,
        time: time,
        text: json['text'],
        link: Link(json['link']),
      ),
      'photo' => PhotoMessage(id: id, author: author, time: time, photo: Photo(json['photo'])),
      'video' => VideoMessage(id: id, author: author, time: time, video: Video(json['video'])),
      'voice' => VoiceMessage(id: id, author: author, time: time, voice: Voice(json['voice'])),
      _ => StickerMessage(id: id, author: author, time: time, file: json['sticker']['file']),
    };
  }

  final int id;
  final int author;
  final int time;

  bool get isOwn => author == 0;
  bool get hasBubble => true;
  String get text => '';

  /// What a quote or a search result shows.
  String get label => text;
}

class TextMessage extends Message {
  TextMessage({required super.id, required super.author, required super.time, required this.text});

  @override
  final String text;
}

class EmojiMessage extends TextMessage {
  EmojiMessage({
    required super.id,
    required super.author,
    required super.time,
    required super.text,
  });

  @override
  bool get hasBubble => false;
}

class ReplyMessage extends TextMessage {
  ReplyMessage({
    required super.id,
    required super.author,
    required super.time,
    required super.text,
    required this.replyTo,
  });

  final int replyTo;
}

class LinkMessage extends TextMessage {
  LinkMessage({
    required super.id,
    required super.author,
    required super.time,
    required super.text,
    required this.link,
  });

  final Link link;
}

class PhotoMessage extends Message {
  PhotoMessage({
    required super.id,
    required super.author,
    required super.time,
    required this.photo,
  });

  final Photo photo;

  @override
  bool get hasBubble => false;
  @override
  String get label => 'Photo';
}

class VideoMessage extends Message {
  VideoMessage({
    required super.id,
    required super.author,
    required super.time,
    required this.video,
  });

  final Video video;

  @override
  bool get hasBubble => false;
  @override
  String get label => 'Video';
}

class VoiceMessage extends Message {
  VoiceMessage({
    required super.id,
    required super.author,
    required super.time,
    required this.voice,
  });

  final Voice voice;

  @override
  String get label => 'Voice message';
}

class StickerMessage extends Message {
  StickerMessage({
    required super.id,
    required super.author,
    required super.time,
    required this.file,
  });

  final String file;

  @override
  bool get hasBubble => false;
  @override
  String get label => 'Sticker';
}

class Link {
  Link(Json json)
    : url = json['url'],
      site = json['site'],
      title = json['title'],
      description = json['description'],
      image = json['image'];

  final String url;
  final String site;
  final String title;
  final String description;
  final String image;
}

class Photo {
  Photo(Json json)
    : file = json['file'],
      size = Size((json['width'] as int).toDouble(), (json['height'] as int).toDouble());

  final String file;
  final Size size;
}

class Video {
  Video(Json json)
    : file = json['file'],
      poster = json['poster'],
      seconds = json['seconds'],
      size = Size((json['width'] as int).toDouble(), (json['height'] as int).toDouble());

  final String file;
  final String poster;
  final num seconds;
  final Size size;
}

class Voice {
  Voice(Json json)
    : file = json['file'],
      seconds = json['seconds'],
      wave = (json['wave'] as List).cast<int>();

  final String file;
  final num seconds;
  final List<int> wave;
}

late final List<Person> people;
late final List<Chat> chats;

Future<List<Json>> _load(String name) async {
  final bytes = await rootBundle.load('packages/chat/assets/$name');
  final list = utf8.decoder.fuse(json.decoder).convert(Uint8List.sublistView(bytes));

  return (list! as List).cast<Json>();
}

Future<void> loadDirectory() async {
  final [peopleJson, chatsJson] = await Future.wait([_load('people.json'), _load('chats.json')]);
  people = peopleJson.map(Person.new).toList();
  chats = chatsJson.map(Chat.new).toList();
}

Future<List<Message>> loadMessages(int chat) async =>
    (await _load('messages/$chat.json')).map(Message.parse).toList();

Person personOf(int id) => people[id - 1];

String nameOf(int author) => author == 0 ? 'You' : personOf(author).name;
