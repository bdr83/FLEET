import 'package:url_launcher/url_launcher.dart';
import 'material.dart';
import '../core/models.dart';
import 'theme.dart';

/// Colours for a task's status, the same everywhere a task is shown.
({Color bg, Color fg}) statusColors(BuildContext context, String status) {
  final dark = Theme.of(context).brightness == Brightness.dark;
  Color mix(Color c) => dark ? c.withValues(alpha: .22) : c.withValues(alpha: .12);
  return switch (status) {
    'in_progress' => (bg: mix(brand), fg: dark ? const Color(0xFFD9DBFF) : brandDeep),
    'accepted' => (bg: mix(const Color(0xFF16A34A)), fg: dark ? const Color(0xFF86EFAC) : const Color(0xFF166534)),
    'failed' => (bg: mix(const Color(0xFFDC2626)), fg: dark ? const Color(0xFFFCA5A5) : const Color(0xFF991B1B)),
    'completed' => (bg: mix(const Color(0xFF64748B)), fg: dark ? const Color(0xFFCBD5E1) : const Color(0xFF334155)),
    _ => (bg: mix(accent), fg: dark ? const Color(0xFFFCD34D) : const Color(0xFF92400E)),
  };
}

/// Small rounded label: the task's stage when it has one, otherwise its status.
class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.task});
  final DriverTask task;
  @override
  Widget build(BuildContext context) {
    final c = statusColors(context, task.status);
    final label = task.stage != null ? stageLabels[task.stage] ?? task.stage! : statusLabels[task.status] ?? task.status;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(color: c.bg, borderRadius: BorderRadius.circular(20)),
      child: Text(label, style: TextStyle(color: c.fg, fontWeight: FontWeight.w600, fontSize: 13)),
    );
  }
}

/// Icon + text on a tinted rounded background, for amounts and times on cards.
class InfoChip extends StatelessWidget {
  const InfoChip({super.key, required this.icon, required this.child, this.color});
  final IconData icon;
  final Widget child;
  final Color? color;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final c = color ?? cs.onSurfaceVariant;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(color: c.withValues(alpha: .1), borderRadius: BorderRadius.circular(10)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(icon, size: 16, color: c),
        const SizedBox(width: 5),
        DefaultTextStyle.merge(style: TextStyle(color: c, fontWeight: FontWeight.w600, fontSize: 13.5), child: child),
      ]),
    );
  }
}

/// Section heading above a group of cards.
class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key, this.trailing});
  final String text;
  final Widget? trailing;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 22, 4, 10),
        child: Row(children: [
          Expanded(child: Text(text, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w500, fontSize: 19))),
          ?trailing,
        ]),
      );
}

/// Opens the phone's maps app at the task's destination (coordinates when known, the address otherwise).
Future<void> navigateTo(DriverTask t) async {
  final p = t.target;
  final uri = p != null
      ? Uri.parse('https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}')
      : Uri.parse('https://www.google.com/maps/search/?api=1&query=${Uri.encodeComponent('${t.address}، الكويت')}');
  await launchUrl(uri, mode: LaunchMode.externalApplication);
}

Future<void> callPhone(String phone) => launchUrl(Uri.parse('tel:$phone'));

/// A friendly empty state: a large icon in a soft circle and one line of text.
class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.icon, required this.text, this.hint});
  final IconData icon;
  final String text;
  final String? hint;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 36, horizontal: 16),
      child: Column(children: [
        Container(
          width: 84, height: 84,
          decoration: BoxDecoration(color: cs.primary.withValues(alpha: .1), shape: BoxShape.circle),
          child: Icon(icon, size: 40, color: cs.primary),
        ),
        const SizedBox(height: 14),
        Text(text, textAlign: TextAlign.center, style: Theme.of(context).textTheme.titleMedium),
        if (hint != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text(hint!, textAlign: TextAlign.center, style: TextStyle(color: cs.onSurfaceVariant))),
      ]),
    );
  }
}


/// Pickup → destination on one line, the way a dispatcher draws it: a dark dot, a dashed leg, the vehicle, a blue leg, a blue dot.
class RouteLine extends StatelessWidget {
  const RouteLine({super.key, this.from, required this.to, this.fromNote, this.toNote, this.icon = Icons.local_shipping_outlined});
  final String? from, fromNote, toNote;
  final String to;
  final IconData icon;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    Widget end(String? place, String? note, CrossAxisAlignment a) => ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 120),
          child: Column(crossAxisAlignment: a, children: [
            if (place != null) DataText(place, maxLines: 1, overflow: TextOverflow.ellipsis, style: text.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
            if (note != null) Text(note, style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant)),
          ]),
        );
    Widget dot(Color c) => Container(width: 8, height: 8, decoration: BoxDecoration(color: c, shape: BoxShape.circle));
    return Row(children: [
      if (from != null) ...[end(from, fromNote, CrossAxisAlignment.start), const SizedBox(width: 10)],
      dot(cs.onSurface),
      const SizedBox(width: 4),
      Expanded(child: CustomPaint(size: const Size(double.infinity, 2), painter: _Dashes(cs.outlineVariant.withValues(alpha: 1), dark: Theme.of(context).brightness == Brightness.dark))),
      Container(
        width: 32, height: 32,
        decoration: BoxDecoration(color: cs.primaryContainer, shape: BoxShape.circle),
        child: Icon(icon, size: 17, color: cs.primary),
      ),
      Expanded(child: Container(height: 2, color: cs.primary)),
      const SizedBox(width: 4),
      dot(cs.primary),
      const SizedBox(width: 10),
      end(to, toNote, CrossAxisAlignment.end),
    ]);
  }
}

