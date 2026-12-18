import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';
import 'api.dart';
import 'config.dart';
import 'demo.dart';
import 'models.dart';
import 'queue.dart';
import 'tracker.dart';
import 'i18n.dart';

const _uuid = Uuid();
String newOpId() => _uuid.v4();
String nowIso() => DateTime.now().toUtc().toIso8601String();

/// Everything the screens read: session, worker, shift, tasks and the offline queue.
class AppState extends ChangeNotifier {
  AppState({Api? api, QueueStore? queueStore, QueueStore? pointStore})
      : api = api ?? Api(),
        _queueStore = queueStore ?? PrefsQueueStore('queue_v1'),
        _pointStore = pointStore ?? PrefsQueueStore('points_v1');
  final Api api;
  final QueueStore _queueStore, _pointStore;
  late final OpQueue queue = OpQueue(api, _queueStore)..onChange = notifyListeners;
  late final Tracker tracker = Tracker(api, _pointStore);

  bool ready = false, offline = false, loading = false;
  Worker? worker;
  Shift? shift;
  List<DriverTask> tasks = [];
  String? error;
  Timer? _timer;

  bool get signedIn => api.signedIn;

  /// Switches the interface language and redraws every screen.
  Future<void> setLang(String lang) async {
    await Lang.set(lang);
    notifyListeners();
  }

  /// Demo mode: sample data on the phone, no server, nothing sent anywhere (see demo.dart).
  DemoClient? demo;
  bool get isDemo => demo != null;
  http.Client? _network;

  Future<void> _useDemo(String? sector) async {
    final d = await DemoClient.load(sector: sector);
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString('demo_state');
    if (saved != null) d.restore(jsonDecode(saved) as Map<String, dynamic>);
    d.onChange = (st) => unawaited(prefs.setString('demo_state', jsonEncode(st)));
    _network ??= api.client;
    api.client = d;
    demo = d;
  }

  /// Starts demo mode from the login screen: returns the sample companies, one per sector, to pick from.
  Future<List<Map<String, dynamic>>> startDemo() async {
    await _useDemo(null);
    final ms = await _afterLogin(await api.postPublic('/v1/auth/demo', const {}));
    notifyListeners();
    return ms;
  }

