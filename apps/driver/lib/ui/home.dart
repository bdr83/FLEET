import 'material.dart';
import '../core/i18n.dart';
import '../core/api.dart';
import '../core/models.dart';
import 'inspection.dart';
import 'profile.dart';
import 'task.dart';
import 'theme.dart';
import 'widgets.dart';

/// Signed-in shell: Today (what to do now), all tasks, and the driver's account, switched from a bottom bar.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final active = s.tasks.where((t) => t.status != 'failed').length;
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: IndexedStack(index: _tab, children: [
          _TodayTab(onAllTasks: () => setState(() => _tab = 1)),
          const _TasksTab(),
          const ProfileScreen(),
        ]),
      ),
      extendBody: true,
      bottomNavigationBar: _NavBar(
        index: _tab,
        onTap: (i) => setState(() => _tab = i),
        items: [
          (icon: Icons.home_outlined, on: Icons.home_rounded, label: 'اليوم', badge: 0, dot: false),
          (icon: Icons.assignment_outlined, on: Icons.assignment, label: 'المهام', badge: active, dot: false),
          (icon: Icons.person_outline, on: Icons.person, label: 'حسابي', badge: 0, dot: s.queue.pending > 0),
        ],
      ),
    );
  }
}

typedef _NavItem = ({IconData icon, IconData on, String label, int badge, bool dot});

/// Floating bottom bar: white pill, the open tab as a dark square with its label.
class _NavBar extends StatelessWidget {
  const _NavBar({required this.index, required this.onTap, required this.items});
  final int index;
  final ValueChanged<int> onTap;
  final List<_NavItem> items;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return SafeArea(
      top: false,
      minimum: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      child: Container(
        height: 70,
        padding: const EdgeInsets.symmetric(horizontal: 8),
        decoration: BoxDecoration(
          color: cs.surface,
          borderRadius: BorderRadius.circular(26),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: .10), blurRadius: 28, offset: const Offset(0, 10))],
        ),
        child: Row(children: [
          for (var i = 0; i < items.length; i++)
            Expanded(
              child: Semantics(
                selected: i == index,
                button: true,
                label: tr(items[i].label),
                excludeSemantics: true,
                child: InkWell(
                  borderRadius: BorderRadius.circular(18),
                  onTap: () => onTap(i),
                  child: Center(
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 220),
                      curve: Curves.easeOut,
                      height: 52,
                      padding: EdgeInsets.symmetric(horizontal: i == index ? 16 : 12),
                      decoration: BoxDecoration(color: i == index ? cs.inverseSurface : Colors.transparent, borderRadius: BorderRadius.circular(18)),
                      child: Row(mainAxisSize: MainAxisSize.min, children: [
                        Badge(
                          isLabelVisible: items[i].badge > 0 || items[i].dot,
                          smallSize: 8,
                          backgroundColor: i == index ? cs.primary : null,
                          label: items[i].badge > 0 ? Text('${items[i].badge}') : null,
                          child: Icon(i == index ? items[i].on : items[i].icon, color: i == index ? cs.onInverseSurface : cs.onSurfaceVariant),
                        ),
                        if (i == index) ...[
                          const SizedBox(width: 8),
                          Text(items[i].label, style: TextStyle(color: cs.onInverseSurface, fontWeight: FontWeight.w600, fontSize: 14)),
                        ],
                      ]),
                    ),
                  ),
                ),
              ),
            ),
        ]),
      ),
    );
  }
}

/// The app's mark: a blue ring, as on the icon.
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 40});
  final double size;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      width: size, height: size,
      decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: cs.primary, width: size * .26)),
    );
  }
}

/// Kuwait-time greeting for the header.
String greeting(DateTime now) {
  final h = now.toUtc().add(const Duration(hours: 3)).hour;
  return h >= 4 && h < 12 ? 'صباح الخير' : 'مساء الخير';
}

