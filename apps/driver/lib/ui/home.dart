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
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: [
          NavigationDestination(icon: const Icon(Icons.wb_sunny_outlined), selectedIcon: const Icon(Icons.wb_sunny), label: tr('اليوم')),
          NavigationDestination(
            icon: Badge(isLabelVisible: active > 0, label: Text('$active'), child: const Icon(Icons.assignment_outlined)),
            selectedIcon: Badge(isLabelVisible: active > 0, label: Text('$active'), child: const Icon(Icons.assignment)),
            label: tr('المهام'),
          ),
          NavigationDestination(
            icon: Badge(isLabelVisible: s.queue.pending > 0, smallSize: 8, child: const Icon(Icons.person_outline)),
            selectedIcon: const Icon(Icons.person),
            label: tr('حسابي'),
          ),
        ],
      ),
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
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        children: [
          Row(children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(greeting(DateTime.now()), style: text.bodyMedium?.copyWith(color: cs.onSurfaceVariant)),
                s.worker == null ? Text('مهامي', style: text.headlineSmall) : DataText(s.worker!.displayName, style: text.headlineSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
              ]),
            ),
            if (s.loading) const Padding(padding: EdgeInsetsDirectional.only(end: 4), child: SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))),
            _SyncIcon(pending: s.queue.pending, offline: s.offline, onTap: s.sync),
          ]),
          const SizedBox(height: 14),
          if (s.offline) _Banner(icon: Icons.cloud_off, text: 'لا يوجد اتصال. تُحفظ أعمالك على الجهاز وتُرسل تلقائيًا (${s.queue.pending})'),
          if (s.error != null) _Banner(icon: Icons.error_outline, text: s.error!, error: true),
          if (s.queue.problems.isNotEmpty) _ProblemsCard(problems: s.queue.problems, onDismiss: s.dismissProblems),
          const _ShiftCard(),
          const SizedBox(height: 12),
          Row(children: [
            Expanded(child: _Stat(value: '${active.length}', label: 'مهامي', icon: Icons.assignment_outlined)),
            const SizedBox(width: 10),
            Expanded(child: _Stat(value: '${active.where((t) => t.status == 'in_progress').length}', label: 'قيد التنفيذ', icon: Icons.local_shipping_outlined)),
            const SizedBox(width: 10),
            Expanded(child: _Stat(value: filsToMoney(cod), label: 'تحصيل (د.ك)', icon: Icons.payments_outlined, highlight: cod > 0)),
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

class _Stat extends StatelessWidget {
  const _Stat({required this.value, required this.label, required this.icon, this.highlight = false});
  final String value, label;
  final IconData icon;
  final bool highlight;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final c = highlight ? accent : cs.primary;
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 10),
      decoration: BoxDecoration(color: cs.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: cs.outlineVariant)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, size: 20, color: c),
        const SizedBox(height: 6),
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: Ltr(value, style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: cs.onSurface, height: 1.1)),
        ),
        Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: cs.onSurfaceVariant)),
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

