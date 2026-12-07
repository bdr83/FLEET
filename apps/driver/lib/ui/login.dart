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
                  const SizedBox(height: 24),
                  TextButton.icon(
                    onPressed: () => _server(context),
                    icon: const Icon(Icons.dns_outlined, size: 18),
                    label: Text('الخادم: ${Uri.parse(s.api.baseUrl).host}', textDirection: TextDirection.ltr),
                  ),
                ],
                if (_step == 2) ...[
                  Text('اختر الشركة', style: t.titleMedium),
                  const SizedBox(height: 8),
                  for (final m in _companies)
                    Card(child: ListTile(
                      title: Text(m['tenant_name'] ?? ''),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: _busy ? null : () => _run(() => s.chooseCompany(m['tenant_id'])),
                    )),
                ],
              ]),
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _server(BuildContext context) async {
    final s = AppScope.of(context);
    final c = TextEditingController(text: s.api.baseUrl);
    final url = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('عنوان الخادم'),
        content: TextField(controller: c, keyboardType: TextInputType.url, textDirection: TextDirection.ltr, decoration: const InputDecoration(hintText: 'https://api.example.com')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('إلغاء')),
          FilledButton(onPressed: () => Navigator.pop(ctx, c.text), child: const Text('حفظ')),
        ],
      ),
    );
    if (url == null) return;
    try {
      await s.setServer(url);
      setState(() {});
    } on FormatException catch (e) {
      setState(() => _error = e.message);
    }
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
