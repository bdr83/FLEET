import 'material.dart';
import '../core/i18n.dart';
import 'theme.dart';
import 'widgets.dart';

/// The driver's own page: who is signed in, language, sending status, server, sign out.
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final name = s.worker?.displayName ?? '';
    final initials = name.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).take(2).map((w) => w.characters.first).join();
    final pending = s.queue.pending;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      children: [
        Text('حسابي', style: text.headlineSmall),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(children: [
              CircleAvatar(
                radius: 30,
                backgroundColor: cs.primary.withValues(alpha: .14),
                child: Text(initials.isEmpty ? '؟' : initials, style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: cs.primary)),
              ),
              const SizedBox(width: 14),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                DataText(name, style: text.titleLarge),
                const SizedBox(height: 4),
                Row(children: [
                  Container(width: 8, height: 8, decoration: BoxDecoration(shape: BoxShape.circle, color: s.shift != null ? const Color(0xFF22C55E) : cs.outline)),
                  const SizedBox(width: 6),
                  Text(s.shift != null ? 'الوردية مفتوحة منذ ${kwTime(s.shift!.startedAt)}' : 'الوردية مغلقة', style: TextStyle(color: cs.onSurfaceVariant)),
                ]),
              ])),
            ]),
          ),
        ),
        SectionTitle('اللغة'),
        SegmentedButton<String>(
          showSelectedIcon: false,
          style: SegmentedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
          segments: const [
            ButtonSegment(value: 'ar', label: Text('العربية', textDirection: TextDirection.rtl)),
            ButtonSegment(value: 'en', label: Text('English', textDirection: TextDirection.ltr)),
          ],
          selected: {Lang.current},
          onSelectionChanged: (v) => s.setLang(v.first),
        ),
        SectionTitle('الإرسال'),
        Card(
          child: Column(children: [
            ListTile(
              leading: Icon(s.offline ? Icons.cloud_off : (pending > 0 ? Icons.cloud_upload_outlined : Icons.cloud_done_outlined),
                  color: s.offline ? cs.error : cs.primary),
              title: Text(pending == 0 ? 'كل شيء مُرسل' : '$pending بانتظار الإرسال'),
              subtitle: Text(s.offline ? 'لا يوجد اتصال. تُحفظ أعمالك على الجهاز وتُرسل تلقائيًا' : 'تُرسل أعمالك تلقائيًا كل 20 ثانية'),
              trailing: TextButton(onPressed: s.sync, child: const Text('إرسال الآن')),
            ),
            const Divider(indent: 16, endIndent: 16),
            ListTile(
              leading: Icon(Icons.dns_outlined, color: cs.onSurfaceVariant),
              title: const Text('الخادم'),
              subtitle: Ltr(Uri.parse(s.api.baseUrl).host),
            ),
          ]),
        ),
        const SizedBox(height: 24),
        OutlinedButton.icon(
          style: OutlinedButton.styleFrom(foregroundColor: cs.error, side: BorderSide(color: cs.error.withValues(alpha: .4), width: 1.5)),
          onPressed: () => _signOut(context),
          icon: const Icon(Icons.logout),
          label: const Text('تسجيل الخروج'),
        ),
        const SizedBox(height: 16),
        Center(child: Text('Q8Hub Driver', style: TextStyle(color: cs.onSurfaceVariant, fontSize: 13, fontFamily: appFont))),
      ],
    );
  }

  Future<void> _signOut(BuildContext context) async {
    final s = AppScope.of(context);
    final go = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('تسجيل الخروج؟'),
        content: Text(s.queue.pending > 0 ? 'سنحاول إرسال ما بانتظار الإرسال أولًا.' : 'ستحتاج للدخول مرة أخرى لاستلام المهام.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('رجوع')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('تسجيل الخروج')),
        ],
      ),
    );
    if (go == true) await s.signOut();
  }
}
