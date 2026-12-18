import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:fleet_driver/core/demo.dart';
import 'package:fleet_driver/core/models.dart';

Map<String, dynamic> sample() => jsonDecode(File('assets/demo/demo.json').readAsStringSync()) as Map<String, dynamic>;

void main() {
  test('every sector has a worker and tasks the app can read', () {
    final d = DemoClient(sample());
    expect(d.sectors.length, 25);
    for (final s in d.sectors) {
      d.choose(s['code']);
      final me = d.handle('GET', Uri.parse('/v1/driver/me'), const {}).$2 as Map;
      expect(Worker.fromJson(Map<String, dynamic>.from(me['worker'])).displayName, isNotEmpty, reason: s['code']);
      final tasks = (d.handle('GET', Uri.parse('/v1/driver/tasks?include=returns'), const {}).$2 as Map)['data'] as List;
      expect(tasks, isNotEmpty, reason: s['code']);
      for (final t in tasks) {
        DriverTask.fromJson(Map<String, dynamic>.from(t));
      }
    }
  });

  test('the sample day moves to today, times of day unchanged', () {
    final data = sample();
    final captured = DateTime.parse(data['captured_at']);
    final d = DemoClient(data, sector: 'staffing', now: captured.add(const Duration(days: 10)));
    final tasks = (d.handle('GET', Uri.parse('/v1/driver/tasks'), const {}).$2 as Map)['data'] as List;
    final first = DriverTask.fromJson(Map<String, dynamic>.from(tasks.first));
    final orig = DriverTask.fromJson(Map<String, dynamic>.from(((sample()['sectors'] as List).firstWhere((s) => s['code'] == 'staffing')['tasks'] as List).first));
    expect(first.windowFrom!.difference(orig.windowFrom!), const Duration(days: 10));
    expect(first.attributes['work_date'], isNot(orig.attributes['work_date']));
  });

  test('actions are kept: a shift opens and a delivered task leaves the list', () {
    final d = DemoClient(sample(), sector: 'delivery');
    Map me() => d.handle('GET', Uri.parse('/v1/driver/me'), const {}).$2 as Map;
    List tasks() => (d.handle('GET', Uri.parse('/v1/driver/tasks'), const {}).$2 as Map)['data'] as List;
    expect(me()['open_shift'], isNull);
    d.handle('POST', Uri.parse('/v1/driver/shifts'), {'started_at': DateTime.now().toUtc().toIso8601String()});
    expect(me()['open_shift'], isNotNull);
    final n = tasks().length;
    final id = tasks().first['id'];
    final r = d.handle('POST', Uri.parse('/v1/driver/sync'), {'ops': [
      {'client_op_id': 'a', 'task_id': id, 'type': 'milestone', 'code': 'picked_up'},
      {'client_op_id': 'b', 'task_id': id, 'type': 'pod', 'method': 'pin', 'pin': '1234'},
      {'client_op_id': 'c', 'task_id': id, 'type': 'task_status', 'to_status': 'completed'},
    ]}).$2 as Map;
    expect((r['results'] as List).map((x) => x['result']), everyElement('applied'));
    expect(tasks().length, n - 1);
    d.choose('delivery');
    expect(tasks().length, n, reason: 'choosing the sector again starts fresh');
  });

  test('a demo day kept on the phone is picked up again', () {
    final a = DemoClient(sample(), sector: 'delivery');
    a.handle('POST', Uri.parse('/v1/driver/shifts'), {'started_at': DateTime.now().toUtc().toIso8601String()});
    final saved = jsonDecode(jsonEncode(a.state)) as Map<String, dynamic>;
    final b = DemoClient(sample(), sector: 'delivery')..restore(saved);
    expect((b.handle('GET', Uri.parse('/v1/driver/me'), const {}).$2 as Map)['open_shift'], isNotNull);
    final c = DemoClient(sample(), sector: 'school')..restore(saved);
    expect((c.handle('GET', Uri.parse('/v1/driver/me'), const {}).$2 as Map)['open_shift'], isNull, reason: 'another sector starts fresh');
  });

  test('a session token is needed before driver calls', () {
    final d = DemoClient(sample());
    expect(d.handle('GET', Uri.parse('/v1/driver/me'), const {}).$1, 401);
    final ms = (d.handle('POST', Uri.parse('/v1/auth/demo'), const {}).$2 as Map)['memberships'] as List;
    d.handle('POST', Uri.parse('/v1/auth/token'), {'tenant_id': ms.first['tenant_id']});
    expect(d.handle('GET', Uri.parse('/v1/driver/me'), const {}).$1, 200);
  });
}