/// The task to do next: the one in progress, otherwise the first one still open.
DriverTask? nextTask(List<DriverTask> tasks) {
  final open = tasks.where((t) => t.status != 'failed').toList();
  if (open.isEmpty) return null;
  return open.firstWhere((t) => t.status == 'in_progress', orElse: () => open.first);
}

class _TodayTab extends StatelessWidget {
  const _TodayTab({required this.onAllTasks});
  final VoidCallback onAllTasks;

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final active = s.tasks.where((t) => t.status != 'failed').toList();
    final returns = s.tasks.where((t) => t.status == 'failed').toList();
    final next = nextTask(s.tasks);
    final rest = active.where((t) => t != next).toList();
    final cod = active.fold<int>(0, (a, t) => a + t.codFils);
    return RefreshIndicator(
      onRefresh: s.refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 120),
        children: [
          Row(children: [
            const BrandMark(size: 36),
            const SizedBox(width: 10),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(greeting(DateTime.now()), style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant)),
                s.worker == null ? Text('مهامي', style: text.titleMedium) : DataText(s.worker!.displayName, style: text.titleMedium, maxLines: 1, overflow: TextOverflow.ellipsis),
              ]),
            ),
            if (s.loading) const Padding(padding: EdgeInsetsDirectional.only(end: 8), child: SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))),
            _SyncIcon(pending: s.queue.pending, offline: s.offline, onTap: s.sync),
          ]),
          const SizedBox(height: 22),
          Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text('مهام اليوم', style: text.displaySmall),
            const SizedBox(width: 10),
            Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 2),
              decoration: BoxDecoration(color: cs.primary, borderRadius: BorderRadius.circular(8)),
              child: Ltr('${active.length}', style: TextStyle(color: cs.onPrimary, fontWeight: FontWeight.w700, fontSize: 14)),
            ),
          ]),
          const SizedBox(height: 16),
          if (s.isDemo) const DemoBanner(),
          if (s.offline) _Banner(icon: Icons.cloud_off, text: 'لا يوجد اتصال. تُحفظ أعمالك على الجهاز وتُرسل تلقائيًا (${s.queue.pending})'),
          if (s.error != null) _Banner(icon: Icons.error_outline, text: s.error!, error: true),
          if (s.queue.problems.isNotEmpty) _ProblemsCard(problems: s.queue.problems, onDismiss: s.dismissProblems),
          const _ShiftCard(),
          const SizedBox(height: 12),
          Row(children: [
            Expanded(child: _Stat(value: '${active.length}', label: 'مهامي', icon: Icons.assignment_outlined, tone: _Tone.blue)),
            const SizedBox(width: 10),
            Expanded(child: _Stat(value: '${active.where((t) => t.status == 'in_progress').length}', label: 'قيد التنفيذ', icon: Icons.local_shipping_outlined)),
            const SizedBox(width: 10),
            Expanded(child: _Stat(value: filsToMoney(cod), label: 'تحصيل (د.ك)', icon: Icons.payments_outlined, tone: _Tone.ink)),
          ]),
          if (next == null)
            const EmptyState(icon: Icons.inbox_outlined, text: 'لا توجد مهام مسندة إليك الآن', hint: 'اسحب للأسفل للتحديث')
          else ...[
            SectionTitle('المهمة التالية'),
            _NextCard(task: next),
            if (rest.isNotEmpty) ...[
              SectionTitle('بعدها', trailing: rest.length > 3 ? TextButton(onPressed: onAllTasks, child: Text('الكل (${active.length})')) : null),
              for (final t in rest.take(3)) TaskTile(task: t),
            ],
          ],
          if (returns.isNotEmpty) ...[
            SectionTitle('للإرجاع إلى المرسل'),
            for (final t in returns) TaskTile(task: t),
          ],
        ],
      ),
    );
  }
}

enum _Tone { plain, blue, ink }

