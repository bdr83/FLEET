'use client';
import { PACK_INFO, PACK_STAGE, packStage, type PackStage } from '@/lib/format';

/** Pack checkboxes grouped by readiness: ready packs first, pilot packs labelled, restricted ones warned. */
export function PackPicker({ value, onChange, disabled, sector }: { value: string[]; onChange: (v: string[]) => void; disabled?: boolean; sector?: boolean }) {
  const stages: PackStage[] = ['launch', 'pilot', 'restricted'];
  return (
    <div className="stack" style={{ gap: 14 }}>
      {stages.map((st) => (
        <div key={st} className="stack" style={{ gap: 6 }} data-stage={st}>
          <div><strong>{PACK_STAGE[st].title}</strong><br /><span className="muted" style={{ fontSize: '0.85em' }}>{PACK_STAGE[st].note}</span></div>
          {PACK_INFO.filter((p) => packStage(p.code) === st).map((p) => (
            <label key={p.code} className="row" style={{ gap: 8, alignItems: 'flex-start', cursor: disabled ? undefined : 'pointer' }}>
              <input type="checkbox" name={`pack-${p.code}`} style={{ width: 'auto', marginTop: 4 }} disabled={disabled} checked={value.includes(p.code)}
                onChange={(e) => onChange(e.target.checked ? [...value, p.code] : value.filter((c) => c !== p.code))} />
              <span>
                {p.label}{sector && <span className="muted"> · القطاع {p.sector}</span>}{' '}
                {st !== 'launch' && <span className={`badge ${PACK_STAGE[st].tone}`}>{PACK_STAGE[st].badge}</span>}
                <br /><span className="muted" style={{ fontSize: '0.85em' }}>{p.hint}</span>
              </span>
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}