class _Dashes extends CustomPainter {
  _Dashes(this.color, {required this.dark});
  final Color color;
  final bool dark;
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = dark ? const Color(0xFF4A5060) : const Color(0xFFC3C7D0)
      ..strokeWidth = 2;
    for (double x = 0; x < size.width; x += 7) {
      canvas.drawLine(Offset(x, size.height / 2), Offset(x + 4, size.height / 2), p);
    }
  }

  @override
  bool shouldRepaint(_Dashes old) => old.color != color || old.dark != dark;
}

/// Stage-by-stage progress of a task: filled dots for what is done, a ring for where the driver is now.
class StageSteps extends StatelessWidget {
  const StageSteps({super.key, required this.labels, required this.current});
  final List<String> labels;
  final int current;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      for (var i = 0; i < labels.length; i++)
        Expanded(
          child: Column(children: [
            Row(children: [
              Expanded(child: Container(height: 2, color: i == 0 ? Colors.transparent : (i <= current ? cs.primary : cs.outlineVariant))),
              AnimatedContainer(
                duration: const Duration(milliseconds: 250),
                width: 22, height: 22,
                decoration: BoxDecoration(
                  color: i < current ? cs.primary : cs.surface,
                  shape: BoxShape.circle,
                  border: Border.all(color: i <= current ? cs.primary : cs.outlineVariant, width: i == current ? 6 : 2),
                ),
                child: i < current ? Icon(Icons.check, size: 13, color: cs.onPrimary) : null,
              ),
              Expanded(child: Container(height: 2, color: i == labels.length - 1 ? Colors.transparent : (i < current ? cs.primary : cs.outlineVariant))),
            ]),
            const SizedBox(height: 6),
            Text(labels[i], textAlign: TextAlign.center, maxLines: 2,
                style: TextStyle(fontSize: 11.5, height: 1.25, fontWeight: i == current ? FontWeight.w600 : FontWeight.w400, color: i <= current ? cs.onSurface : cs.onSurfaceVariant)),
          ]),
        ),
    ]);
  }
}

/// Where a trip starts and ends, short enough for a route line (the area when the address has one).
String? fromPlace(DriverTask t) => (t.pickup?['area'] as String?) ?? (t.isFreight && t.pickupLine.isNotEmpty ? t.pickupLine.split('،').first : null);
String toPlace(DriverTask t) => (t.dropoff?['area'] as String?) ?? (t.address.isEmpty ? '—' : t.address.split('،').first);

/// Delivery progress for [StageSteps]: the index of the next step to do (5 when the driver is at the recipient).
const deliverySteps = ['مقبولة', 'عند الاستلام', 'استلمت', 'في الطريق', 'عند المستلم'];
int deliveryStep(DriverTask t) => switch ((t.status, t.stage)) {
      ('assigned', _) => 0,
      ('accepted', null) => 1,
      ('accepted', 'at_pickup') => 2,
      ('accepted', _) => 3,
      ('in_progress', 'at_dropoff') => 5,
      ('in_progress', _) => 4,
      _ => 5,
    };

/// Shown while trying the demo: which sector, and a way back to the sector list.
class DemoBanner extends StatelessWidget {
  const DemoBanner({super.key});
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final cs = Theme.of(context).colorScheme;
    return Container(
      key: const Key('demo-banner'),
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsetsDirectional.fromSTEB(14, 8, 6, 8),
      decoration: BoxDecoration(color: cs.primary.withValues(alpha: .1), borderRadius: BorderRadius.circular(14), border: Border.all(color: cs.primary.withValues(alpha: .3))),
      child: Row(children: [
        Icon(Icons.play_circle_outline, color: cs.primary),
        const SizedBox(width: 10),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('النسخة التجريبية: ${s.demo?.sectorName ?? ''}', style: TextStyle(fontWeight: FontWeight.w700, color: cs.primary)),
          Text('بيانات تجريبية، لا يُرسل شيء لأي شركة', style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
        ])),
        TextButton(onPressed: s.signOut, child: const Text('قطاع آخر')),
      ]),
    );
  }
}
