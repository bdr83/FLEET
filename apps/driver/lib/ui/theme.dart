import 'package:material_ui/material_ui.dart' as m;
import 'material.dart';
import '../core/app_state.dart';

/// Q8HUB look: cobalt blue on a cool light grey, near-black ink for emphasis, white cards without borders.
const brand = Color(0xFF2A35F5);
const brandDeep = Color(0xFF1A22B8);
const brandSoft = Color(0xFFECEDFF);
const ink = Color(0xFF0E1116);
const ground = Color(0xFFEEF0F3);
const accent = Color(0xFFF59E0B);
const appFont = 'IBM Plex Sans Arabic';

/// One look for every screen: the bundled Arabic font, a grey ground with white borderless cards, large rounded touch targets.
ThemeData appTheme(Brightness b) {
  final dark = b == Brightness.dark;
  final scheme = ColorScheme.fromSeed(seedColor: brand, brightness: b).copyWith(
    primary: dark ? const Color(0xFF8B91FF) : brand,
    onPrimary: dark ? const Color(0xFF0B0D2E) : Colors.white,
    primaryContainer: dark ? const Color(0xFF23284F) : brandSoft,
    onPrimaryContainer: dark ? const Color(0xFFD9DBFF) : brandDeep,
    secondaryContainer: dark ? const Color(0xFF23284F) : brandSoft,
    tertiary: accent,
    onSurface: dark ? const Color(0xFFF1F2F5) : ink,
    onSurfaceVariant: dark ? const Color(0xFFA3A9B6) : const Color(0xFF5B616E),
    surface: dark ? const Color(0xFF161922) : Colors.white,
    surfaceContainerLowest: dark ? const Color(0xFF0B0D12) : ground,
    surfaceContainerLow: dark ? const Color(0xFF12151D) : const Color(0xFFF5F6F8),
    surfaceContainer: dark ? const Color(0xFF1F2330) : const Color(0xFFE6E8EC),
    surfaceContainerHigh: dark ? const Color(0xFF262B3A) : const Color(0xFFDFE2E7),
    inverseSurface: dark ? const Color(0xFFF1F2F5) : ink,
    onInverseSurface: dark ? ink : Colors.white,
    outlineVariant: dark ? const Color(0xFF2A2F3D) : const Color(0xFFE1E3E8),
  );
  final radius = BorderRadius.circular(22);
  final base = ThemeData(brightness: b, useMaterial3: true, fontFamily: appFont);
  final text = base.textTheme.copyWith(
    displaySmall: base.textTheme.displaySmall?.copyWith(fontWeight: FontWeight.w500, fontSize: 38, height: 1.1, letterSpacing: -.5),
    headlineMedium: base.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w500, height: 1.15),
    headlineSmall: base.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w600, height: 1.25),
    titleLarge: base.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700, fontSize: 21),
    titleMedium: base.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
    titleSmall: base.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
    labelLarge: base.textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600),
    labelMedium: base.textTheme.labelMedium?.copyWith(color: scheme.onSurfaceVariant),
  );
  return ThemeData(
    colorScheme: scheme,
    useMaterial3: true,
    fontFamily: appFont,
    fontFamilyFallback: const ['Noto Sans Arabic', 'Tahoma', 'Arial'],
    textTheme: text.apply(bodyColor: scheme.onSurface, displayColor: scheme.onSurface),
    scaffoldBackgroundColor: scheme.surfaceContainerLowest,
    appBarTheme: AppBarTheme(
      backgroundColor: scheme.surfaceContainerLowest,
      surfaceTintColor: Colors.transparent,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: text.titleLarge?.copyWith(color: scheme.onSurface),
    ),
    cardTheme: CardThemeData(
      margin: EdgeInsets.zero,
      elevation: 0,
      color: scheme.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: radius),
      clipBehavior: Clip.antiAlias,
    ),
    listTileTheme: ListTileThemeData(shape: RoundedRectangleBorder(borderRadius: radius)),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: scheme.surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: scheme.outlineVariant)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: scheme.primary, width: 2)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(56),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        textStyle: const TextStyle(fontFamily: appFont, fontSize: 17, fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(52),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        side: BorderSide(color: scheme.outlineVariant, width: 1.5),
        backgroundColor: scheme.surface,
        textStyle: const TextStyle(fontFamily: appFont, fontSize: 16, fontWeight: FontWeight.w600),
      ),
    ),
    textButtonTheme: TextButtonThemeData(style: TextButton.styleFrom(textStyle: const TextStyle(fontFamily: appFont, fontWeight: FontWeight.w600))),
    chipTheme: ChipThemeData(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      side: BorderSide.none,
      backgroundColor: scheme.surface,
      selectedColor: scheme.inverseSurface,
      secondaryLabelStyle: TextStyle(fontFamily: appFont, fontWeight: FontWeight.w600, color: scheme.onInverseSurface),
      labelStyle: TextStyle(fontFamily: appFont, fontWeight: FontWeight.w500, color: scheme.onSurface),
    ),
    navigationBarTheme: NavigationBarThemeData(
      height: 68,
      backgroundColor: scheme.surface,
      surfaceTintColor: Colors.transparent,
      indicatorColor: scheme.inverseSurface,
      labelTextStyle: WidgetStateProperty.resolveWith((s) => TextStyle(
            fontFamily: appFont,
            fontSize: 12,
            fontWeight: s.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500,
            color: s.contains(WidgetState.selected) ? scheme.primary : scheme.onSurfaceVariant,
          )),
    ),
    bottomSheetTheme: BottomSheetThemeData(showDragHandle: true, backgroundColor: scheme.surfaceContainerLowest, surfaceTintColor: Colors.transparent,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28)))),
    dialogTheme: DialogThemeData(backgroundColor: scheme.surface, surfaceTintColor: Colors.transparent, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24))),
    snackBarTheme: SnackBarThemeData(behavior: SnackBarBehavior.floating, backgroundColor: scheme.inverseSurface,
        contentTextStyle: TextStyle(fontFamily: appFont, color: scheme.onInverseSurface), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
    iconButtonTheme: IconButtonThemeData(style: IconButton.styleFrom(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)))),
    dividerTheme: DividerThemeData(color: scheme.outlineVariant, space: 1),
  );
}