class _Stat extends StatelessWidget {
  const _Stat({required this.value, required this.label, required this.icon, this.tone = _Tone.plain});
  final String value, label;
  final IconData icon;
  final _Tone tone;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final (bg, fg, sub) = switch (tone) {
      _Tone.blue => (cs.primary, cs.onPrimary, cs.onPrimary.withValues(alpha: .78)),
      _Tone.ink => (cs.inverseSurface, cs.onInverseSurface, cs.onInverseSurface.withValues(alpha: .7)),
      _Tone.plain => (cs.surface, cs.onSurface, cs.onSurfaceVariant),
    };
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(20)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, size: 20, color: sub),
        const SizedBox(height: 10),
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: Ltr(value, style: TextStyle(fontSize: 24, fontWeight: FontWeight.w600, color: fg, height: 1.1)),
        ),
        const SizedBox(height: 2),
        Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: sub)),
      ]),
    );
  }
}

/// The lines that describe a task on a card, by sector.
List<Widget> taskLines(BuildContext context, DriverTask t) => [
      if (t.recipientName != null) DataText(t.recipientName!),
      if (t.parcelLine != null) Text(t.parcelLine!),
      if (t.isRoute) Text('${t.stopsCount} توقفات · ${t.loadList.length} أصناف'),
      if (t.isStop) Text(t.payCash ? 'نقدًا عند التسليم' : 'على الحساب'),
      if (t.isInternal && t.purpose != null) Text('${t.purpose}${t.requester != null ? ' · ${t.requester}' : ''}'),
      if (t.isStaffing && t.shift != null) Row(children: [const Text('الدوام '), Ltr(t.shift!), if (t.workDate != null) ...[const Text(' · '), Ltr(t.workDate!)]]),
    ];

/// The next task, large: the route, who and when, then the money on a blue bar with the button that opens it.
class _NextCard extends StatelessWidget {
  const _NextCard({required this.task});
  final DriverTask task;
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final t = task;
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    void open() => Navigator.of(context).push(MaterialPageRoute(builder: (_) => TaskScreen(taskId: t.id)));
    final square = IconButton.styleFrom(minimumSize: const Size(44, 44), backgroundColor: cs.onPrimary.withValues(alpha: .16), foregroundColor: cs.onPrimary);
    return Card(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        InkWell(
          onTap: open,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(18, 16, 18, 16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                StatusPill(task: t),
                const SizedBox(width: 8),
                if (t.ref != null) Flexible(child: Ltr(t.ref!, style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant))),
                const Spacer(),
                if (s.queue.hasPendingFor(t.id)) Padding(padding: const EdgeInsetsDirectional.only(end: 6), child: Icon(Icons.schedule_send, size: 18, color: cs.onSurfaceVariant)),
                if (t.windowTo != null) Text('حتى ${kwTime(t.windowTo)}', style: text.bodySmall?.copyWith(fontWeight: FontWeight.w600)),
              ]),
              const SizedBox(height: 16),
              RouteLine(from: fromPlace(t), to: toPlace(t), fromNote: fromPlace(t) == null ? null : 'الاستلام', toNote: 'التسليم'),
              const SizedBox(height: 14),
              t.address.isEmpty ? Text('بدون عنوان', style: text.titleMedium) : DataText(t.address, style: text.titleMedium?.copyWith(height: 1.35)),
              DefaultTextStyle.merge(
                style: TextStyle(color: cs.onSurfaceVariant),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: taskLines(context, t)),
              ),
            ]),
          ),
        ),
        Container(
          color: cs.primary,
          padding: const EdgeInsetsDirectional.fromSTEB(18, 10, 10, 10),
          child: Row(children: [
            Expanded(
              child: t.codFils > 0
                  ? Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                      Text('تحصيل عند التسليم', style: TextStyle(color: cs.onPrimary.withValues(alpha: .78), fontSize: 12)),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: AlignmentDirectional.centerStart,
                        child: Row(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
                          Ltr(filsToMoney(t.codFils), style: TextStyle(color: cs.onPrimary, fontSize: 24, fontWeight: FontWeight.w500)),
                          const SizedBox(width: 4),
                          Text('د.ك', style: TextStyle(color: cs.onPrimary.withValues(alpha: .78), fontSize: 13)),
                        ]),
                      ),
                    ])
                  : Text('بلا تحصيل', style: TextStyle(color: cs.onPrimary, fontSize: 16, fontWeight: FontWeight.w500)),
            ),
            IconButton(tooltip: tr('الملاحة'), style: square, onPressed: () => navigateTo(t), icon: const Icon(Icons.navigation_outlined)),
            if (t.recipientPhone != null) ...[
              const SizedBox(width: 6),
              IconButton(tooltip: tr('اتصال'), style: square, onPressed: () => callPhone(t.recipientPhone!), icon: const Icon(Icons.call_outlined)),
            ],
            const SizedBox(width: 6),
            FilledButton(
              onPressed: open,
              style: FilledButton.styleFrom(minimumSize: const Size(0, 48), backgroundColor: cs.surface, foregroundColor: cs.onSurface, padding: const EdgeInsets.symmetric(horizontal: 18)),
              child: const Text('فتح المهمة'),
            ),
          ]),
        ),
      ]),
    );
  }
}

