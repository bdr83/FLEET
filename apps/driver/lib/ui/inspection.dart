import 'package:material_ui/material_ui.dart';
import '../core/api.dart';
import '../core/models.dart';
import 'theme.dart';

/// Pre-trip inspection: each check answered «سليم» or «عيب» (nothing is pre-ticked), a note for a critical defect,
/// and the driver's confirmation. Pops true when the vehicle may be used, false when a critical defect stopped it.
class InspectionScreen extends StatefulWidget {
  const InspectionScreen({super.key, required this.assetId, required this.checklist, this.odometerKm});
  final String assetId;
  final Checklist checklist;
  final int? odometerKm;
  @override
  State<InspectionScreen> createState() => _InspectionScreenState();
}

class _InspectionScreenState extends State<InspectionScreen> {
  final _ok = <String, bool>{};
  final _notes = <String, TextEditingController>{};
  bool _confirmed = false, _busy = false;

  @override
  void dispose() {
    for (final c in _notes.values) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final items = widget.checklist.items;
    final text = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: Text(widget.checklist.name.isEmpty ? 'فحص ما قبل الرحلة' : widget.checklist.name)),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Text('افحص كل بند واختر النتيجة. العيب الحرج يوقف المركبة حتى تُصلح.', style: text.bodyMedium),
        const SizedBox(height: 8),
        for (final i in items) ...[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(children: [
                  Expanded(child: Text(i.label, style: text.titleMedium)),
                  if (i.critical) const Chip(label: Text('حرج'), visualDensity: VisualDensity.compact),
                ]),
                const SizedBox(height: 8),
                Row(children: [
                  ChoiceChip(key: Key('ok-${i.code}'), label: const Text('سليم'), selected: _ok[i.code] == true, onSelected: (_) => setState(() => _ok[i.code] = true)),
                  const SizedBox(width: 8),
                  ChoiceChip(key: Key('bad-${i.code}'), label: const Text('عيب'), selected: _ok[i.code] == false, onSelected: (_) => setState(() => _ok[i.code] = false)),
                ]),
                if (_ok[i.code] == false)
                  TextField(
                    key: Key('note-${i.code}'),
                    controller: _notes.putIfAbsent(i.code, () => TextEditingController()),
                    maxLength: 300,
                    decoration: InputDecoration(labelText: i.critical ? 'ما العيب؟ (مطلوب)' : 'ما العيب؟ (اختياري)'),
                  ),
              ]),
            ),
          ),
        ],
        CheckboxListTile(
          key: const Key('inspection-confirm'),
          value: _confirmed,
          onChanged: (v) => setState(() => _confirmed = v == true),
          title: const Text('أقرّ بأني فحصت المركبة بنفسي وأن النتائج صحيحة'),
          controlAffinity: ListTileControlAffinity.leading,
        ),
        const SizedBox(height: 8),
        FilledButton.icon(
          key: const Key('inspection-submit'),
          icon: const Icon(Icons.fact_check_outlined),
          label: const Text('إرسال الفحص'),
          onPressed: _busy || !_confirmed ? null : () => _submit(context),
        ),
      ]),
    );
  }

  Future<void> _submit(BuildContext context) async {
    final notes = {for (final e in _notes.entries) e.key: e.value.text};
    final problem = inspectionProblem(widget.checklist.items, _ok, notes);
    if (problem != null) return toast(context, problem, error: true);
    setState(() => _busy = true);
    final s = AppScope.of(context);
    try {
      final critical = await s.submitInspection(widget.assetId, Map.of(_ok), notes, odometerKm: widget.odometerKm);
      if (!context.mounted) return;
      if (critical > 0) {
        toast(context, 'سُجّل عيب حرج: المركبة متوقفة حتى تُصلح. أبلغ المشرف.', error: true);
        Navigator.of(context).pop(false);
      } else {
        toast(context, _ok.values.every((v) => v) ? 'الفحص سليم' : 'سُجّل الفحص وأُبلغت الصيانة بالعيوب');
        Navigator.of(context).pop(true);
      }
    } on ApiException catch (e) {
      if (!context.mounted) return;
      setState(() => _busy = false);
      toast(context, e.message, error: true);
    }
  }
}
