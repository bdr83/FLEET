/// Material, with Text and InputDecoration that show their text in the interface language (core/i18n.dart).
/// Screens import this instead of material_ui so existing Arabic literals, const ones included, are translated at build time.
library;

import 'package:material_ui/material_ui.dart' as m;
import '../core/i18n.dart';

export 'package:material_ui/material_ui.dart' hide Text, InputDecoration;

class Text extends m.Text {
  const Text(super.data, {super.key, super.style, super.strutStyle, super.textAlign, super.textDirection, super.locale, super.softWrap,
      super.overflow, super.textScaler, super.maxLines, super.semanticsLabel, super.semanticsIdentifier, super.textWidthBasis,
      super.textHeightBehavior, super.selectionColor});

  @override
  String? get data => trOrNull(super.data);
  @override
  String? get semanticsLabel => trOrNull(super.semanticsLabel);
}

class InputDecoration extends m.InputDecoration {
  const InputDecoration({super.icon, super.iconColor, super.label, super.labelText, super.labelStyle, super.floatingLabelStyle,
      super.helperText, super.helperStyle, super.helperMaxLines, super.hintText, super.hintStyle, super.hintTextDirection,
      super.hintMaxLines, super.errorText, super.errorStyle, super.errorMaxLines, super.floatingLabelBehavior,
      super.floatingLabelAlignment, super.isCollapsed, super.isDense, super.contentPadding, super.prefixIcon, super.prefixIconConstraints,
      super.prefix, super.prefixText, super.prefixStyle, super.prefixIconColor, super.suffixIcon, super.suffix, super.suffixText,
      super.suffixStyle, super.suffixIconColor, super.suffixIconConstraints, super.counter, super.counterText, super.counterStyle,
      super.filled, super.fillColor, super.focusColor, super.hoverColor, super.errorBorder, super.focusedBorder,
      super.focusedErrorBorder, super.disabledBorder, super.enabledBorder, super.border, super.enabled, super.semanticCounterText,
      super.alignLabelWithHint, super.constraints});

  @override
  String? get labelText => trOrNull(super.labelText);
  @override
  String? get helperText => trOrNull(super.helperText);
  @override
  String? get hintText => trOrNull(super.hintText);
  @override
  String? get errorText => trOrNull(super.errorText);
  @override
  String? get prefixText => trOrNull(super.prefixText);
  @override
  String? get suffixText => trOrNull(super.suffixText);
}