/// The next task, large: where, who, when, money, and the two things a driver does with it (open it, drive there).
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
    return Card(
      child: InkWell(
        onTap: open,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Container(
            height: 6,
            decoration: BoxDecoration(gradient: LinearGradient(colors: [cs.primary, cs.primary.withValues(alpha: .35)])),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                StatusPill(task: t),
                const SizedBox(width: 8),
                if (t.ref != null) Flexible(child: Ltr(t.ref!, style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant))),
                const Spacer(),
                if (s.queue.hasPendingFor(t.id)) Padding(padding: const EdgeInsetsDirectional.only(end: 6), child: Icon(Icons.schedule_send, size: 18, color: cs.onSurfaceVariant)),
                if (t.windowTo != null) InfoChip(icon: Icons.schedule, child: Text('حتى ${kwTime(t.windowTo)}')),
              ]),
              const SizedBox(height: 12),
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Padding(padding: const EdgeInsets.only(top: 3), child: Icon(Icons.place, color: cs.primary, size: 22)),
                const SizedBox(width: 8),
                Expanded(child: t.address.isEmpty ? Text('بدون عنوان', style: text.titleLarge) : DataText(t.address, style: text.titleLarge?.copyWith(height: 1.35))),
              ]),
              DefaultTextStyle.merge(
                style: TextStyle(color: cs.onSurfaceVariant),
                child: Padding(
                  padding: const EdgeInsetsDirectional.only(start: 30, top: 2),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: taskLines(context, t)),
                ),
              ),
              if (t.codFils > 0) ...[
                const SizedBox(height: 10),
                InfoChip(icon: Icons.payments_outlined, color: accent, child: Row(mainAxisSize: MainAxisSize.min, children: [const Text('تحصيل '), Ltr('${filsToMoney(t.codFils)} KWD')])),
              ],
              const SizedBox(height: 14),
              Row(children: [
                Expanded(child: FilledButton.icon(onPressed: open, icon: const Icon(Icons.arrow_forward), label: const Text('فتح المهمة'))),
                const SizedBox(width: 8),
                IconButton.filledTonal(
                  tooltip: tr('الملاحة'),
                  style: IconButton.styleFrom(minimumSize: const Size(54, 54), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                  onPressed: () => navigateTo(t),
                  icon: const Icon(Icons.navigation_outlined),
                ),
                if (t.recipientPhone != null) ...[
                  const SizedBox(width: 8),
                  IconButton.filledTonal(
                    tooltip: tr('اتصال'),
                    style: IconButton.styleFrom(minimumSize: const Size(54, 54), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
                    onPressed: () => callPhone(t.recipientPhone!),
                    icon: const Icon(Icons.call_outlined),
                  ),
                ],
              ]),
            ]),
          ),
        ]),
      ),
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
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        children: [
          Text('المهام', style: Theme.of(context).textTheme.headlineSmall),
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
      style: IconButton.styleFrom(backgroundColor: offline ? cs.errorContainer : cs.surface, side: BorderSide(color: cs.outlineVariant)),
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
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        gradient: const LinearGradient(begin: AlignmentDirectional.topStart, end: AlignmentDirectional.bottomEnd, colors: [brand, brandDeep]),
      ),
      padding: const EdgeInsets.fromLTRB(16, 14, 12, 14),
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
              side: const BorderSide(color: Colors.white54),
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

/// A task in a list: status, where, who, when and money at a glance.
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
      padding: const EdgeInsets.only(bottom: 10),
      child: Card(
        child: InkWell(
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => TaskScreen(taskId: t.id))),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    StatusPill(task: t),
                    const SizedBox(width: 8),
                    if (t.ref != null) Flexible(child: Ltr(t.ref!, style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant))),
                    const Spacer(),
                    if (s.queue.hasPendingFor(t.id)) Padding(padding: const EdgeInsetsDirectional.only(end: 6), child: Icon(Icons.schedule_send, size: 18, color: cs.onSurfaceVariant)),
                    if (t.windowTo != null) Text('حتى ${kwTime(t.windowTo)}', style: text.bodySmall?.copyWith(fontWeight: FontWeight.w600)),
                  ]),
                  const SizedBox(height: 8),
                  t.address.isEmpty ? Text('بدون عنوان', style: text.titleMedium) : DataText(t.address, style: text.titleMedium),
                  DefaultTextStyle.merge(
                    style: TextStyle(color: cs.onSurfaceVariant, fontSize: 14),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: taskLines(context, t)),
                  ),
                  if (t.codFils > 0) Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: InfoChip(icon: Icons.payments_outlined, color: accent, child: Row(mainAxisSize: MainAxisSize.min, children: [const Text('تحصيل '), Ltr('${filsToMoney(t.codFils)} KWD')])),
                  ),
                ]),
              ),
              const SizedBox(width: 6),
              Icon(Icons.chevron_right, color: cs.onSurfaceVariant),
            ]),
          ),
        ),
      ),
    );
  }
}