enum _Filter { all, open, returns }

class _TasksTab extends StatefulWidget {
  const _TasksTab();
  @override
  State<_TasksTab> createState() => _TasksTabState();
}

class _TasksTabState extends State<_TasksTab> {
  _Filter _f = _Filter.all;
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final open = s.tasks.where((t) => t.status != 'failed').toList();
    final returns = s.tasks.where((t) => t.status == 'failed').toList();
    final shown = switch (_f) { _Filter.all => [...open, ...returns], _Filter.open => open, _Filter.returns => returns };
    Widget chip(_Filter f, String label, int n) => Padding(
          padding: const EdgeInsetsDirectional.only(end: 8),
          child: ChoiceChip(label: Text('$label ($n)'), selected: _f == f, onSelected: (_) => setState(() => _f = f), showCheckmark: false),
        );
    return RefreshIndicator(
      onRefresh: s.refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(18, 24, 18, 120),
        children: [
          Text('المهام', style: Theme.of(context).textTheme.displaySmall),
          const SizedBox(height: 12),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(children: [
              chip(_Filter.all, 'الكل', open.length + returns.length),
              chip(_Filter.open, 'الحالية', open.length),
              if (returns.isNotEmpty) chip(_Filter.returns, 'للإرجاع', returns.length),
            ]),
          ),
          const SizedBox(height: 12),
          if (shown.isEmpty) const EmptyState(icon: Icons.inbox_outlined, text: 'لا توجد مهام هنا'),
          for (final t in shown) TaskTile(task: t),
        ],
      ),
    );
  }
}

class _SyncIcon extends StatelessWidget {
  const _SyncIcon({required this.pending, required this.offline, required this.onTap});
  final int pending;
  final bool offline;
  final Future<void> Function() onTap;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return IconButton.filledTonal(
      tooltip: tr(pending == 0 ? 'كل شيء مُرسل' : '$pending بانتظار الإرسال'),
      onPressed: onTap,
      style: IconButton.styleFrom(minimumSize: const Size(46, 46), backgroundColor: offline ? cs.errorContainer : cs.surface, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
      icon: Badge(
        isLabelVisible: pending > 0,
        label: Text('$pending'),
        child: Icon(offline ? Icons.cloud_off : (pending > 0 ? Icons.cloud_upload_outlined : Icons.cloud_done_outlined)),
      ),
    );
  }
}

class _Banner extends StatelessWidget {
  const _Banner({required this.icon, required this.text, this.error = false});
  final IconData icon;
  final String text;
  final bool error;
  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: error ? c.errorContainer : c.secondaryContainer, borderRadius: BorderRadius.circular(14)),
      child: Row(children: [Icon(icon, size: 20), const SizedBox(width: 10), Expanded(child: Text(text))]),
    );
  }
}

