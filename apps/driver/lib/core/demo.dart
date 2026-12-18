import 'dart:convert';
import 'package:flutter/services.dart' show rootBundle;
import 'package:http/http.dart' as http;

/// Demo mode: the whole app works with no server. This client answers the driver API on the phone from sample data
/// (assets/demo/demo.json: one sample company per sector, recorded from the real API) and keeps every action in memory,
/// so a sector can be tried from the first task to the last. Leaving demo mode, or picking a sector again, starts it fresh.
class DemoClient extends http.BaseClient {
  DemoClient(this.data, {String? sector, DateTime? now}) : _now = now { // ignore: prefer_initializing_formals
    _rebase();
    if (sector != null) choose(sector);
  }

  /// Loads the sample data bundled with the app.
  static Future<DemoClient> load({String? sector}) async =>
      DemoClient(jsonDecode(await rootBundle.loadString('assets/demo/demo.json')) as Map<String, dynamic>, sector: sector);

  final Map<String, dynamic> data;
  final DateTime? _now;
  DateTime get now => _now ?? DateTime.now();

  List<Map<String, dynamic>> get sectors => [for (final s in data['sectors'] as List) Map<String, dynamic>.from(s)];

  /// The sector being tried (its sample company), its tasks and the open shift.
  String? sector;
  Map<String, dynamic>? _company;
  List<Map<String, dynamic>> _tasks = [];
  Map<String, dynamic>? _shift;
  int _seq = 0;
  String? get sectorName => _company?['name'] as String?;

  /// Called after every change, so the app can keep the demo day on the phone across restarts.
  void Function(Map<String, dynamic> state)? onChange;

  /// What was done so far in the sector being tried.
  Map<String, dynamic> get state => {'sector': sector, 'tasks': _tasks, 'shift': _shift, 'seq': _seq};

  /// Picks up a demo day kept on the phone (same sector), or starts the sector fresh.
  void restore(Map<String, dynamic>? saved) {
    if (saved == null || saved['sector'] != sector) return;
    _tasks = [for (final t in saved['tasks'] as List) Map<String, dynamic>.from(t as Map)];
    _shift = saved['shift'] == null ? null : Map<String, dynamic>.from(saved['shift'] as Map);
    _seq = (saved['seq'] as num?)?.toInt() ?? 0;
  }

  void choose(String code) {
    final s = (data['sectors'] as List).cast<Map>().firstWhere((x) => x['code'] == code);
    sector = code;
    _company = Map<String, dynamic>.from(s);
    // a fresh copy each time, so trying a sector again starts from the beginning
    _tasks = [for (final t in jsonDecode(jsonEncode(s['tasks'])) as List) Map<String, dynamic>.from(t)];
    _shift = null;
  }

