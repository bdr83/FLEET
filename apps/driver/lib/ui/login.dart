import 'material.dart';
import '../core/api.dart';
import '../core/config.dart';
import '../core/i18n.dart';
import 'theme.dart';

/// Email + password (or phone → SMS code) → (company, if the account works for several).
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _phone = TextEditingController(), _code = TextEditingController();
  final _email = TextEditingController(), _password = TextEditingController(), _mfa = TextEditingController();
  int _step = 3; // 3 email, 0 phone, 1 code, 2 company, 4 two-step code
  bool _busy = false;
  String? _error, _devCode;
  List<Map<String, dynamic>> _companies = [];

  Future<void> _run(Future<void> Function() f) async {
    setState(() { _busy = true; _error = null; });
    try {
      await f();
    } on ApiException catch (e) {
      // on the code step a 400/401 means a wrong or expired code, not an expired session
      final bad = e.status == 400 || e.status == 401;
      setState(() => _error = bad && _step == 3 ? 'البريد أو كلمة المرور غير صحيحة'
          : e.status == 429 && _step == 3 ? 'محاولات كثيرة، حاول بعد ربع ساعة'
          : e.status == 503 && _step == 0 ? 'الدخول برقم الجوال غير متاح حاليًا، ادخل بالبريد'
          : bad && (_step == 1 || _step == 4) ? 'رمز التحقق غير صحيح أو انتهت صلاحيته' : bad && _step == 0 ? 'رقم الجوال غير صحيح' : e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final t = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: TextButton.icon(key: const Key('lang'), onPressed: () => AppScope.of(context).setLang(Lang.en ? 'ar' : 'en'),
                      icon: const Icon(Icons.translate, size: 18), label: Text(Lang.en ? 'العربية' : 'English', textDirection: TextDirection.ltr)),
                ),
                const SizedBox(height: 8),
                Center(
                  child: Container(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(24),
                      boxShadow: [BoxShadow(color: brand.withValues(alpha: .3), blurRadius: 20, offset: const Offset(0, 8))],
                    ),
                    child: Image.asset('assets/logo.png', width: 88, height: 88, semanticLabel: 'Q8Hub'),
                  ),
                ),
                const SizedBox(height: 18),
                Text('تطبيق السائق', style: t.headlineSmall, textAlign: TextAlign.center),
                const SizedBox(height: 4),
                Text('سجّل الدخول لاستلام مهامك اليوم', textAlign: TextAlign.center, style: t.bodyMedium?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant)),
                const SizedBox(height: 28),
                if (_error != null) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(color: Theme.of(context).colorScheme.errorContainer, borderRadius: BorderRadius.circular(12)),
                    child: Row(children: [
                      Icon(Icons.error_outline, size: 20, color: Theme.of(context).colorScheme.onErrorContainer),
                      const SizedBox(width: 8),
                      Expanded(child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.onErrorContainer))),
                    ]),
                  ),
                  const SizedBox(height: 14),
                ],
                if (_step == 3) ...[
                  TextField(
                    key: const Key('email'),
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    textDirection: TextDirection.ltr,
                    autocorrect: false,
                    autofillHints: const [AutofillHints.email],
                    decoration: const InputDecoration(labelText: 'البريد الإلكتروني', prefixIcon: Icon(Icons.alternate_email)),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    key: const Key('password'),
                    controller: _password,
                    obscureText: true,
                    textDirection: TextDirection.ltr,
                    autofillHints: const [AutofillHints.password],
                    decoration: const InputDecoration(labelText: 'كلمة المرور', prefixIcon: Icon(Icons.lock_outline)),
                  ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: _busy ? null : () => _run(() async {
                      final ms = await s.signInWithPassword(_email.text, _password.text);
                      if (s.mfaPending) { setState(() { _mfa.clear(); _step = 4; }); return; }
                      if (!s.signedIn) {
                        if (ms.isEmpty) throw ApiException(403, 'هذا الحساب غير مرتبط بأي شركة. اطلب من المكتب إضافتك كسائق');
                        setState(() { _companies = ms; _step = 2; });
                      }
                    }),
                    child: const Text('دخول'),
                  ),
                  TextButton(onPressed: () => setState(() { _step = 0; _error = null; }), child: const Text('الدخول برقم الجوال')),
                ],
                if (_step == 0) ...[
                  TextField(
                    key: const Key('phone'),
                    controller: _phone,
                    keyboardType: TextInputType.phone,
                    textDirection: TextDirection.ltr,
                    autofillHints: const [AutofillHints.telephoneNumber],
                    decoration: const InputDecoration(labelText: 'رقم الجوال', hintText: '5xxxxxxx', helperText: 'رقم كويتي من 8 أرقام، أو بالمفتاح الدولي لرقم آخر'),
                  ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: _busy ? null : () => _run(() async {
                      final r = await s.requestCode(_normalize(_phone.text));
                      setState(() { _devCode = showDevCode ? r.devCode : null; _step = 1; });
                    }),
                    child: const Text('إرسال رمز التحقق'),
                  ),
                  TextButton(onPressed: () => setState(() { _step = 3; _error = null; }), child: const Text('الدخول بالبريد')),
                ],
                if (_step == 1) ...[
                  Text('أرسلنا رمزًا إلى ${_normalize(_phone.text)}', textDirection: TextDirection.rtl),
                  if (_devCode != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text('رمز التطوير: $_devCode', key: const Key('dev-code'))),
                  const SizedBox(height: 12),
                  TextField(
                    key: const Key('code'),
                    controller: _code,
                    keyboardType: TextInputType.number,
                    textDirection: TextDirection.ltr,
                    maxLength: 6,
                    autofillHints: const [AutofillHints.oneTimeCode],
                    decoration: const InputDecoration(labelText: 'رمز التحقق'),
                  ),
                  FilledButton(
                    onPressed: _busy ? null : () => _run(() async {
                      final ms = await s.verifyCode(_normalize(_phone.text), _code.text.trim());
                      if (s.mfaPending) { setState(() { _mfa.clear(); _step = 4; }); return; }
                      if (!s.signedIn) {
                        if (ms.isEmpty) throw ApiException(403, 'هذا الرقم غير مرتبط بأي شركة. اطلب من المكتب إضافتك كسائق');
                        setState(() { _companies = ms; _step = 2; });
                      }
                    }),
                    child: const Text('دخول'),
                  ),
                  TextButton(onPressed: () => setState(() { _step = 0; _code.clear(); }), child: const Text('تغيير الرقم')),
                ],
                if (_step == 4) ...[
                  const Text('التحقق بخطوتين: أدخل الرمز من تطبيق المصادقة، أو رمز استرداد.'),
                  const SizedBox(height: 12),
                  TextField(
                    key: const Key('mfa'),
                    controller: _mfa,
                    textDirection: TextDirection.ltr,
                    autofillHints: const [AutofillHints.oneTimeCode],
                    decoration: const InputDecoration(labelText: 'رمز التحقق'),
                  ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: _busy ? null : () => _run(() async {
                      final ms = await s.verifyMfa(_mfa.text);
                      if (!s.signedIn) {
                        if (ms.isEmpty) throw ApiException(403, 'هذا الحساب غير مرتبط بأي شركة. اطلب من المكتب إضافتك كسائق');
                        setState(() { _companies = ms; _step = 2; });
                      }
                    }),
                    child: const Text('تحقق'),
                  ),
                  TextButton(onPressed: () => setState(() { _step = 3; _error = null; }), child: const Text('رجوع')),
                ],
                if (_step == 0 || _step == 3) ...[
                  const SizedBox(height: 20),
                  Row(children: [
                    const Expanded(child: Divider()),
                    Padding(padding: const EdgeInsets.symmetric(horizontal: 12), child: Text('أو', style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant))),
                    const Expanded(child: Divider()),
                  ]),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    key: const Key('demo'),
                    onPressed: _busy ? null : () => _run(() async {
                      final ms = await s.startDemo();
                      setState(() { _companies = ms; _step = 2; });
                    }),
                    icon: const Icon(Icons.play_circle_outline),
                    label: const Text('جرّب النسخة التجريبية'),
                  ),
                  const SizedBox(height: 6),
                  Text('بيانات تجريبية لكل القطاعات، بلا حساب ولا اتصال بالخادم', textAlign: TextAlign.center,
                      style: t.bodySmall?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant)),
                ],
                if (_step == 2) ...[
                  Text(s.isDemo ? 'النسخة التجريبية: اختر القطاع' : 'اختر الشركة', style: t.titleMedium),
                  if (s.isDemo) Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Text('مهام يوم كامل لسائق في هذا القطاع. جرّب كل الخطوات، ولا يُرسل شيء لأي شركة.',
                        style: t.bodyMedium?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant)),
                  ),
                  const SizedBox(height: 8),
                  for (final m in _companies)
                    Card(child: ListTile(
                      key: s.isDemo ? Key('demo-${m['tenant_id']}') : null,
                      title: Text(m['tenant_name'] ?? ''),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: _busy ? null : () => _run(() => s.chooseCompany(m['tenant_id'])),
                    )),
                  if (s.isDemo) TextButton(
                    onPressed: _busy ? null : () async {
                      await s.cancelDemo();
                      setState(() { _step = 3; _companies = []; _error = null; });
                    },
                    child: const Text('رجوع'),
                  ),
                ],
              ]),
            ),
          ),
        ),
      ),
    );
  }

  /// Kuwaiti numbers may be typed without the country code.
  String _normalize(String v) {
    final d = v.replaceAll(RegExp(r'[^\d+]'), '');
    if (d.startsWith('+')) return d;
    if (d.startsWith('00')) return '+${d.substring(2)}';
    if (d.length == 8) return '+965$d';
    return d;
  }
}