/// Gives every screen access to the app state.
class AppScope extends InheritedNotifier<AppState> {
  const AppScope({super.key, required AppState state, required super.child}) : super(notifier: state);
  static AppState of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<AppScope>()!.notifier!;
}

/// Numbers, phones and plates read left-to-right inside Arabic text.
class Ltr extends StatelessWidget {
  const Ltr(this.text, {super.key, this.style});
  final String text;
  final TextStyle? style;
  @override
  Widget build(BuildContext context) => Directionality(textDirection: TextDirection.ltr, child: Text(text, style: style));
}

void toast(BuildContext context, String msg, {bool error = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(msg), backgroundColor: error ? Theme.of(context).colorScheme.error : null));
}

String two(int n) => n.toString().padLeft(2, '0');
/// Kuwait time (UTC+3, no daylight saving), dd/mm HH:mm.
String kwTime(DateTime? d, {bool date = false}) {
  if (d == null) return '—';
  final k = d.toUtc().add(const Duration(hours: 3));
  final t = '${two(k.hour)}:${two(k.minute)}';
  return date ? '${two(k.day)}/${two(k.month)} $t' : t;
}

/// Text typed by people (addresses, names): shown as written, never run through the interface dictionary.
class DataText extends StatelessWidget {
  const DataText(this.text, {super.key, this.style, this.maxLines, this.overflow});
  final String text;
  final TextStyle? style;
  final int? maxLines;
  final TextOverflow? overflow;
  @override
  Widget build(BuildContext context) => m.Text(text, style: style, maxLines: maxLines, overflow: overflow);
}
