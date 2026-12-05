import 'package:shared_preferences/shared_preferences.dart';
import 'i18n_en.dart';

/// Interface language. Arabic is the source of every screen; English comes from a dictionary keyed by the Arabic text
/// (i18n_en.dart, the same approach as the web app). The choice is saved on the device. Data typed by people is not translated.
class Lang {
  static String current = 'ar';
  static bool get en => current == 'en';

  static Future<void> load() async {
    final v = (await SharedPreferences.getInstance()).getString('lang');
    current = v == 'en' ? 'en' : 'ar';
  }

  static Future<void> set(String v) async {
    current = v == 'en' ? 'en' : 'ar';
    await (await SharedPreferences.getInstance()).setString('lang', current);
  }
}

final _arabic = RegExp(r'[؀-ۿ]');
final _run = RegExp(r'[؀-ۿ][؀-ۿً-ٟ\s،؛؟«»\-–—/()\[\]]*[؀-ۿ»)\]]|[؀-ۿ]');
final _trail = RegExp(r'[\s:.،؛؟!…\-–—]+$');
final _lead = RegExp(r'^[\s:.،؛؟!…\-–—(«]+');
const _punct = {'،': ',', '؛': ';', '؟': '?', '«': '“', '»': '”'};
String _latin(String s) => s.replaceAllMapped(RegExp('[،؛؟«»]'), (m) => _punct[m[0]]!);
String _norm(String s) => s.replaceAll(RegExp(r'\s+'), ' ').trim();

String? _lookup(Map<String, String> d, String raw) {
  final k = _norm(raw);
  final hit = d[k];
  if (hit != null) return hit;
  final lead = _lead.firstMatch(k)?[0] ?? '';
  final rest = k.substring(lead.length);
  final tail = _trail.firstMatch(rest)?[0] ?? '';
  final core = rest.substring(0, rest.length - tail.length);
  if (core.isEmpty) return null;
  if (core != k && d[core] != null) return _latin(lead) + d[core]! + _latin(tail);
  // the dictionary may hold the text with its punctuation ("رمز التحقق:") while the screen shows it without, or the other way round
  final bare = _bare(d)[core];
  return bare == null ? null : _latin(lead) + bare + _latin(tail);
}

final _bareCache = Expando<Map<String, String>>();
Map<String, String> _bare(Map<String, String> d) => _bareCache[d] ??= {
      for (final e in d.entries)
        e.key.replaceAll(_lead, '').replaceAll(_trail, ''): e.value.replaceAll(RegExp(r'^[\s:.,;?!…\-–—(“]+'), '').replaceAll(RegExp(r'[\s:.,;?!…\-–—]+$'), ''),
    };

String? _greedy(Map<String, String> d, String run) {
  final words = _norm(run).split(' ');
  if (words.length < 2) return null;
  final out = <String>[];
  for (var i = 0; i < words.length;) {
    String? e;
    var j = words.length;
    for (; j > i; j--) {
      e = _lookup(d, words.sublist(i, j).join(' '));
      if (e != null) break;
    }
    if (e == null) return null;
    out.add(e);
    i = j;
  }
  return out.join(' ');
}

/// Translates a text: the whole text first, then each Arabic run in it ("5 دقائق", "تسليم $name"). Unknown text stays Arabic.
String translate(String text, [Map<String, String> dict = en]) {
  if (!_arabic.hasMatch(text)) return text;
  final whole = _lookup(dict, text);
  if (whole != null) {
    final pre = RegExp(r'^\s*').firstMatch(text)![0]!;
    final post = RegExp(r'\s*$').firstMatch(text)![0]!;
    return pre + whole + post;
  }
  var changed = false;
  final out = text.replaceAllMapped(_run, (m) {
    final s = m[0]!;
    final e = _lookup(dict, s) ?? _greedy(dict, s);
    if (e == null) return s;
    changed = true;
    final a = RegExp(r'^\s*').firstMatch(s)![0]!;
    final b = RegExp(r'\s*$').firstMatch(s)![0]!;
    return a + e + b;
  });
  return changed ? _latin(out) : text;
}

/// The text in the interface language.
String tr(String ar) => Lang.en ? translate(ar) : ar;
String? trOrNull(String? ar) => ar == null ? null : tr(ar);