  /// The sample day was recorded on one date: every date and time in it moves to today (Kuwait), times of day unchanged.
  void _rebase() {
    final captured = DateTime.parse(data['captured_at'] as String);
    final kw = const Duration(hours: 3);
    DateTime day(DateTime t) {
      final k = t.toUtc().add(kw);
      return DateTime.utc(k.year, k.month, k.day);
    }
    final days = day(now).difference(day(captured)).inDays;
    if (days == 0) return;
    final shift = Duration(days: days);
    String ymd(DateTime d) => '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
    final iso = RegExp(r'^\d{4}-\d{2}-\d{2}T'), date = RegExp(r'^\d{4}-\d{2}-\d{2}$'), compact = RegExp(r'(?<=\D|^)(20\d{2})(\d{2})(\d{2})(?=\D|$)');
    Object? walk(Object? v) {
      if (v is Map) return {for (final e in v.entries) e.key: walk(e.value)};
      if (v is List) return [for (final x in v) walk(x)];
      if (v is String) {
        if (iso.hasMatch(v)) return DateTime.parse(v).add(shift).toUtc().toIso8601String();
        if (date.hasMatch(v)) return ymd(DateTime.parse('${v}T00:00:00Z').add(shift));
        // references that carry the date (SR-1001-1-20261218)
        return v.replaceAllMapped(compact, (m) {
          final d = DateTime.tryParse('${m[1]}-${m[2]}-${m[3]}T00:00:00Z');
          return d == null ? m[0]! : ymd(d.add(shift)).replaceAll('-', '');
        });
      }
      return v;
    }
    data['sectors'] = walk(data['sectors']);
  }

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    // a short pause, so buttons and spinners behave as they do with a server
    await Future<void>.delayed(const Duration(milliseconds: 120));
    Object? body;
    if (request is http.Request && request.headers['content-type'] == 'application/json' && request.body.isNotEmpty) {
      body = jsonDecode(request.body);
    }
    final (status, out) = handle(request.method, request.url, body is Map ? Map<String, dynamic>.from(body) : const {});
    if (request.method != 'GET' && sector != null) onChange?.call(state);
    final bytes = utf8.encode(jsonEncode(out));
    return http.StreamedResponse(Stream.value(bytes), status, headers: {'content-type': 'application/json'}, request: request);
  }

  /// One API call: (HTTP status, JSON answer).
  (int, Object?) handle(String method, Uri url, Map<String, dynamic> body) {
    final path = url.path;
    final c = _company;
    switch ((method, path)) {
      case ('POST', '/v1/auth/demo'):
        return (200, {
          'user_token': 'demo',
          'memberships': [
            for (final s in sectors) {'tenant_id': s['code'], 'tenant_name': s['name'], 'tenant_status': 'trial', 'role_code': 'demo'},
          ],
        });
      case ('POST', '/v1/auth/token'):
        choose(body['tenant_id'] as String);
        return (200, {'access_token': 'demo', 'refresh_token': 'demo'});
      case ('POST', '/v1/auth/refresh'):
        return (200, {'access_token': 'demo', 'refresh_token': 'demo'});
      case ('POST', '/v1/auth/logout'):
        return (200, {});
    }
    if (c == null) return (401, {'message': 'demo'});
    switch ((method, path)) {
      case ('GET', '/v1/driver/me'):
        return (200, {'worker': c['worker'], 'open_shift': _shift});
      case ('GET', '/v1/driver/tasks'):
        return (200, {'data': [for (final t in _tasks) if (!const {'completed', 'failed', 'cancelled'}.contains(t['status'])) t]});
      case ('GET', '/v1/driver/assets'):
        return (200, {'data': c['assets']});
      case ('GET', '/v1/driver/inspection-checklist'):
        final lists = Map<String, dynamic>.from(c['checklists'] as Map? ?? const {});
        return (200, lists[url.queryParameters['asset_id']] ?? (lists.isEmpty ? {'name': '', 'items': []} : lists.values.first));
      case ('POST', '/v1/driver/inspections'):
        final lists = Map<String, dynamic>.from(c['checklists'] as Map? ?? const {});
        final items = ((lists[body['asset_id']] ?? const {'items': []}) as Map)['items'] as List;
        final critical = {for (final i in items) if (i['severity'] == 'critical') i['code']};
        final failed = (body['results'] as List? ?? const []).where((r) => r['ok'] == false && critical.contains(r['code'])).length;
        return (201, {'id': 'demo-inspection-${++_seq}', 'critical_failed': failed});
      case ('POST', '/v1/driver/shifts'):
        final asset = (c['assets'] as List).cast<Map>().where((a) => a['id'] == body['asset_id']).firstOrNull;
        _shift = {
          'id': 'demo-shift-${++_seq}',
          'started_at': body['started_at'] ?? now.toUtc().toIso8601String(),
          'asset_id': body['asset_id'],
          'plate_no': asset?['plate_no'],
          'start_odometer_km': body['odometer_km'],
        };
        return (201, _shift);
      case ('POST', '/v1/driver/sync'):
        return (200, {
          'results': [for (final op in body['ops'] as List? ?? const []) {'client_op_id': op['client_op_id'], 'result': 'applied', ..._apply(Map<String, dynamic>.from(op))}],
        });
      case ('POST', '/v1/driver/cod'):
        return (201, {'id': 'demo-cod-${++_seq}'});
      case ('POST', '/v1/driver/files'):
        return (201, {'file_key': 'demo/${++_seq}.jpg'});
      case ('POST', '/v1/driver/locations'):
        return (200, {'accepted': (body['points'] as List?)?.length ?? 0});
    }
    if (method == 'POST' && RegExp(r'^/v1/driver/shifts/[^/]+/end$').hasMatch(path)) {
      _shift = null;
      return (200, {});
    }
    return (404, {'message': 'غير متاح في النسخة التجريبية'});
  }

  /// Applies one driver action to the sample task, the way the server records it, so the screens follow on a refresh.
  Map<String, dynamic> _apply(Map<String, dynamic> op) {
    final t = _tasks.where((x) => x['id'] == op['task_id']).firstOrNull;
    if (t == null) return {};
    List<Map<String, dynamic>> list(Map? parent, String key) => [for (final x in (parent?[key] as List? ?? const [])) Map<String, dynamic>.from(x as Map)];
    Map<String, dynamic> mark(Map<String, dynamic> parent, String key, Object? id, Map<String, dynamic> changes) =>
        {...parent, key: [for (final x in list(parent, key)) x['id'] == id ? {...x, ...changes} : x]};
    switch (op['type']) {
      case 'task_status':
        t['status'] = op['to_status'];
        // leaving the depot opens the route's stops
        if (op['to_status'] == 'in_progress' && t['sector_pack'] == 'distribution@1') {
          final ref = (t['attributes'] as Map?)?['route_ref'];
          for (final s in _tasks) {
            final a = s['attributes'] as Map?;
            if (a?['kind'] == 'stop' && a?['route_ref'] == ref && s['status'] == 'assigned') s['status'] = 'accepted';
          }
        }
      case 'milestone':
        t['stage'] = op['code'];
        if (op['code'] == 'loaded' && t['ticket'] is Map && (t['ticket'] as Map)['batched_at'] == null) {
          t['ticket'] = {...t['ticket'] as Map, 'batched_at': op['occurred_at']};
        }
      case 'pod':
        t['has_proof'] = true;
      case 'ticket':
        t['has_proof'] = true;
        if (t['ticket'] is Map) t['ticket'] = {...t['ticket'] as Map, 'signed': true};
      case 'board':
        t['shuttle'] = mark(Map<String, dynamic>.from(t['shuttle'] as Map? ?? {}), 'riders', op['rider_id'], {'event': op['event']});
      case 'student':
        t['school'] = mark(Map<String, dynamic>.from(t['school'] as Map? ?? {}), 'students', op['student_id'], {'event': op['event'], 'received_by': op['received_by']});
      case 'lift':
        t['lifts'] = [for (final x in list(t, 'lifts')) x['id'] == op['lift_id'] ? {...x, 'status': op['event']} : x];
      case 'visit':
        t['waste'] = mark(Map<String, dynamic>.from(t['waste'] as Map? ?? {}), 'points', op['point_id'],
            {'event': op['event'], 'bins_emptied': op['bins'], 'reason': op['reason']});
      case 'dump':
        final w = Map<String, dynamic>.from(t['waste'] as Map? ?? {});
        t['waste'] = {...w, 'tickets': ((w['tickets'] as num?) ?? 0) + 1, 'net_kg': ((w['net_kg'] as num?) ?? 0) + ((op['net_kg'] as num?) ?? 0)};
      case 'scan':
        t['security'] = mark(Map<String, dynamic>.from(t['security'] as Map? ?? {}), 'checkpoints', op['checkpoint_id'], {'event': op['event'], 'reason': op['reason']});
        return op['event'] == 'scanned' ? {'verified': true} : {};
      case 'incident':
        final sec = Map<String, dynamic>.from(t['security'] as Map? ?? {});
        t['security'] = {...sec, 'incidents': ((sec['incidents'] as num?) ?? 0) + 1};
      case 'stop':
        t['status'] = op['closed_reason'] != null ? 'failed' : 'completed';
    }
    t['version'] = ((t['version'] as num?) ?? 0) + 1;
    return {};
  }
}