class _ProblemsCard extends StatelessWidget {
  const _ProblemsCard({required this.problems, required this.onDismiss});
  final List problems;
  final VoidCallback onDismiss;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Card(
          color: Theme.of(context).colorScheme.errorContainer,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('رفض الخادم بعض الإجراءات', style: TextStyle(fontWeight: FontWeight.bold)),
              for (final p in problems) Text('• ${rejectReasons[p.reason] ?? p.reason}'),
              Align(alignment: AlignmentDirectional.centerEnd, child: TextButton(onPressed: onDismiss, child: const Text('فهمت'))),
            ]),
          ),
        ),
      );
}

class _ShiftCard extends StatelessWidget {
  const _ShiftCard();
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final shift = s.shift;
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    if (shift == null) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(children: [
              Container(
                width: 44, height: 44,
                decoration: BoxDecoration(color: cs.surfaceContainer, borderRadius: BorderRadius.circular(12)),
                child: Icon(Icons.pause_rounded, color: cs.onSurfaceVariant),
              ),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('الوردية مغلقة', style: text.titleMedium),
                Text('ابدأ الوردية لاستلام المهام ومشاركة موقعك مع المكتب.', style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant)),
              ])),
            ]),
            const SizedBox(height: 14),
            FilledButton.icon(key: const Key('start-shift'), onPressed: () => _startShift(context), icon: const Icon(Icons.play_arrow_rounded), label: const Text('بدء الوردية')),
          ]),
        ),
      );
    }
    return Container(
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(22), color: ink),
      padding: const EdgeInsets.fromLTRB(18, 16, 14, 16),
      child: DefaultTextStyle.merge(
        style: const TextStyle(color: Colors.white),
        child: Row(children: [
          Container(width: 10, height: 10, decoration: const BoxDecoration(color: Color(0xFF4ADE80), shape: BoxShape.circle)),
          const SizedBox(width: 10),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('الوردية مفتوحة منذ ${kwTime(shift.startedAt)}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: Colors.white)),
            shift.plateNo != null
                ? Row(children: [const Text('المركبة: ', style: TextStyle(color: Colors.white70)), Ltr(shift.plateNo!, style: const TextStyle(color: Colors.white70))])
                : const Text('يُشارك موقعك مع المكتب', style: TextStyle(color: Colors.white70, fontSize: 12.5), overflow: TextOverflow.ellipsis),
          ])),
          OutlinedButton(
            onPressed: () => _endShift(context),
            style: OutlinedButton.styleFrom(
              minimumSize: const Size(0, 40),
              foregroundColor: Colors.white,
              backgroundColor: Colors.white.withValues(alpha: .08),
              side: const BorderSide(color: Colors.white38),
              padding: const EdgeInsets.symmetric(horizontal: 14),
            ),
            child: const Text('إنهاء الوردية'),
          ),
        ]),
      ),
    );
  }


  Future<void> _startShift(BuildContext context) async {
    final s = AppScope.of(context);
    List<Vehicle> vehicles = [];
    try {
      vehicles = await s.vehicles();
    } on ApiException catch (e) {
      if (context.mounted) toast(context, e.message, error: true);
      return;
    }
    if (!context.mounted) return;
    String? asset = vehicles.length == 1 ? vehicles.first.id : null;
    final odo = TextEditingController();
    final go = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, set) => Padding(
          padding: EdgeInsets.fromLTRB(20, 20, 20, 20 + MediaQuery.of(ctx).viewInsets.bottom),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text('بدء الوردية', style: Theme.of(ctx).textTheme.titleLarge),
            const SizedBox(height: 16),
            DropdownButtonFormField<String?>(
              initialValue: asset,
              decoration: const InputDecoration(labelText: 'المركبة'),
              items: [
                const DropdownMenuItem(value: null, child: Text('بدون مركبة (مشيًا أو مركبة خاصة)')),
                for (final v in vehicles) DropdownMenuItem(value: v.id, child: Text(v.plateNo ?? v.type, textDirection: TextDirection.ltr)),
              ],
              onChanged: (v) => set(() => asset = v),
            ),
            if (asset != null) ...[
              const SizedBox(height: 12),
              TextField(controller: odo, keyboardType: TextInputType.number, textDirection: TextDirection.ltr, decoration: const InputDecoration(labelText: 'قراءة العدّاد (كم) - اختياري')),
            ],
            const SizedBox(height: 16),
            FilledButton(key: const Key('confirm-start'), onPressed: () => Navigator.pop(ctx, true), child: const Text('ابدأ')),
          ]),
        ),
      ),
    );
    if (go != true || !context.mounted) return;
    final odometer = int.tryParse(odo.text.trim());
    final chosen = asset;
    if (chosen != null) {
      // the company may require a recent pre-trip inspection before a shift with a vehicle
      try {
        final cl = await s.checklist(chosen);
        if (!context.mounted) return;
        if (cl.needed) {
          final usable = await Navigator.of(context).push<bool>(
              MaterialPageRoute(builder: (_) => InspectionScreen(assetId: chosen, checklist: cl, odometerKm: odometer)));
          if (usable != true || !context.mounted) return;
        }
      } on ApiException catch (e) {
        if (context.mounted) toast(context, e.message, error: true);
        return;
      }
    }
    try {
      await s.startShift(assetId: asset, odometerKm: odometer);
      if (context.mounted && s.error != null) toast(context, s.error!, error: true);
    } on ApiException catch (e) {
      if (context.mounted) toast(context, e.message, error: true);
    }
  }

  Future<void> _endShift(BuildContext context) async {
    final s = AppScope.of(context);
    final odo = TextEditingController();
    final go = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('إنهاء الوردية؟'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          if (s.tasks.any((t) => t.status == 'in_progress')) const Text('لديك مهمة قيد التنفيذ.'),
          if (s.shift?.assetId != null)
            TextField(controller: odo, keyboardType: TextInputType.number, textDirection: TextDirection.ltr, decoration: const InputDecoration(labelText: 'قراءة العدّاد (كم)')),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('رجوع')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('إنهاء')),
        ],
      ),
    );
    if (go != true) return;
    try {
      await s.endShift(odometerKm: int.tryParse(odo.text.trim()));
    } on ApiException catch (e) {
      if (context.mounted) toast(context, e.message, error: true);
    }
  }
}

