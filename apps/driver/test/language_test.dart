import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:fleet_driver/core/app_state.dart';
import 'package:fleet_driver/core/i18n.dart';
import 'package:fleet_driver/main.dart';

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('the login screen switches to English, left to right, and back', (tester) async {
    // the app has no Cupertino localizations (it uses Material only); Flutter reports that as a debug warning, not a failure
    final onError = FlutterError.onError;
    FlutterError.onError = (d) {
      if (!d.exceptionAsString().contains('not supported by all of its localization delegates')) onError?.call(d);
    };
    addTearDown(() => FlutterError.onError = onError);
    final state = AppState()..ready = true;
    await tester.pumpWidget(DriverApp(state: state));
    expect(find.text('تطبيق السائق'), findsOneWidget);
    expect(Directionality.of(tester.element(find.byKey(const Key('lang')))), TextDirection.rtl);

    await tester.tap(find.byKey(const Key('lang')));
    await tester.pumpAndSettle();
    expect(Lang.current, 'en');
    expect(find.text('Driver app'), findsOneWidget);
    expect(find.text('Sign in'), findsWidgets);
    expect(Directionality.of(tester.element(find.byKey(const Key('lang')))), TextDirection.ltr);
    expect((await SharedPreferences.getInstance()).getString('lang'), 'en');

    await tester.tap(find.byKey(const Key('lang')));
    await tester.pumpAndSettle();
    expect(find.text('تطبيق السائق'), findsOneWidget);
  });
}
