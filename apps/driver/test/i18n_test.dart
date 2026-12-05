import 'package:flutter_test/flutter_test.dart';
import 'package:fleet_driver/core/i18n.dart';
import 'package:fleet_driver/core/i18n_en.dart';

void main() {
  test('whole texts, punctuation and spaces', () {
    expect(translate('مهامي'), 'My tasks');
    expect(translate('رمز التحقق:'), 'Verification code:');
    expect(translate(' دخول '), ' Sign in ');
  });

  test('interpolated texts are translated around the data', () {
    expect(translate('رمز التطوير: 123456'), 'Development code: 123456');
    expect(translate('3 بانتظار الإرسال'), '3 waiting to be sent');
  });

  test('unknown text and data stay as they are', () {
    expect(translate('محمد العنزي'), 'محمد العنزي');
    expect(translate('KW-1234'), 'KW-1234');
  });

  test('tr follows the interface language', () {
    Lang.current = 'ar';
    expect(tr('مهامي'), 'مهامي');
    Lang.current = 'en';
    expect(tr('مهامي'), 'My tasks');
    Lang.current = 'ar';
  });

  test('every key is Arabic and every value is filled', () {
    for (final e in en.entries) {
      expect(RegExp(r'[؀-ۿ]').hasMatch(e.key), isTrue, reason: e.key);
      expect(e.value.trim(), isNotEmpty, reason: e.key);
    }
  });
}