/// A task in a list: status, the route, who, when and money at a glance.
class TaskTile extends StatelessWidget {
  const TaskTile({super.key, required this.task});
  final DriverTask task;
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final t = task;
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Card(
        child: InkWell(
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => TaskScreen(taskId: t.id))),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                StatusPill(task: t),
                const SizedBox(width: 8),
                if (t.ref != null) Flexible(child: Ltr(t.ref!, style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant))),
                const Spacer(),
                if (s.queue.hasPendingFor(t.id)) Padding(padding: const EdgeInsetsDirectional.only(end: 6), child: Icon(Icons.schedule_send, size: 18, color: cs.onSurfaceVariant)),
                if (t.windowTo != null) Text('حتى ${kwTime(t.windowTo)}', style: text.bodySmall?.copyWith(fontWeight: FontWeight.w600)),
              ]),
              const SizedBox(height: 10),
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    t.address.isEmpty ? Text('بدون عنوان', style: text.titleMedium) : DataText(t.address, style: text.titleMedium),
                    DefaultTextStyle.merge(
                      style: TextStyle(color: cs.onSurfaceVariant, fontSize: 14),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: taskLines(context, t)),
                    ),
                  ]),
                ),
                if (t.codFils > 0) Container(
                  margin: const EdgeInsetsDirectional.only(start: 8),
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(color: cs.primaryContainer, borderRadius: BorderRadius.circular(12)),
                  child: Column(children: [
                    Ltr(filsToMoney(t.codFils), style: TextStyle(color: cs.onPrimaryContainer, fontWeight: FontWeight.w700, fontSize: 15)),
                    Text('د.ك', style: TextStyle(color: cs.onPrimaryContainer, fontSize: 11)),
                  ]),
                ),
              ]),
            ]),
          ),
        ),
      ),
    );
  }
}
