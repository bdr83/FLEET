import 'package:url_launcher/url_launcher.dart';
import 'material.dart';
import '../core/models.dart';
import 'theme.dart';

/// Colours for a task's status, the same everywhere a task is shown.
({Color bg, Color fg}) statusColors(BuildContext context, String status) {
  final dark = Theme.of(context).brightness == Brightness.dark;
  Color mix(Color c) => dark ? c.withValues(alpha: .22) : c.withValues(alpha: .12);
  return switch (status) {
    'in_progress' => (bg: mix(brand), fg: dark ? const Color(0xFF7DD3E8) : brandDeep),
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
        padding: const EdgeInsets.fromLTRB(4, 20, 4, 10),
        child: Row(children: [
          Expanded(child: Text(text, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700))),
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
