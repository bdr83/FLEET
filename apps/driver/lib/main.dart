import 'package:flutter/semantics.dart' show SemanticsBinding;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'ui/material.dart';
import 'core/app_state.dart';
import 'core/i18n.dart';
import 'ui/home.dart';
import 'ui/login.dart';
import 'ui/theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Lang.load();
  // browser tests drive the web build through the accessibility tree
  if (const bool.fromEnvironment('E2E')) SemanticsBinding.instance.ensureSemantics();
  final state = AppState()..boot();
  runApp(DriverApp(state: state));
}

/// Arabic (right to left) or English (left to right), light and dark themes. The state object drives which screen shows.
class DriverApp extends StatelessWidget {
  const DriverApp({super.key, required this.state});
  final AppState state;

  @override
  Widget build(BuildContext context) {
    return AppScope(
      state: state,
      // the language switch notifies the state; the key rebuilds every screen in the new language
      child: ListenableBuilder(
        listenable: state,
        builder: (context, _) => MaterialApp(
          key: ValueKey(Lang.current),
          title: tr('تطبيق السائق'),
          debugShowCheckedModeBanner: false,
          locale: Locale(Lang.current),
          supportedLocales: const [Locale('ar'), Locale('en')],
          localizationsDelegates: const [GlobalMaterialLocalizations.delegate, GlobalWidgetsLocalizations.delegate],
          theme: appTheme(Brightness.light),
          darkTheme: appTheme(Brightness.dark),
          home: !state.ready
              ? const Scaffold(body: Center(child: CircularProgressIndicator()))
              : state.signedIn ? const HomeScreen() : const LoginScreen(),
        ),
      ),
    );
  }
}