  /// Back to the real server, with nothing of the demo kept on the phone.
  Future<void> _leaveDemo() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('demo_sector');
    await prefs.remove('demo_state');
    if (demo == null) return;
    await queue.clear();
    await tracker.clear();
    queue.problems.clear();
    api.client = _network ?? http.Client();
    demo = null;
  }

  /// Leaves the demo's company picker without signing in.
  Future<void> cancelDemo() async {
    await _leaveDemo();
    notifyListeners();
  }

  Future<void> boot() async {
    final prefs = await SharedPreferences.getInstance();
    // older versions let the driver type a server address on the login screen: the app now always uses its own
    await prefs.remove('server');
    final demoSector = prefs.getString('demo_sector');
    if (demoSector != null) await _useDemo(demoSector);
    api.onSignedOut = () { worker = null; shift = null; tasks = []; notifyListeners(); };
    await queue.init();
    await tracker.init();
    if (await api.restore()) await refresh();
    ready = true;
    notifyListeners();
    _timer = Timer.periodic(flushEvery, (_) => sync());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  // ---- login ----
  Future<({String? devCode})> requestCode(String phone) async {
    final r = await api.postPublic('/v1/auth/otp/request', {'phone': phone});
    return (devCode: r?['dev_code'] as String?);
  }

  /// Returns the companies the number belongs to; signs in directly when there is one.
  Future<List<Map<String, dynamic>>> verifyCode(String phone, String code) async =>
      _afterLogin(await api.postPublic('/v1/auth/otp/verify', {'phone': phone, 'code': code}));

  /// Email + password; same company handling as the phone login.
  Future<List<Map<String, dynamic>>> signInWithPassword(String email, String password) async =>
      _afterLogin(await api.postPublic('/v1/auth/login', {'email': email.trim(), 'password': password}));

  /// Set when the account has two-step login on: the next step is [verifyMfa].
  String? _mfaToken;
  bool get mfaPending => _mfaToken != null;

  /// Second step: a 6-digit authenticator code, or a recovery code (longer).
  Future<List<Map<String, dynamic>>> verifyMfa(String code) async {
    final c = code.trim();
    final r = await api.postPublic('/v1/auth/mfa/verify', {
      'mfa_token': _mfaToken,
      if (c.length > 6) 'recovery_code': c else 'code': c,
    });
    _mfaToken = null;
    return _afterLogin(r);
  }

  Future<List<Map<String, dynamic>>> _afterLogin(dynamic r) async {
    if (r['mfa_required'] == true) {
      _mfaToken = r['mfa_token'] as String?;
      return [];
    }
    _userToken = r['user_token'];
    final ms = (r['memberships'] as List).map((m) => Map<String, dynamic>.from(m)).toList();
    final drivers = ms.where((m) => m['role_code'] == 'driver').toList();
    final pick = drivers.length == 1 ? drivers : (ms.length == 1 ? ms : null);
    if (pick != null) await chooseCompany(pick.first['tenant_id']);
    return ms;
  }

  String? _userToken;
  Future<void> chooseCompany(String tenantId) async {
    final r = await api.postPublic('/v1/auth/token', {'tenant_id': tenantId}, bearer: _userToken);
    // remembered so that the demo is still on when the app is opened again (from the start of the day)
    if (isDemo) await (await SharedPreferences.getInstance()).setString('demo_sector', tenantId);
    await api.setSession(r['access_token'], r['refresh_token']);
    _userToken = null;
    await refresh();
  }

  Future<void> signOut() async {
    await sync();
    await tracker.stop();
    await api.signOut();
    await _leaveDemo();
    worker = null; shift = null; tasks = [];
    notifyListeners();
  }

  // ---- data ----
  Future<void> refresh() async {
    loading = true;
    notifyListeners();
    try {
      await queue.flush();
      final me = await api.get('/v1/driver/me');
      worker = Worker.fromJson(me['worker']);
      shift = me['open_shift'] == null ? null : Shift.fromJson(me['open_shift']);
      final t = await api.get('/v1/driver/tasks?include=returns');
      tasks = (t['data'] as List).map((j) => DriverTask.fromJson(j)).toList();
      offline = false;
      error = null;
      if (shift != null && !tracker.running) error = await tracker.start();
      if (shift == null && tracker.running) await tracker.stop();
    } on ApiException catch (e) {
      offline = e.isNetwork;
      if (!e.isNetwork) error = e.message;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  /// Background tick: send queued actions and GPS points.
  Future<void> sync() async {
    if (!signedIn) return;
    final before = queue.pending;
    await queue.flush();
    await tracker.flush();
    offline = queue.pending > 0 && queue.pending == before;
    notifyListeners();
  }

  // ---- shift ----
  Future<List<Vehicle>> vehicles() async =>
      ((await api.get('/v1/driver/assets'))['data'] as List).map((j) => Vehicle.fromJson(j)).toList();

  Future<Checklist> checklist(String assetId) async =>
      Checklist.fromJson(Map<String, dynamic>.from(await api.get('/v1/driver/inspection-checklist?asset_id=$assetId&kind=pre_trip')));

  /// Sends a pre-trip inspection. Returns how many critical checks failed (the vehicle is then off the road).
  Future<int> submitInspection(String assetId, Map<String, bool> ok, Map<String, String> notes, {int? odometerKm}) async {
    final r = await api.post('/v1/driver/inspections', {
      'client_op_id': newOpId(),
      'asset_id': assetId,
      'kind': 'pre_trip',
      'results': [
        for (final e in ok.entries) {'code': e.key, 'ok': e.value, if ((notes[e.key] ?? '').trim().isNotEmpty) 'note': notes[e.key]!.trim()},
      ],
      'odometer_km': ?odometerKm,
      'performed_at': nowIso(),
      'confirmed': true,
    });
    return ((r as Map)['critical_failed'] as num?)?.toInt() ?? 0;
  }

  Future<void> startShift({String? assetId, int? odometerKm}) async {
    final r = await api.post('/v1/driver/shifts', {
      'client_op_id': newOpId(),
      'asset_id': ?assetId,
      'odometer_km': ?odometerKm,
      'started_at': nowIso(),
    });
    shift = Shift.fromJson(r);
    error = await tracker.start();
    notifyListeners();
  }

  Future<void> endShift({int? odometerKm}) async {
    final s = shift;
    if (s == null) return;
    await tracker.flush();
    await api.post('/v1/driver/shifts/${s.id}/end', {'odometer_km': ?odometerKm, 'ended_at': nowIso()});
    await tracker.stop();
    shift = null;
    notifyListeners();
  }

  // ---- task actions (queued, applied locally at once) ----
  DriverTask? task(String id) => tasks.where((t) => t.id == id).firstOrNull;

  void _local(String id, DriverTask Function(DriverTask) f) {
    tasks = [for (final t in tasks) t.id == id ? f(t) : t];
    tasks.removeWhere((t) => (t.status == 'completed') || (t.status == 'failed' && (t.stage == 'returned_to_sender' || t.isStop)));
    notifyListeners();
  }

  Future<OpResult?> _syncOp(String taskId, Map<String, dynamic> op, {bool wait = false}) async {
    final id = newOpId();
    await queue.add({'kind': 'sync', 'task_id': taskId, 'op': {'client_op_id': id, 'task_id': taskId, 'occurred_at': nowIso(), ...op}});
    if (!wait) {
      unawaited(queue.flush());
      return null;
    }
    await queue.flush();
    return queue.resultOf(id);
  }

  Future<void> setStatus(String taskId, String status, {String? reasonCode, String? note}) async {
    _local(taskId, (t) => t.copyWith(status: status));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': status, 'reason_code': ?reasonCode, 'note': ?note});
  }

  Future<void> milestone(String taskId, String code, {Map<String, dynamic> extra = const {}}) async {
    final p = await tracker.current();
    // batching starts the concrete age clock: show it at once, the server keeps its own time from this op
    _local(taskId, (t) => t.copyWith(stage: code,
        ticket: t.isConcrete && code == 'loaded' && t.batchedAt == null ? {...t.ticket!, 'batched_at': nowIso()} : null));
    await _syncOp(taskId, {'type': 'milestone', 'code': code, if (p != null) 'lat': p.latitude, if (p != null) 'lng': p.longitude, ...extra});
  }

  /// Staff transport: marks a rider boarded or absent (shown at once, queued offline; the last mark counts).
  Future<void> markRider(String taskId, String riderId, String event) async {
    _local(taskId, (t) => t.copyWith(shuttle: {
          ...?t.shuttle,
          'riders': [for (final r in t.riders) r.id == riderId ? {...r.toJson(), 'event': event} : r.toJson()],
        }));
    await _syncOp(taskId, {'type': 'board', 'rider_id': riderId, 'event': event});
  }

  /// School transport: marks a student boarded, absent or dropped (shown at once, queued offline; the last mark counts).
  /// A young child going home is dropped with the name of the adult who took them.
  Future<void> markStudent(String taskId, String studentId, String event, {String? receivedBy}) async {
    _local(taskId, (t) => t.copyWith(school: {
          ...?t.school,
          'students': [for (final x in t.students) x.id == studentId ? {...x.toJson(), 'event': event, 'received_by': receivedBy} : x.toJson()],
        }));
    await _syncOp(taskId, {'type': 'student', 'student_id': studentId, 'event': event, 'received_by': ?receivedBy});
  }

  /// Cold chain: a temperature reading on the route, typed from the truck's display (queued offline like any op).
  Future<String?> tempReading(String routeTaskId, double celsius) async {
    final r = await _syncOp(routeTaskId, {'type': 'temp', 'reading_c': celsius}, wait: true);
    if (r != null && !r.ok) return _refused(routeTaskId, r);
    return null;
  }

  /// Driver supply: checking in accepts the day-shift if needed, records the check-in with the position (the office sees
  /// how far from the site it was) and starts the shift. Queued in order, so it works offline too.
  Future<void> checkIn(String taskId) async {
    final t = task(taskId);
    if (t == null) return;
    final p = await tracker.current();
    _local(taskId, (x) => x.copyWith(status: 'in_progress', stage: 'check_in'));
    if (t.status == 'assigned') await _syncOp(taskId, {'type': 'task_status', 'to_status': 'accepted'});
    await _syncOp(taskId, {'type': 'milestone', 'code': 'check_in', if (p != null) 'lat': p.latitude, if (p != null) 'lng': p.longitude});
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'in_progress'});
  }

  /// Checking out ends the shift: the server computes the worked hours from check-in to check-out.
  Future<void> checkOut(String taskId) async {
    final p = await tracker.current();
    _local(taskId, (x) => x.copyWith(status: 'completed', stage: 'check_out'));
    await _syncOp(taskId, {'type': 'milestone', 'code': 'check_out', if (p != null) 'lat': p.latitude, if (p != null) 'lng': p.longitude});
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'completed'});
  }

  /// In-house trip: the driver takes the vehicle with its odometer (and fuel), which starts the trip. Online the server answers
  /// at once so a wrong reading shows on the screen; offline both steps are queued in order.
  Future<String?> vehicleOut(String taskId, {required int odometerKm, int? fuel}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'vehicle_out', 'odometer_km': odometerKm, 'fuel': ?fuel}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'in_progress', stage: 'vehicle_out'));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'in_progress'});
    return null;
  }

  /// Bringing the vehicle back records the odometer and ends the trip; the office sees the distance at once.
  Future<String?> vehicleBack(String taskId, {required int odometerKm, int? fuel}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'vehicle_back', 'odometer_km': odometerKm, 'fuel': ?fuel}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'completed', stage: 'vehicle_back'));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'completed'});
    return null;
  }

  /// Hired machine: the operator starts work with the hour meter (checked online at once; queued offline), which starts the day.
  Future<String?> workStart(String taskId, double meter) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'work_start', 'meter_hours': meter}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'in_progress', stage: 'work_start'));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'in_progress'});
    return null;
  }

  /// End of the working day: hour meter, downtime from breakdowns and the site supervisor who confirmed; ends the day.
  /// Cranes: a lift done with the wind speed read on site, or aborted with the reason; checked online at once (wind limit, approval).
  Future<String?> markLift(String taskId, String liftId, String event, {double? wind, String? note}) async {
    final r = await _syncOp(taskId, {'type': 'lift', 'lift_id': liftId, 'event': event, 'wind_ms': ?wind, 'note': ?note}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (t) => t.copyWith(lifts: [for (final x in t.lifts ?? const []) if (x is Map && x['id'] == liftId) {...x, 'status': event} else x]));
    return null;
  }

  /// Waste round: a point collected (bins emptied) or missed (reason); shown at once and queued offline, the last mark counts.
  Future<void> markVisit(String taskId, String pointId, String event, {int? bins, String? reason}) async {
    _local(taskId, (t) => t.copyWith(waste: {
          ...?t.waste,
          'points': [for (final x in (t.waste?['points'] as List? ?? const [])) if (x is Map && x['id'] == pointId) {...x, 'event': event, 'bins_emptied': bins, 'reason': reason} else x],
        }));
    await _syncOp(taskId, {'type': 'visit', 'point_id': pointId, 'event': event, 'bins': ?bins, 'reason': ?reason});
  }

  /// Waste round: a tip at the landfill with the weighbridge ticket and the net weight (checked online at once when possible).
  Future<String?> addDump(String taskId, {required String ticketNo, required double netKg, String? facility}) async {
    final r = await _syncOp(taskId, {'type': 'dump', 'ticket_no': ticketNo, 'net_kg': netKg, 'facility': ?facility}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (t) => t.copyWith(waste: {...?t.waste, 'tickets': t.wasteTickets + 1, 'net_kg': ((t.waste?['net_kg'] as num?) ?? 0) + netKg}));
    return null;
  }

  /// Patrol: a checkpoint scanned (the tag typed or read on the spot, checked online at once) or skipped with a reason.
  Future<String?> markCheckpoint(String taskId, String checkpointId, String event, {String? tag, String? reason, String? note}) async {
    final p = await tracker.current();
    final r = await _syncOp(taskId, {'type': 'scan', 'checkpoint_id': checkpointId, 'event': event, 'tag': ?tag, 'reason': ?reason, 'note': ?note,
      if (p != null) 'lat': p.latitude, if (p != null) 'lng': p.longitude}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (t) => t.copyWith(security: {
          ...?t.security,
          'checkpoints': [for (final x in (t.security?['checkpoints'] as List? ?? const [])) if (x is Map && x['id'] == checkpointId) {...x, 'event': event, 'reason': reason} else x],
        }));
    return null;
  }

  /// Patrol: an incident with its category, severity and description (sent at once, queued offline).
  Future<String?> reportIncident(String taskId, {required String category, required String severity, required String description}) async {
    final p = await tracker.current();
    final r = await _syncOp(taskId, {'type': 'incident', 'category': category, 'severity': severity, 'note': description,
      if (p != null) 'lat': p.latitude, if (p != null) 'lng': p.longitude}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (t) => t.copyWith(security: {...?t.security, 'incidents': t.incidentCount + 1}));
    return null;
  }

  Future<String?> workEnd(String taskId, double meter, {double downtime = 0, required String signedBy}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'work_end', 'meter_hours': meter, 'downtime_hours': downtime, 'received_by': signedBy}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'completed', stage: 'work_end'));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'completed'});
    return null;
  }

  /// Service visit: the result, the work done, the parts used and the customer's name; checked online at once, then ends the visit.
  Future<String?> serviceDone(String taskId, {required String result, required String workDone, required String signedBy, List<Map<String, dynamic>> parts = const []}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'work_done', 'result': result, 'note': workDone, 'received_by': signedBy, 'parts': parts}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'completed', stage: 'work_done'));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'completed'});
    return null;
  }

  /// Taxi: the drop with the trip km and the payment (checked online at once), then ends the ride.
  Future<String?> taxiDropped(String taskId, {double? km, required String payment}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'tx_dropped', 'trip_km': ?km, 'payment': payment}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'completed', stage: 'tx_dropped'));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'completed'});
    return null;
  }

  /// Oilfield journey: a stage checked online at once (the inspection with its checklist, the departure needs the plan approved).
  Future<String?> oilgasStage(String taskId, String code, {Map<String, bool>? checks}) async {
    final p = await tracker.current();
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': code, 'checks': ?checks, if (p != null) 'lat': p.latitude, if (p != null) 'lng': p.longitude}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(stage: code));
    return null;
  }

  /// Utilities work order: a stage checked online at once (isolation with the safety checklist and the permit, the repair with its result).
  Future<String?> utilitiesStage(String taskId, String code, {Map<String, bool>? checks, String? result, String? note}) async {
    final p = await tracker.current();
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': code, 'checks': ?checks, 'result': ?result, 'note': ?note, if (p != null) 'lat': p.latitude, if (p != null) 'lng': p.longitude}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(stage: code));
    return null;
  }

  /// Pest control: arrived, or the treatment (products used, infestation, receiver) checked online at once.
  Future<String?> pestStage(String taskId, String code, {List<Map<String, dynamic>>? applications, String? infestation, String? receivedBy, String? note}) async {
    final p = await tracker.current();
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': code, 'applications': ?applications, 'infestation': ?infestation, 'received_by': ?receivedBy, 'note': ?note,
      if (p != null) 'lat': p.latitude, if (p != null) 'lng': p.longitude}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(stage: code));
    return null;
  }

  /// Garden visit: arrived, or the work done (services, irrigation state, green waste bags) checked online at once.
  Future<String?> landscapeStage(String taskId, String code, {List<String>? services, String? irrigation, int? bags, String? receivedBy, String? note}) async {
    final p = await tracker.current();
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': code, 'services': ?services, 'irrigation': ?irrigation, 'waste_bags': ?bags, 'received_by': ?receivedBy, 'note': ?note,
      if (p != null) 'lat': p.latitude, if (p != null) 'lng': p.longitude}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(stage: code));
    return null;
  }

  /// Tour bus: the group on board, with the head count and the odometer (checked online at once against the seats).
  Future<String?> tourBoarded(String taskId, {required int headcount, required int odometer}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'tr_boarded', 'headcount': headcount, 'odometer_km': odometer}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(stage: 'tr_boarded'));
    return null;
  }

  /// Tour bus: back, with the head count, the odometer and why fewer came back; then ends the trip.
  Future<String?> tourReturned(String taskId, {required int headcount, required int odometer, String? note}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'tr_returned', 'headcount': headcount, 'odometer_km': odometer, 'note': ?note}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'completed', stage: 'tr_returned'));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'completed'});
    return null;
  }

  /// Tanker: the litres filled and where (checked online at once against the tanker's capacity).
  Future<String?> tankFilled(String taskId, {required int litres, String? source}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'tank_filled', 'litres': litres, 'note': ?source}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(stage: 'tank_filled'));
    return null;
  }

  /// Tanker: the litres discharged and the receiver; then ends the trip.
  Future<String?> tankDischarged(String taskId, {required int litres, required String receivedBy}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'tank_discharged', 'litres': litres, 'received_by': receivedBy}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'completed', stage: 'tank_discharged'));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'completed'});
    return null;
  }

  /// Container leg: picked up with the number read on the box (checked by the server) and the seal; checked online at once.
  Future<String?> containerPicked(String taskId, {required String containerNo, String? sealNo}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'ctr_picked', 'container_no': containerNo, 'seal_no': ?sealNo}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(stage: 'ctr_picked'));
    return null;
  }

  /// Container leg: dropped with the receiver's name or the gate receipt; then ends the leg.
  Future<String?> containerDropped(String taskId, {String? receivedBy, String? gateRef}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'ctr_dropped', 'received_by': ?receivedBy, 'gate_ref': ?gateRef}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'completed', stage: 'ctr_dropped'));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'completed'});
    return null;
  }

  /// Move: unloaded at the new home with the receiver's name (and any damage noted); checked online at once, then ends the move.
  Future<String?> moveDone(String taskId, {required String receivedBy, String? note}) async {
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': 'unloaded', 'received_by': receivedBy, 'note': ?note}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'completed', stage: 'unloaded'));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'completed'});
    return null;
  }

  /// Rental car: handed over to the renter (odometer, fuel, the renter's name) or taken back; checked online at once, then ends the task.
  Future<String?> rentalStep(String taskId, {required bool collect, required int odometerKm, int? fuel, String? receivedBy}) async {
    final code = collect ? 'collected' : 'handover';
    final r = await _syncOp(taskId, {'type': 'milestone', 'code': code, 'odometer_km': odometerKm, 'fuel': ?fuel, 'received_by': ?receivedBy}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'completed', stage: code));
    await _syncOp(taskId, {'type': 'task_status', 'to_status': 'completed'});
    return null;
  }

  /// Distribution route: the driver checked the load list (with the odometer) before leaving.
  Future<String?> loadChecked(String routeId, {int? odometerKm}) async {
    final r = await _syncOp(routeId, {'type': 'milestone', 'code': 'load_checked', 'odometer_km': ?odometerKm}, wait: true);
    if (r != null && !r.ok) return _refused(routeId, r);
    _local(routeId, (x) => x.copyWith(stage: 'load_checked'));
    return null;
  }

  /// Leaving the depot opens the route's stops (the server does the same when the op arrives).
  Future<void> depart(String routeId) async {
    final ref = task(routeId)?.routeRef;
    tasks = [for (final t in tasks) t.isStop && t.routeRef == ref && t.status == 'assigned' ? t.copyWith(status: 'accepted') : t];
    await setStatus(routeId, 'in_progress');
  }

  /// A stop: delivered and returned quantities, the cash for a cash customer, who received. Online the server answers at once.
  Future<String?> stopProof(String taskId, {required Map<String, double> delivered, Map<String, double> returned = const {}, Map<String, double> damaged = const {}, String? cash, String? receivedBy}) async {
    final r = await _syncOp(taskId, {'type': 'stop', 'delivered': delivered, if (returned.isNotEmpty) 'returned': returned, if (damaged.isNotEmpty) 'damaged': damaged, 'cash_collected': ?cash, 'received_by': ?receivedBy}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'completed'));
    return null;
  }

  /// The stop could not be served (shop closed, refused...).
  Future<String?> stopClosed(String taskId, String reason, {String? note}) async {
    final r = await _syncOp(taskId, {'type': 'stop', 'closed_reason': reason, 'note': ?note}, wait: true);
    if (r != null && !r.ok) return _refused(taskId, r);
    _local(taskId, (x) => x.copyWith(status: 'failed'));
    return null;
  }

  /// Back at the depot after the last stop: the odometer closes the route's distance and the route ends.
  Future<String?> routeBack(String routeId, {int? odometerKm}) async {
    final r = await _syncOp(routeId, {'type': 'milestone', 'code': 'route_back', 'odometer_km': ?odometerKm}, wait: true);
    if (r != null && !r.ok) return _refused(routeId, r);
    _local(routeId, (x) => x.copyWith(status: 'completed', stage: 'route_back'));
    await _syncOp(routeId, {'type': 'task_status', 'to_status': 'completed'});
    return null;
  }

  String _refused(String taskId, OpResult r) {
    queue.problems.removeWhere((p) => p.taskId == taskId && p.reason == r.reason);
    notifyListeners();
    return rejectReasons[r.reason] ?? r.reason ?? 'رُفض الطلب';
  }

  /// Checks the recipient's PIN with the server when online (so a wrong PIN is known at once).
  /// Offline it is queued and checked when the phone reconnects. Returns null when accepted or queued.
  Future<String?> provePin(String taskId, String pin) async {
    final r = await _syncOp(taskId, {'type': 'pod', 'method': 'pin', 'pin': pin}, wait: true);
    if (r != null && !r.ok) {
      queue.problems.removeWhere((p) => p.taskId == taskId && p.reason == r.reason);
      notifyListeners();
      return rejectReasons[r.reason] ?? r.reason ?? 'رُفض الرمز';
    }
    _local(taskId, (t) => t.copyWith(hasProof: true));
    return null;
  }

  Future<void> provePhoto(String taskId, Uint8List jpeg, {String? recipientName}) async {
    await queue.add({
      'kind': 'photo', 'task_id': taskId, 'upload_op': newOpId(), 'pod_op': newOpId(),
      'b64': base64Encode(jpeg), 'content_type': 'image/jpeg', 'recipient_name': recipientName, 'occurred_at': nowIso(),
    });
    _local(taskId, (t) => t.copyWith(hasProof: true));
    unawaited(queue.flush());
  }

  /// The site engineer signs the concrete delivery ticket: poured and returned m³, with an optional photo of the
  /// signature or paper ticket. Online without a photo the server answers at once, so a refusal shows on the screen.
  Future<String?> signTicket(String taskId, {required double poured, required double returned, required String signedBy, Uint8List? jpeg}) async {
    final fields = {'poured_m3': poured, 'returned_m3': returned, 'signed_by': signedBy};
    if (jpeg != null) {
      await queue.add({
        'kind': 'photo', 'task_id': taskId, 'upload_op': newOpId(), 'pod_op': newOpId(), 'then': 'ticket', 'fields': fields,
        'b64': base64Encode(jpeg), 'content_type': 'image/jpeg', 'occurred_at': nowIso(),
      });
      _local(taskId, (t) => t.copyWith(hasProof: true));
      unawaited(queue.flush());
      return null;
    }
    final r = await _syncOp(taskId, {'type': 'ticket', ...fields}, wait: true);
    if (r != null && !r.ok) {
      queue.problems.removeWhere((p) => p.taskId == taskId && p.reason == r.reason);
      notifyListeners();
      return rejectReasons[r.reason] ?? r.reason ?? 'رُفضت التذكرة';
    }
    _local(taskId, (t) => t.copyWith(hasProof: true));
    return null;
  }

  Future<void> collectCod(String taskId, int fils) async {
    await queue.add({'kind': 'cod', 'task_id': taskId, 'body': {'client_op_id': newOpId(), 'task_id': taskId, 'amount': filsToMoney(fils), 'collected_at': nowIso()}});
  }

  void dismissProblems() {
    queue.problems.clear();
    notifyListeners();
  }
}
